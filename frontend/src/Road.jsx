import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {ROAD_HALF_WIDTH,CENTER_LINE_WIDTH,EGO_X,SPEED_KMH,SPEED_MPS,ROUTE_LENGTH_M,advanceDistance,wrapScenery} from './navigation.js';

export default function Road(){
 const mount=useRef(null),[error,setError]=useState(''),[remaining,setRemaining]=useState(ROUTE_LENGTH_M);
 useEffect(()=>{
 const node=mount.current;let renderer,frame,observer,scene;
 try{
  scene=new THREE.Scene();scene.background=new THREE.Color(0x94b5ce);scene.fog=new THREE.Fog(0x9fb8c9,85,280);
  const camera=new THREE.PerspectiveCamera(56,1,.1,600);
  // The camera follows directly behind the simulated vehicle in its left-hand lane.
  camera.position.set(EGO_X,4.05,10.1);camera.lookAt(EGO_X,.25,-36);
  renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.setClearColor(0x94b5ce);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;renderer.outputColorSpace=THREE.SRGBColorSpace;
  node.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xdceaf5,0x64795c,2.25));
  const sun=new THREE.DirectionalLight(0xffefd8,2.35);sun.position.set(-45,75,-35);scene.add(sun);
  const mat=(color,roughness=.9,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const makeBox=(w,h,d,material,x=0,y=0,z=0,parent=scene)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);parent.add(m);return m};
  const ground=mat(0x617b52),asphalt=mat(0x343b40),shoulder=mat(0x969e93),yellow=mat(0xffca48),white=mat(0xf1f2e8),trunkMat=mat(0x615343);
  // A subtle deterministic, repeating surface grain for the simulated asphalt.
  const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');const tex=ctx.createImageData(128,128);
  let seed=17;for(let i=0;i<tex.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const n=90+(seed%55);tex.data[i]=n;tex.data[i+1]=n+3;tex.data[i+2]=n+5;tex.data[i+3]=255}ctx.putImageData(tex,0,0);
  const grain=new THREE.CanvasTexture(c);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.repeat.set(4,100);grain.colorSpace=THREE.SRGBColorSpace;asphalt.map=grain;asphalt.color.set(0xb5b9bc);
  makeBox(460,.12,390,ground,0,-.17,-155);
  makeBox(ROAD_HALF_WIDTH*2+1.6,.10,350,shoulder,0,-.05,-135);
  makeBox(ROAD_HALF_WIDTH*2,.10,350,asphalt,0,0,-135);
  // Continuous road edges and broken yellow centre line at x=0.
  for(const side of [-1,1])makeBox(.12,.025,350,white,side*(ROAD_HALF_WIDTH-.32),.066,-135);
  const moving=[];
  for(let i=0;i<40;i++){const z=20-i*8;moving.push(makeBox(CENTER_LINE_WIDTH,.028,4.0,yellow,0,.068,z))}
  // Roadside posts, varied trees, and low scenic buildings travel back at actual simulated speed.
  const treeColors=[0x395d42,0x426a47,0x466f50,0x4d7650,0x33583d].map(c=>mat(c));
  const fenceMat=mat(0xc2c7c8,.55,.15),postMat=mat(0xe5e8e6),darkMat=mat(0x26333b);
  const canopyGeo=new THREE.IcosahedronGeometry(1,1), trunkGeo=new THREE.CylinderGeometry(.16,.25,2.5,7);
  for(let i=0;i<20;i++){
   for(const side of [-1,1]){
    const z=18-i*16,group=new THREE.Group();group.position.set(side*(10+(i%4)*2.1),0,z);scene.add(group);
    const trunk=new THREE.Mesh(trunkGeo,trunkMat);trunk.position.y=1.2;group.add(trunk);
    const canopy=new THREE.Mesh(canopyGeo,treeColors[(i+(side===1?2:0))%treeColors.length]);canopy.scale.set(2.4+(i%3)*.28,3.2+(i%4)*.25,2.1+(i%3)*.3);canopy.position.y=3.65;group.add(canopy);moving.push(group);
    const post=new THREE.Group();post.position.set(side*7.0,0,z-5);scene.add(post);makeBox(.18,.9,.18,postMat,0,.48,0,post);makeBox(.19,.15,.19,darkMat,0,.77,0,post);moving.push(post);
    if(i%5===2){const house=new THREE.Group();house.position.set(side*(23+i%3*3),0,z-10);scene.add(house);makeBox(8,4.0,6.6,mat(0xcec6b6),0,2,0,house);makeBox(8.5,.7,7.0,mat(0x69747a),0,4.15,0,house);makeBox(1.5,1.45,.08,mat(0x33556b,.3),-2,2.3,3.34,house);makeBox(1.5,1.45,.08,mat(0x33556b,.3),2,2.3,3.34,house);moving.push(house)}
   }
  }
  const hillMaterials=[mat(0x617e69),mat(0x688876),mat(0x789b89)];
  for(let i=0;i<7;i++){const hill=new THREE.Mesh(new THREE.SphereGeometry(1,24,14),hillMaterials[i%3]);hill.position.set(-145+i*48,-8,-245-(i%2)*12);hill.scale.set(55+(i%3)*8,20+(i%4)*6,32);scene.add(hill)}
  // An original stylised passenger vehicle made from geometry, not copied from a real model.
  const tire=mat(0x191b1d,.95),rim=mat(0xa9b4bd,.35,.5),glass=mat(0x263e4c,.22,.18),red=mat(0xa72b31,.38),head=mat(0xe2edf2,.3);glass.side=THREE.DoubleSide;
  function car(color,x,z,oncoming=false){
   const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);
   const paint=mat(color,.32,.38);
   const rounded=(w,h,d,material,x,y,z,radius=.12)=>{const mesh=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,radius),material);mesh.position.set(x,y,z);group.add(mesh);return mesh};
   rounded(1.88,.77,4.36,paint,0,.82,0,.23);
   // Sloping cabin surfaces with glass and a compact body-coloured roof.
   const verts=new Float32Array([
    -.77,1.12,-1.36, .77,1.12,-1.36, .77,1.12,1.32, -.77,1.12,1.32,
    -.65,1.82,-.86, .65,1.82,-.86, .65,1.82,.74, -.65,1.82,.74
   ]);
   const cabinGeometry=new THREE.BufferGeometry();cabinGeometry.setAttribute('position',new THREE.BufferAttribute(verts,3));cabinGeometry.setIndex([0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0,4,7,6,4,6,5]);cabinGeometry.computeVertexNormals();const cabin=new THREE.Mesh(cabinGeometry,glass);group.add(cabin);
   rounded(1.30,.12,1.54,paint,0,1.85,-.06,.06);
   rounded(.57,.15,.08,red,-.59,.96,2.16,.035);rounded(.57,.15,.08,red,.59,.96,2.16,.035);
   makeBox(.45,.17,.08,head,-.67,.92,-2.2,group);makeBox(.45,.17,.08,head,.67,.92,-2.2,group);
   makeBox(.50,.18,.07,postMat,0,.61,2.22,group);
   makeBox(1.76,.14,.10,darkMat,0,.43,2.21,group);
   for(const side of [-1,1])for(const axle of [-1.37,1.37]){
    const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.37,.37,.25,20),tire);wheel.rotation.z=Math.PI/2;wheel.position.set(side*.94,.42,axle);group.add(wheel);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.018,18),rim);hub.rotation.z=Math.PI/2;hub.position.set(side*1.06,.42,axle);group.add(hub);
   }
   // Soft contact shadow, entirely within the lane.
   const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.10,4.6),new THREE.MeshBasicMaterial({color:0x101a21,transparent:true,opacity:.28,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.082;group.add(shadow);
   if(oncoming)group.rotation.y=Math.PI;
   return group;
  }
  const ego=car(0x315e83,EGO_X,0);
  const lead=car(0xd3dfe4,EGO_X,-39); // same direction and left lane
  const opposing=[car(0x815f59,-EGO_X,-104,true),car(0x424f5b,-EGO_X,-245,true)];
  // HUD and the road remain continuous through menu resizing.
  const resize=()=>{const w=Math.max(node.clientWidth,1),h=Math.max(node.clientHeight,1);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)};
  observer=new ResizeObserver(resize);observer.observe(node);resize();
  let distance=0,last=performance.now(),lastUi=0;
  const animate=now=>{
   const dt=Math.min((now-last)/1000,.075);last=now;const delta=SPEED_MPS*dt;
   distance=advanceDistance(distance,dt);
   for(const obj of moving)obj.position.z=wrapScenery(obj.position.z,delta);
   for(const obj of opposing)obj.position.z=wrapScenery(obj.position.z,delta*2.05);
   // Both same-direction vehicles are fixed to the left lane centre; nothing rides the yellow line.
   ego.position.x=EGO_X;lead.position.x=EGO_X;
   if(now-lastUi>250){setRemaining(Math.ceil(ROUTE_LENGTH_M-distance));lastUi=now}
   renderer.render(scene,camera);frame=requestAnimationFrame(animate);
  };frame=requestAnimationFrame(animate);
  return ()=>{cancelAnimationFrame(frame);observer?.disconnect();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});grain.dispose();renderer.dispose();node.replaceChildren()};
 }catch(e){setError('3D rendering unavailable: '+e.message);renderer?.dispose()}
 },[]);
 return <div className="road"><div className="map-canvas" ref={mount}/>{error&&<div className="road-error" role="alert">{error}</div>}
 <div className="nav-instruction"><div className="turn-arrow">↑</div><div><strong>Continue straight</strong><small>{(remaining/1000).toFixed(1)} km remaining</small></div></div>
 <div className="map-label">SIMULATED ROAD</div>
 <div className="nav-bottom"><div className="speed"><strong>{SPEED_KMH}</strong><small>km/h</small></div><div className="route-detail"><strong>{(remaining/1000).toFixed(1)} km</strong><small>Route remaining</small></div><div className="lane-label"><i/> Left lane</div></div></div>
}
