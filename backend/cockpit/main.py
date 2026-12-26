from contextlib import asynccontextmanager
from uuid import uuid4
from collections import deque
import asyncio, time, threading
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Literal
from .storage import Store,utc
from .camera import Camera

store=Store()
sessions={}
pending={}
commands=deque()
lock=threading.Lock()
active_session=None

def on_gesture(action,capture_ms,recognition_ms):
    with lock:
        if active_session and active_session in sessions:
            s=sessions[active_session]
            if s["ended_at"] is None:
                commands.append((active_session,action,capture_ms,recognition_ms))
camera=Camera(on_gesture)

@asynccontextmanager
async def lifespan(app):
    yield
    camera.stop()
app=FastAPI(title="Smart Cockpit D5",lifespan=lifespan)
app.add_middleware(CORSMiddleware,allow_origins=["http://localhost:5173","http://127.0.0.1:5173"],allow_methods=["*"],allow_headers=["*"])

class SessionInput(BaseModel):
    participant_id:str="DEMO"
    driving_mode:Literal["manual","autonomous"]="manual"
    dwell_ms:Literal[1000,1500,2000]=1500
    lighting:Literal["normal","low"]="normal"
    simulation_source:Literal["threejs"]="threejs"

def get_session(sid):
    if sid not in sessions: raise HTTPException(404,"Unknown session")
    return sessions[sid]

def persist_session(s):
    store.write("TestSession",{k:v for k,v in s.items() if k not in ("mode_version","calibration_valid")})

@app.get("/api/health")
def health():
    return {"status":"ok","storage":store.kind,"camera":camera.state,"scope":"D5 initial prototype"}

@app.post("/api/sessions",status_code=201)
def create_session(body:SessionInput):
    global active_session
    if active_session and sessions[active_session]["ended_at"] is None:
        sessions[active_session]["ended_at"]=utc()
        persist_session(sessions[active_session])
    s={"session_id":str(uuid4()),**body.model_dump(),"started_at":utc(),"ended_at":None,"mode_version":0,"calibration_valid":False}
    persist_session(s)
    sessions[s["session_id"]]=s
    active_session=s["session_id"]
    return s

@app.get("/api/sessions/{sid}/events")
def events(sid:str):
    get_session(sid)
    return {"events":store.events(sid),"next_cursor":None}

@app.patch("/api/sessions/{sid}")
def end_session(sid:str,body:dict):
    s=get_session(sid)
    if s["ended_at"]: raise HTTPException(409,"Session ended")
    if body.get("state")!="ended": raise HTTPException(422,"Expected state ended")
    s["ended_at"]=utc()
    persist_session(s)
    return s

@app.post("/api/camera/start")
def start_camera():
    camera.start()
    return camera.state

@app.post("/api/camera/stop")
def stop_camera():
    camera.stop()
    return camera.state

def state(s):
    return {"type":"state",**s,"camera":camera.state,"gesture_enabled":camera.state["status"]=="ready" and not s["ended_at"],"gaze_enabled":False,"storage":store.kind}

def event(s,action,cap,rec):
    return {"event_id":str(uuid4()),"session_id":s["session_id"],"trial_id":None,"timestamp":utc(rec),"module":"gesture","event_type":"gesture_recognized","event_value":action,"driving_mode":s["driving_mode"],"result":"feedback_timeout","capture_at":utc(cap),"recognition_at":utc(rec),"feedback_at":None,"response_latency_ms":None,"end_to_end_latency_ms":None}

@app.websocket("/ws/cockpit/{sid}")
async def socket(ws:WebSocket,sid:str):
    if sid not in sessions:
        await ws.close(code=1008); return
    await ws.accept()
    s=sessions[sid]
    await ws.send_json(state(s))
    last_camera=None
    try:
        while True:
            now=time.time()*1000
            if last_camera != camera.state:
                last_camera=dict(camera.state)
                if camera.state["status"]!="ready": s["calibration_valid"]=False
                await ws.send_json(state(s))
            with lock:
                batch=[x for x in commands if x[0]==sid]
                for x in batch: commands.remove(x)
            for _,action,cap,rec in batch:
                if s["ended_at"] or camera.state["status"]!="ready": continue
                e=event(s,action,cap,rec)
                pending[e["event_id"]]=(e,cap,rec,now+2000)
                await ws.send_json({"type":"command","event_id":e["event_id"],"module":"gesture","action":action,"value":action,"mode_version":s["mode_version"]})
            for key,(e,cap,rec,deadline) in list(pending.items()):
                if e["session_id"]==sid and now>deadline:
                    store.write("InteractionEvent",e); pending.pop(key,None)
            try: msg=await asyncio.wait_for(ws.receive_json(),timeout=.08)
            except asyncio.TimeoutError: continue
            kind=msg.get("type")
            if kind=="ping":
                await ws.send_json({"type":"pong","client_ms":msg.get("client_ms"),"server_ms":time.time()*1000})
            elif kind=="get_state": await ws.send_json(state(s))
            elif kind=="set_mode":
                if s["ended_at"] or msg.get("driving_mode") not in ("manual","autonomous"):
                    await ws.send_json({"type":"error","message":"Invalid mode or ended session"}); continue
                s["driving_mode"]=msg["driving_mode"]
                s["mode_version"]+=1
                persist_session(s)
                await ws.send_json(state(s))
            elif kind=="start_calibration":
                await ws.send_json({"type":"calibration_status","status":"planned","message":"Validated five-point calibration is outside D5 scope; gaze selection stays disabled."})
            elif kind=="feedback_shown":
                key=msg.get("event_id")
                if key not in pending or pending[key][0]["session_id"]!=sid: continue
                e,cap,rec,_=pending.pop(key)
                e["result"]="shown"
                fb=msg.get("feedback_server_ms")
                rtt=msg.get("clock_rtt_ms")
                if isinstance(fb,(int,float)) and isinstance(rtt,(int,float)) and 0<=rtt<=100 and rec<=fb<=time.time()*1000+100:
                    e.update(feedback_at=utc(fb),response_latency_ms=round(fb-rec),end_to_end_latency_ms=round(fb-cap))
                store.write("InteractionEvent",e)
                await ws.send_json({"type":"event_saved","event":e})
            else: await ws.send_json({"type":"error","message":"Unsupported message for D5"})
    except WebSocketDisconnect:
        for key,(e,_,_,_) in list(pending.items()):
            if e["session_id"]==sid: store.write("InteractionEvent",e); pending.pop(key,None)

# Production build is optional during backend-only tests.
from pathlib import Path
from fastapi.staticfiles import StaticFiles
dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if (dist / "index.html").is_file():
    app.mount("/", StaticFiles(directory=dist, html=True), name="cockpit")
