import sys, numpy as np
sys.path.insert(0, '/tmp/ref')
import make_generic as mg
from splat import splat
PAL = {0:(.80,.06,.08),1:(.10,.18,.28),2:(.03,.03,.03),3:(.55,.57,.60),4:(.06,.06,.07),5:(.16,.15,.14),6:(1,.97,.85),7:(.9,.05,.05),8:(.9,.75,.1),9:(.8,.8,.85),10:(.10,.10,.11),11:(.35,.35,.38),12:(.05,.06,.08)}
for name in (sys.argv[1:] or list(mg.SPECS)):
    meta, P, N, G, W, lines = mg.build_car(name)
    col = np.array([PAL[int(g)] for g in G])
    splat(P, N, col, '/tmp/ref/out/gen_%s.png' % name, W=800, H=440, span=5.6, centre=(0, 0, 0.75))
    print(name, len(P), 'lines', len(lines))
