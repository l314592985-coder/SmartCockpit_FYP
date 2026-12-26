import test from 'node:test';
import assert from 'node:assert/strict';
import {EGO_X,VEHICLE_WIDTH,ROAD_HALF_WIDTH,CENTER_LINE_WIDTH,leftLaneBounds,isInLeftLane,advanceDistance,wrapScenery,SPEED_MPS,ROUTE_LENGTH_M} from '../src/navigation.js';
test('Entire ego vehicle, including clearance, is left of centre yellow line',()=>{
 const bounds=leftLaneBounds();
 assert.ok(bounds.left>-ROAD_HALF_WIDTH);
 assert.ok(bounds.right<-CENTER_LINE_WIDTH/2);
 assert.ok(isInLeftLane(EGO_X,VEHICLE_WIDTH));
 assert.equal(isInLeftLane(0,VEHICLE_WIDTH),false);
});
test('Navigation distance progresses at actual simulated vehicle speed and wraps',()=>{
 assert.ok(Math.abs(advanceDistance(0,1)-SPEED_MPS)<1e-8);
 assert.ok(advanceDistance(ROUTE_LENGTH_M-1,1)<SPEED_MPS);
});
test('Road furniture and markings wrap continuously in perspective scene',()=>{
 assert.equal(wrapScenery(23,2),-295);
 assert.equal(wrapScenery(-10,2),-8);
});
