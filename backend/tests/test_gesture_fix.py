import unittest,math
from cockpit.recognition import GestureTracker
class StreamTests(unittest.TestCase):
    def stream(self,fn):
        g=GestureTracker()
        return [r[0] for t in range(0,1600,40) if (r:=g.update(t,fn(t),100))]
    def test_drift(self):
        self.assertEqual(self.stream(lambda t:(min(t,640)/4,min(t,640)*.08)),['NEXT_TRACK'])
    def test_dropout(self):
        self.assertEqual(self.stream(lambda t:None if t==320 else (-min(t,640)/4,0)),['PREVIOUS_TRACK'])
    def test_shaky_end(self):
        self.assertEqual(self.stream(lambda t:(min(t,640)/4,10*(1 if t%80 else -1) if t>=640 else 0)),['NEXT_TRACK'])
    def test_circle_stream(self):
        for sign,cmd in [(1,'VOLUME_UP'),(-1,'VOLUME_DOWN')]:
            def circle(t):
                a=sign*math.tau*min(t,880)/880
                return 56*math.cos(a)+3*math.sin(t),56*math.sin(a)+3*math.cos(t)
            self.assertEqual(self.stream(circle),[cmd])
    def test_noncommands(self):
        for f in [lambda t:(10*math.sin(t),8*math.cos(t)),lambda t:(0,min(t,640)/3),lambda t:(min(t,640)/4,min(t,640)/4),lambda t:None if 240<=t<=440 else (min(t,640)/4,0)]:
            self.assertEqual(self.stream(f),[])
