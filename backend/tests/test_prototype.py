"""Synthetic rule tests and local API/WS integration tests, not camera accuracy tests."""
import tempfile, unittest, math, time
from pathlib import Path
from fastapi.testclient import TestClient
from cockpit.recognition import classify_path, GestureTracker
from cockpit import main

class RuleTests(unittest.TestCase):
    @staticmethod
    def circle(sign):
        return [(i*40,100+50*math.cos(sign*2*math.pi*i/24),100+50*math.sin(sign*2*math.pi*i/24)) for i in range(25)]
    def test_clockwise(self): self.assertEqual(classify_path(self.circle(1),100),"VOLUME_UP")
    def test_counterclockwise(self): self.assertEqual(classify_path(self.circle(-1),100),"VOLUME_DOWN")
    def test_swipe_right(self): self.assertEqual(classify_path([(i*60,i*20,0) for i in range(9)],100),"NEXT_TRACK")
    def test_swipe_left(self): self.assertEqual(classify_path([(i*60,-i*20,0) for i in range(9)],100),"PREVIOUS_TRACK")
    def test_no_command(self): self.assertIsNone(classify_path([(i*60,i,0) for i in range(9)],100))
    def test_gap_reset(self):
        tracker=GestureTracker();tracker.update(0,(0,0),100);tracker.update(40,(30,0),100)
        self.assertTrue(tracker.path)
        tracker.update(250,(60,0),100)
        self.assertFalse(tracker.path)

class ApiTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        main.store.kind='jsonl'; main.store.path=Path(self.tmp.name)/'events.jsonl'
        main.sessions.clear();main.pending.clear();main.commands.clear();main.active_session=None
        main.camera.state={"status":"off","face":False,"hand":False}
        self.client=TestClient(main.app)
    def tearDown(self): self.tmp.cleanup()
    def test_session_state_and_gaze_guard(self):
        r=self.client.post('/api/sessions',json={});self.assertEqual(r.status_code,201)
        sid=r.json()['session_id']
        with self.client.websocket_connect('/ws/cockpit/'+sid) as ws:
            s=ws.receive_json();self.assertEqual(s['driving_mode'],'manual');self.assertFalse(s['gaze_enabled'])
            ws.receive_json()
            ws.send_json({'type':'set_mode','driving_mode':'autonomous'})
            s=ws.receive_json();self.assertEqual(s['driving_mode'],'autonomous');self.assertFalse(s['gaze_enabled'])
            ws.send_json({'type':'start_calibration'})
            self.assertEqual(ws.receive_json()['status'],'planned')
    def test_gesture_message_and_persistence_synthetic(self):
        sid=self.client.post('/api/sessions',json={}).json()['session_id']
        main.camera.state={'status':'ready','face':False,'hand':True}
        with self.client.websocket_connect('/ws/cockpit/'+sid) as ws:
            ws.receive_json();ws.receive_json()
            now=time.time()*1000
            main.on_gesture('VOLUME_UP',now-300,now)
            cmd=ws.receive_json()
            self.assertEqual(cmd['action'],'VOLUME_UP')
            ws.send_json({'type':'feedback_shown','event_id':cmd['event_id']})
            saved=ws.receive_json();self.assertEqual(saved['type'],'event_saved')
            self.assertIsNone(saved['event']['response_latency_ms'])
        rows=self.client.get('/api/sessions/'+sid+'/events').json()['events']
        self.assertEqual(len(rows),1);self.assertEqual(rows[0]['event_value'],'VOLUME_UP')
    def test_invalid_mode(self):
        self.assertEqual(self.client.post('/api/sessions',json={'driving_mode':'bad'}).status_code,422)
    def test_unknown_session(self): self.assertEqual(self.client.get('/api/sessions/missing/events').status_code,404)

if __name__=='__main__': unittest.main()
