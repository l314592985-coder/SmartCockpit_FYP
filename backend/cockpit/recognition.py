"""D4 pilot rules. All coordinates are in mirrored display pixels."""
from math import atan2, degrees, hypot, pi
from statistics import mean

def classify_path(points, scale):
    """points = [(monotonic_ms, x, y), ...]; output is an action or None."""
    if len(points) < 4 or scale < 8 or not 150 <= points[-1][0]-points[0][0] <= 2000:
        return None
    xy = [((x-points[0][1])/scale, -(y-points[0][2])/scale) for _,x,y in points]
    xs, ys = zip(*xy)
    sx, sy = max(xs)-min(xs), max(ys)-min(ys)
    dx, dy = xs[-1], ys[-1]
    closure = hypot(dx,dy)
    # Estimate winding around the bounding box centre to suppress local jitter.
    cx,cy=(min(xs)+max(xs))/2,(min(ys)+max(ys))/2
    angles=[atan2(y-cy,x-cx) for x,y in xy if hypot(x-cx,y-cy)>.12]
    turn=degrees(sum((b-a+pi)%(2*pi)-pi for a,b in zip(angles,angles[1:])))
    circle = min(sx,sy)>=.58 and min(sx,sy)>=.42*max(sx,sy) and closure<=max(.45,.4*max(sx,sy)) and 265<=abs(turn)<=455
    swipe = abs(dx)>=1.05 and sy<=max(.48,.42*abs(dx)) and abs(dx)>=.78*sx
    if circle == swipe:
        return None
    if circle:
        return "VOLUME_UP" if turn < 0 else "VOLUME_DOWN"
    return "NEXT_TRACK" if dx > 0 else "PREVIOUS_TRACK"

class GestureTracker:
    def __init__(self):
        self.reset()
        self.cooldown_until = 0
        self.note="Waiting"
        self.count=0
        self.last="None"
    def reset(self):
        self.rest = None
        self.path = []
        self.rest_start = None
        self.last_t = None
        self.scale = 0
    def update(self, t, point, scale):
        if self.last_t is not None and t-self.last_t > 150:
            if self.path: self.note="Tracking gap >150 ms"
            self.reset()
        if point is None or scale < 8:
            return None
        if self.last_t is not None and t <= self.last_t:
            self.reset()
            return None
        self.last_t = t
        if t < self.cooldown_until:
            self.rest = None
            return None
        x,y = point
        if self.rest is None:
            self.rest = (t,x,y)
            return None
        if not self.path:
            if hypot(x-self.rest[1],y-self.rest[2]) < .20*scale:
                return None
            self.scale = scale
            self.path = [(max(t-70,self.rest[0]),self.rest[1],self.rest[2]), (t,x,y)]
            self.rest_start = (t,x,y)
            return None
        self.path.append((t,x,y))
        if hypot(x-self.rest_start[1],y-self.rest_start[2]) > .24*self.scale:
            self.rest_start = (t,x,y)
        if t-self.rest_start[0] >= 210:
            motion = [p for p in self.path if p[0] <= self.rest_start[0]+60]
            dx=(motion[-1][1]-motion[0][1])/self.scale
            dy=(max(p[2] for p in motion)-min(p[2] for p in motion))/self.scale
            self.note=f"Rejected: dx {dx:.2f}, height {dy:.2f}, {motion[-1][0]-motion[0][0]} ms"
            result = classify_path(motion,self.scale)
            self.reset()
            self.rest = (t,x,y)
            if result:
                self.count+=1
                self.last=result
                self.note="Accepted"
                self.cooldown_until = t+500
                return result, motion[0][0]
        elif t-self.path[0][0] > 2250:
            self.note="Timeout: stop briefly after moving"
            self.reset()
        return None

def gaze_ratios(landmarks):
    """Uncalibrated ratio preview only: cannot select a cockpit target."""
    ratios=[]
    for iris, left, right, top, bottom in [(468,33,133,159,145),(473,362,263,386,374)]:
        a,b = sorted((landmarks[left].x, landmarks[right].x))
        c,d = sorted((landmarks[top].y, landmarks[bottom].y))
        if b-a < .005 or d-c < .002:
            return None
        ratios.append(((landmarks[iris].x-a)/(b-a),(landmarks[iris].y-c)/(d-c)))
    return tuple(round(mean(r[i] for r in ratios),3) for i in (0,1))
