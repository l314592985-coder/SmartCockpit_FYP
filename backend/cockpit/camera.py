"""Single webcam, in-memory MediaPipe processing, explicit opt-in."""
import threading, time
from pathlib import Path
from math import hypot
from .recognition import GestureTracker, gaze_ratios

ROOT=Path(__file__).resolve().parents[2]
class Camera:
    def __init__(self,on_event):
        self.on_event=on_event
        self.stop_flag=threading.Event()
        self.thread=None
        self.state={"status":"off","face":False,"hand":False,"gaze_ratio":None,"direction":None,"metadata":None}
    def start(self):
        if self.thread and self.thread.is_alive(): return
        self.stop_flag.clear()
        self.state={"status":"starting","face":False,"hand":False,"gaze_ratio":None,"direction":None,"metadata":None}
        self.thread=threading.Thread(target=self.run,daemon=True)
        self.thread.start()
    def stop(self):
        self.stop_flag.set()
        self.state.update(status="off",face=False,hand=False,gaze_ratio=None,direction=None)
    def run(self):
        cap=None
        try:
            import cv2, mediapipe as mp
            from mediapipe.tasks import python
            from mediapipe.tasks.python import vision
            face_path=ROOT/"models"/"face_landmarker.task"
            hand_path=ROOT/"models"/"hand_landmarker.task"
            if not face_path.exists() or not hand_path.exists():
                raise FileNotFoundError("Place face_landmarker.task and hand_landmarker.task in models/")
            cap=cv2.VideoCapture(0)
            if not cap.isOpened(): raise RuntimeError("Camera unavailable; check macOS camera permission")
            cap.set(cv2.CAP_PROP_FRAME_WIDTH,640)
            cap.set(cv2.CAP_PROP_FRAME_HEIGHT,480)
            tracker=GestureTracker()
            clock_offset=time.time()*1000-time.monotonic()*1000
            frame=0
            with vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=python.BaseOptions(model_asset_path=str(face_path)),running_mode=vision.RunningMode.VIDEO,num_faces=1)) as face, vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(base_options=python.BaseOptions(model_asset_path=str(hand_path)),running_mode=vision.RunningMode.VIDEO,num_hands=1)) as hand:
                while not self.stop_flag.is_set():
                    ok,bgr=cap.read()
                    if not ok: raise RuntimeError("Camera read failed")
                    frame+=1
                    t=int(time.monotonic()*1000)
                    h,w=bgr.shape[:2]
                    rgb=cv2.cvtColor(cv2.flip(bgr,1),cv2.COLOR_BGR2RGB)
                    image=mp.Image(image_format=mp.ImageFormat.SRGB,data=rgb)
                    f=face.detect_for_video(image,t)
                    g=hand.detect_for_video(image,t)
                    ratio=gaze_ratios(f.face_landmarks[0]) if f.face_landmarks else None
                    direction=("left" if ratio[0]<.43 else "right" if ratio[0]>.57 else "center") if ratio else None
                    p=None; scale=0
                    if g.hand_landmarks:
                        l=g.hand_landmarks[0]
                        p=(l[8].x*w,l[8].y*h)
                        scale=hypot((l[5].x-l[17].x)*w,(l[5].y-l[17].y)*h)
                    from .storage import utc
                    self.state={"status":"ready","face":bool(f.face_landmarks),"hand":bool(g.hand_landmarks),"gaze_ratio":ratio,"direction":direction,"metadata":{"timestamp":utc(t+clock_offset),"frame_number":frame,"frame_width":w,"frame_height":h,"image_format":"BGR","fps":cap.get(cv2.CAP_PROP_FPS) or 0,"camera_source":"webcam_0"}}
                    result=tracker.update(t,p,scale)
                    self.state={**self.state,"gesture":{"moving":bool(tracker.path),"note":tracker.note,"last":tracker.last,"count":tracker.count,"tip":[p[0]/w,p[1]/h] if p else None}}
                    if result:
                        action,first=result
                        self.on_event(action,first+clock_offset,time.time()*1000)
        except Exception as exc:
            self.state={"status":"error","error":str(exc),"face":False,"hand":False,"gaze_ratio":None,"direction":None}
        finally:
            if cap is not None: cap.release()
            if self.stop_flag.is_set(): self.state.update(status="off",face=False,hand=False,gaze_ratio=None,direction=None)
