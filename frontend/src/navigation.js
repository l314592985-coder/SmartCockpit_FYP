// Forward-looking simulation: ego travels toward negative Z on a left-hand lane.
export const ROAD_HALF_WIDTH=5.8;
export const CENTER_LINE_WIDTH=.14;
export const EGO_X=-ROAD_HALF_WIDTH/2;
export const VEHICLE_WIDTH=2.12; // includes wheels and mirror clearance
export const SPEED_KMH=50;
export const SPEED_MPS=SPEED_KMH/3.6;
export const ROUTE_LENGTH_M=3200;
export function leftLaneBounds(){return {left:EGO_X-VEHICLE_WIDTH/2,right:EGO_X+VEHICLE_WIDTH/2}}
export function isInLeftLane(x,width=VEHICLE_WIDTH){
 return x-width/2>-ROAD_HALF_WIDTH && x+width/2<-CENTER_LINE_WIDTH/2;
}
export function advanceDistance(distance,elapsedSeconds){
 return (distance+Math.max(0,elapsedSeconds)*SPEED_MPS)%ROUTE_LENGTH_M;
}
export function wrapScenery(z,delta,near=24,span=320){
 const moved=z+delta;
 return moved>near?moved-span:moved;
}
