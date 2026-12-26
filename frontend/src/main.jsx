import React,{useState,useRef,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import Road from './Road.jsx';
import './style.css';
const API=location.port==='5173' ? 'http://127.0.0.1:8000' : location.origin;
const WS=API.replace(/^http/,'ws');
const demoTracks=[
 {title:'Night Drive',artist:'Demo playlist',duration:220},
 {title:'Coastal Lights',artist:'Demo playlist',duration:198},
 {title:'Blue Horizon',artist:'Demo playlist',duration:245},
 {title:'After Hours',artist:'Demo playlist',duration:210}
];
const fmt=n=>Number.isFinite(n)?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):'0:00';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const menus=[['Music','♫'],['Climate','✳︎'],['Home','⌂'],['Vehicle','◈'],['Settings','⚙︎']];
function IconButton({label,children,onClick,disabled=false,className=''}){return <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={'icon-button '+className}>{children}</button>}
function Zone({name,zone,onChange,side}){
 const change=(key,delta)=>onChange(key,delta);
 return <section className={'zone '+side} aria-label={name+' climate'}>
  <div className="zone-top"><span>{name.toUpperCase()}</span></div>
  <div className="zone-controls">
   <div className="zone-temperature"><div className="zone-temp"><IconButton label={name+' temperature down'} onClick={()=>change('temp',-.5)}>−</IconButton><strong>{zone.temp.toFixed(1)}<sup>°</sup></strong><IconButton label={name+' temperature up'} onClick={()=>change('temp',.5)}>+</IconButton></div><div className="temperature-line"/></div>
   <div className="zone-fan"><IconButton label={name+' fan down'} onClick={()=>change('fan',-1)}>−</IconButton><div className="fan-levels" role="meter" aria-label={name+' fan speed'} aria-valuemin={0} aria-valuemax={5} aria-valuenow={zone.fan} title={'Fan speed: '+zone.fan+' of 5'}>{[1,2,3,4,5].map(i=><i key={i} className={i<=zone.fan?'filled':''} style={{height:(7+i*3)+'px'}}/>)}</div><IconButton label={name+' fan up'} onClick={()=>change('fan',1)}>+</IconButton></div>
  </div>
 </section>
}
function App(){
 const [server,setServer]=useState(null),[connection,setConnection]=useState('Disconnected'),[mode,setMode]=useState('manual'),[volume,setVolume]=useState(45),[track,setTrack]=useState(0),[playlist,setPlaylist]=useState(demoTracks),[playing,setPlaying]=useState(false),[position,setPosition]=useState(0),[duration,setDuration]=useState(demoTracks[0].duration),[zones,setZones]=useState([{temp:22,fan:2},{temp:22,fan:2}]),[ac,setAc]=useState(true),[auto,setAuto]=useState(false),[demist,setDemist]=useState(false),[seat,setSeat]=useState([0,0,0,0]),[notice,setNotice]=useState(''),[active,setActive]=useState('Home'),[now,setNow]=useState(new Date());
 const ws=useRef(null),clock=useRef(null),seen=useRef(new Set()),session=useRef(null),audio=useRef(null),picker=useRef(null),objectUrls=useRef([]),actionRef=useRef(null),wantedPlay=useRef(false),noticeTimer=useRef(null);
 const current=playlist[track]||playlist[0];
 const alert=(text)=>{setNotice(text);clearTimeout(noticeTimer.current);noticeTimer.current=setTimeout(()=>setNotice(''),2600)};
 const send=(msg)=>{if(ws.current?.readyState===WebSocket.OPEN)ws.current.send(JSON.stringify(msg));else alert('Backend not connected')};
 function applyAction(action,origin){
  if(action==='VOLUME_UP')setVolume(v=>clamp(v+1,0,100));
  if(action==='VOLUME_DOWN')setVolume(v=>clamp(v-1,0,100));
  if(action==='NEXT_TRACK')setTrack(v=>(v+1)%playlist.length);
  if(action==='PREVIOUS_TRACK')setTrack(v=>(v+playlist.length-1)%playlist.length);
  if(origin==='Camera gesture')alert(action.replaceAll('_',' ').toLowerCase());
 }
 actionRef.current=applyAction;
 async function connect(){
  try{
   setConnection('Connecting');ws.current?.close();
   const response=await fetch(API+'/api/sessions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({participant_id:'DEMO',driving_mode:'manual',dwell_ms:1500,lighting:'normal',simulation_source:'threejs'})});
   if(!response.ok)throw Error('Session creation failed: '+response.status);
   const s=await response.json();session.current=s.session_id;
   const socket=new WebSocket(WS+'/ws/cockpit/'+s.session_id);ws.current=socket;
   socket.onopen=()=>{setConnection('Connected');send({type:'ping',client_ms:performance.timeOrigin+performance.now()});alert('System connected')};
   socket.onclose=()=>{if(ws.current===socket)setConnection('Disconnected')};
   socket.onerror=()=>alert('WebSocket connection error');
   socket.onmessage=({data})=>{
    const msg=JSON.parse(data);
    if(msg.type==='state'){setServer(msg);setMode(msg.driving_mode)}
    if(msg.type==='pong'){const end=performance.timeOrigin+performance.now();clock.current={offset:msg.server_ms-(msg.client_ms+end)/2,rtt:end-msg.client_ms}}
    if(msg.type==='command'&&!seen.current.has(msg.event_id)){
     seen.current.add(msg.event_id);
     actionRef.current?.(msg.action,'Camera gesture');
     requestAnimationFrame(()=>requestAnimationFrame(()=>{const c=clock.current;send({type:'feedback_shown',event_id:msg.event_id,...(c?{feedback_server_ms:performance.timeOrigin+performance.now()+c.offset,clock_rtt_ms:c.rtt}:{})})}))
    }
    if(msg.type==='error'||msg.type==='calibration_status')alert(msg.message);
   };
  }catch(e){setConnection('Disconnected');alert(e.message)}
 }
 useEffect(()=>()=>{ws.current?.close();objectUrls.current.forEach(URL.revokeObjectURL);clearTimeout(noticeTimer.current)},[]);
 useEffect(()=>{if(connection!=='Connected')return;const timer=setInterval(()=>send({type:'ping',client_ms:performance.timeOrigin+performance.now()}),10000);return()=>clearInterval(timer)},[connection]);
 useEffect(()=>{const t=setInterval(()=>setNow(new Date()),15000);return()=>clearInterval(t)},[]);
 useEffect(()=>{if(audio.current)audio.current.volume=volume/100},[volume]);
 useEffect(()=>{
  setPosition(0);setDuration(current.duration||0);
  if(!current.url)return;
  const el=audio.current;if(!el)return;
  el.load();if(wantedPlay.current)el.play().catch(()=>{wantedPlay.current=false;setPlaying(false);alert('Press play to resume local audio')});
 },[current]);
 useEffect(()=>{
  if(!playing||current.url)return;
  const timer=setInterval(()=>setPosition(p=>Math.min(p+1,duration)),1000);return()=>clearInterval(timer);
 },[playing,current,duration]);
 useEffect(()=>{if(!current.url&&playing&&duration>0&&position>=duration)setTrack(i=>(i+1)%playlist.length)},[position,duration,playing,current,playlist.length]);
 function togglePlay(){
  const next=!playing;wantedPlay.current=next;
  if(current.url){
   if(next)audio.current?.play().then(()=>setPlaying(true)).catch(()=>{wantedPlay.current=false;alert('Unable to play this audio file')});
   else {audio.current?.pause();setPlaying(false)}
  }else setPlaying(next);
 }
 function addFiles(e){
  const files=[...e.target.files].filter(f=>f.type.startsWith('audio/')||/\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(f.name));if(!files.length)return;
  audio.current?.pause();wantedPlay.current=false;setPlaying(false);
  objectUrls.current.forEach(URL.revokeObjectURL);objectUrls.current=[];
  const next=files.map(f=>{const url=URL.createObjectURL(f);objectUrls.current.push(url);return{title:f.name.replace(/\.[^.]+$/,''),artist:'Local audio',url,duration:0}});
  setPlaylist(next);setTrack(0);setPosition(0);e.target.value='';
 }
 function setSeek(value){const n=Number(value);setPosition(n);if(current.url&&audio.current)audio.current.currentTime=n}
 function changeZone(i,key,delta){setZones(old=>old.map((z,j)=>i===j?{...z,[key]:clamp(z[key]+delta,key==='temp'?16:0,key==='temp'?30:5)}:z))}
 const changeSeat=i=>setSeat(s=>s.map((v,j)=>j===i?(v+1)%4:v));
 const camera=server?.camera;
 const cameraAction=async(action)=>{try{const r=await fetch(API+'/api/camera/'+action,{method:'POST'});if(!r.ok)throw Error('Camera request failed');alert('Camera '+action+' requested')}catch(e){alert(e.message)}};
 const changeMode=m=>{if(connection==='Connected')send({type:'set_mode',driving_mode:m});else{setMode(m);alert('Local preview: connect backend for live mode control')}};
 const switchMenu=m=>setActive(m);
 const panel=()=>{
  if(active==='Music')return <div className="music-content">
   <img className="album-cover" src="/art/night-drive.png" alt="Original night-drive album artwork" style={{filter:current.url?'none':[`none`,'hue-rotate(45deg)','hue-rotate(310deg)','saturate(.55)'][track%4]}}/>
   <div className="track-meta"><div><h2>{current.title}</h2><p>{current.artist}{current.url?'':' · simulated'}</p></div><IconButton label="Import local audio" onClick={()=>picker.current?.click()}>＋</IconButton></div>
   <div className="progress-row"><span>{fmt(position)}</span><input aria-label="Playback position" type="range" min="0" max={duration||1} step="1" value={clamp(position,0,duration||1)} style={{'--fill':(duration?100*position/duration:0)+'%'}} onChange={e=>setSeek(e.target.value)}/><span>{fmt(duration)}</span></div>
   <div className="playback"><IconButton label="Previous track" onClick={()=>applyAction('PREVIOUS_TRACK','Mouse')}>◀◀</IconButton><IconButton label={playing?'Pause':'Play'} className="play-button" onClick={togglePlay}>{playing?'Ⅱ':'▶'}</IconButton><IconButton label="Next track" onClick={()=>applyAction('NEXT_TRACK','Mouse')}>▶▶</IconButton></div>
   <div className="volume-row"><IconButton label="Volume down" onClick={()=>applyAction('VOLUME_DOWN','Mouse')}>−</IconButton><input aria-label="Volume" type="range" min="0" max="100" step="1" value={volume} onChange={e=>setVolume(Number(e.target.value))} style={{'--fill':volume+'%'}}/><b>{volume}%</b><IconButton label="Volume up" onClick={()=>applyAction('VOLUME_UP','Mouse')}>+</IconButton></div>
  </div>;
  if(active==='Climate')return <div className="detail-content"><div className="panel-section"><h2>Air conditioning</h2><div className="toggle-grid">{[['A/C',ac,setAc],['Auto',auto,setAuto],['Demist',demist,setDemist]].map(([label,value,set])=><button key={label} aria-pressed={value} className={value?'selected':''} onClick={()=>set(!value)}>{label}</button>)}</div></div>{['Driver','Passenger'].map((name,i)=><div key={name} className="panel-section"><h2>{name} seat</h2><div className="seat-controls"><button onClick={()=>changeSeat(i*2)}>Heating <b>{seat[i*2]}/3</b></button><button onClick={()=>changeSeat(i*2+1)}>Ventilation <b>{seat[i*2+1]}/3</b></button></div></div>)}</div>;
  if(active==='Vehicle')return <div className="detail-content"><div className="panel-section"><h2>Driving mode</h2><div className="mode-switch">{['manual','autonomous'].map(m=><button key={m} aria-pressed={m===mode} className={m===mode?'selected':''} onClick={()=>changeMode(m)}>{m==='manual'?'Manual':'Autonomous'}</button>)}</div></div><div className="panel-section"><h2>Interaction availability</h2><div className="setting-row"><span>Media gestures</span><b>{server?.gesture_enabled?'Available':'Camera off'}</b></div><div className="setting-row"><span>Gaze selection</span><b>Locked</b></div><div className="setting-row"><span>Vehicle control</span><b>Simulation only</b></div></div></div>;
  return <div className="detail-content"><div className="panel-section"><h2>System connection</h2><div className="setting-row"><span>Local backend</span><b>{connection}</b></div><button className="full-button" disabled={connection==='Connected'||connection==='Connecting'} onClick={connect}>Connect backend</button></div><div className="panel-section"><h2>Camera and input</h2><div className="setting-row"><span>Camera</span><b>{camera?.status??'off'}</b></div><div className="toggle-grid"><button disabled={connection!=='Connected'} onClick={()=>cameraAction('start')}>Start camera</button><button disabled={connection!=='Connected'} onClick={()=>cameraAction('stop')}>Stop</button></div>{camera?.error&&<p className="warning">{camera.error}</p>}<div className="setting-row"><span>Gaze calibration</span><b>Locked</b></div></div><div className="panel-section"><h2>Data</h2><div className="setting-row"><span>Storage</span><b>{server?.storage??'Not connected'}</b></div><button className="full-button" onClick={()=>picker.current?.click()}>Import local audio</button></div></div>;
 };
 return <main>
  <header><div className="brand"><span className="brand-mark">◈</span><h1>SMART COCKPIT</h1></div><div className="top-mode">{['manual','autonomous'].map(m=><button key={m} aria-pressed={mode===m} className={mode===m?'selected':''} onClick={()=>changeMode(m)}>{m==='manual'?'Manual':'Autonomous'}</button>)}</div><div className="header-right"><span className={'connection-dot '+(connection==='Connected'?'online':'')} title={connection}/><span className="connection-label">{connection}</span><time>{now.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',hour12:false})}</time></div></header>
  <section className={'dashboard '+(active==='Home'?'home':'split')}>{/* keep Road mounted on menu change */}
   <div className="road-card"><Road/></div>
   {active!=='Home'&&<aside className="secondary-card" aria-label={active+' panel'}><div className="secondary-header"><h2>{active}</h2><IconButton label="Close panel" onClick={()=>switchMenu('Home')}>×</IconButton></div>{panel()}</aside>}
   {notice&&<div role="status" className="toast">{notice}</div>}
  </section>
  <footer className="dock"><Zone name="Driver" zone={zones[0]} side="left" onChange={(key,delta)=>changeZone(0,key,delta)}/><nav aria-label="Cockpit menu"><button className={'hvac-toggle '+(auto?'on':'')} aria-label="Auto" aria-pressed={auto} onClick={()=>setAuto(v=>!v)}>AUTO</button>{menus.map(([label,icon])=><button key={label} className={'menu-button '+(active===label?'active':'')} aria-pressed={active===label} aria-label={label} onClick={()=>switchMenu(label)}><span>{icon}</span><small>{label}</small></button>)}<button className={'hvac-toggle '+(ac?'on':'')} aria-label="A/C" aria-pressed={ac} onClick={()=>setAc(v=>!v)}>A/C</button></nav><Zone name="Passenger" zone={zones[1]} side="right" onChange={(key,delta)=>changeZone(1,key,delta)}/></footer>
  <input ref={picker} type="file" accept="audio/*" multiple hidden onChange={addFiles}/>
  <audio ref={audio} src={current.url||undefined} preload="metadata" onLoadedMetadata={e=>setDuration(e.currentTarget.duration||0)} onTimeUpdate={e=>setPosition(e.currentTarget.currentTime)} onEnded={()=>{if(playlist.length===1){wantedPlay.current=false;setPlaying(false);setPosition(0);if(audio.current)audio.current.currentTime=0}else setTrack(i=>(i+1)%playlist.length)}}/>
 </main>
}
createRoot(document.getElementById('root')).render(<App/>);
