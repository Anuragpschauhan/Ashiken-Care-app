"""Generates the flat cartoon exercise illustrations in public/illustrations/ used
on the landing page. Run: python3 scripts/generate_illustrations.py public/illustrations"""
import math, os, sys
OUT = sys.argv[1]
SKIN, SKIN_B = "#EDB98F", "#D9A07A"
SHIRT, SHIRT_B = "#149CAC", "#0E7C89"
PANTS, PANTS_B = "#2F4858", "#22384A"
SHOE = "#3A3A3A"; HAIR = "#D4D4D4"; HAIR_D = "#BDBDBD"; LIPS = "#C0566B"; WOOD = "#E3A857"; WOOD_D = "#C98A3E"
MAT = "#BFE3E8"; ACC = "#F8A424"; FLOOR = 110

def ln(pts, color, w):
    d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts)
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'

def dot(x, y, r, fill):
    return f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{fill}"/>'

def head(c, face):
    """Senior woman: grey bob with a bun, fringe, eyelashes, rose lips, small earring."""
    fx, fy = face; n = math.hypot(fx, fy); fx, fy = fx/n, fy/n
    hx, hy = c
    if abs(fy) > 3*abs(fx):  # front view: symmetric hair
        s = dot(hx, hy-11, 4.6, HAIR_D)                      # bun on top
        s += dot(hx-6, hy+2, 5.4, HAIR) + dot(hx+6, hy+2, 5.4, HAIR)  # bob sides
        s += dot(hx, hy-2, 9.8, HAIR)
        s += dot(hx, hy+1, 7.8, SKIN)
        s += dot(hx-3.5, hy-5.5, 3.6, HAIR) + dot(hx+3.5, hy-5.5, 3.6, HAIR)  # fringe
        for sx in (-1, 1):
            ex = hx + sx*3
            s += dot(ex, hy, 1.2, "#2B2B2B") + ln([(ex+sx*1.0, hy-0.6), (ex+sx*1.8, hy-1.2)], "#2B2B2B", 0.7)
            s += dot(hx+sx*7.6, hy+3.5, 1.4, ACC)            # earrings
        s += f'<path d="M{hx-2.4:.1f},{hy+4:.1f} Q{hx:.1f},{hy+6:.1f} {hx+2.4:.1f},{hy+4:.1f}" fill="none" stroke="{LIPS}" stroke-width="1.3" stroke-linecap="round"/>'
        return s
    px, py = -fy, fx  # perpendicular
    if py > 0: px, py = -px, -py  # "up" side of the face
    s = dot(hx-fx*8+px*6, hy-fy*8+py*6, 4.8, HAIR_D)        # bun, back-top
    s += dot(hx-fx*5-px*4, hy-fy*5-py*4, 6.2, HAIR)          # bob over the nape
    s += dot(hx-fx*2.2+px*0.4, hy-fy*2.2+py*0.4, 9.8, HAIR)
    s += dot(hx+fx*0.8, hy+fy*0.8, 8.2, SKIN)
    s += dot(hx+fx*1.2+px*7.6, hy+fy*1.2+py*7.6, 3.4, HAIR)  # fringe
    ex, ey = hx+fx*5+px*1.8, hy+fy*5+py*1.8
    s += dot(ex, ey, 1.3, "#2B2B2B")
    s += ln([(ex+fx*0.9+px*0.5, ey+fy*0.9+py*0.5), (ex+fx*1.7+px*1.1, ey+fy*1.7+py*1.1)], "#2B2B2B", 0.7)  # lash
    s += dot(hx-fx*1.8-px*5.6, hy-fy*1.8-py*5.6, 1.5, ACC)  # earring
    # smile
    mx, my = hx+fx*5.2-px*2.6, hy+fy*5.2-py*2.6
    s += f'<path d="M{mx-fx*1.6:.1f},{my-fy*1.6:.1f} Q{mx+fx*0.4-px*1.2:.1f},{my+fy*0.4-py*1.2:.1f} {mx+fx*1.8:.1f},{my+fy*1.8:.1f}" fill="none" stroke="{LIPS}" stroke-width="1.3" stroke-linecap="round"/>'
    return s

def figure(p, face=(1, 0)):
    """p: dict of joints. legs: hip,bk,ba,bt (back) fk,fa,ft (front). arms: sh, be,bw (back) fe,fw (front). head."""
    s = ""
    s += ln([p["hip"], p["bk"], p["ba"]], PANTS_B, 12)
    s += ln([p["ba"], p["bt"]], SHOE, 7)
    s += ln([p["sh"], p["be"]], SHIRT_B, 10) + ln([p["be"], p["bw"]], SKIN_B, 7)
    s += f'<circle cx="{p["bw"][0]}" cy="{p["bw"][1]}" r="4.2" fill="{SKIN_B}"/>'
    s += p.get("behind", "")
    s += ln([p["hip"], p["fk"], p["fa"]], PANTS, 12)
    s += ln([p["fa"], p["ft"]], SHOE, 7)
    s += ln([p["hip"], p["sh"]], SHIRT, 22)
    s += head(p["head"], face)
    s += p.get("mid", "")
    s += ln([p["sh"], p["fe"]], SHIRT, 10) + ln([p["fe"], p["fw"]], SKIN, 7)
    s += f'<circle cx="{p["fw"][0]}" cy="{p["fw"][1]}" r="4.2" fill="{SKIN}"/>'
    return s

def chair(x, facing=1, back=True):
    """Side-view chair; seat from x to x+30*facing, backrest at x."""
    x2 = x + 30*facing
    s = ln([(x, FLOOR), (x, 76)], WOOD_D, 4) + ln([(x2, FLOOR), (x2, 76)], WOOD_D, 4)
    if back: s += ln([(x, 76), (x - 3*facing, 40)], WOOD, 5)
    s += ln([(x - 2*facing, 75), (x2 + 2*facing, 75)], WOOD, 6)
    return s

def dumbbell(c, vertical=True):
    x, y = c
    if vertical:
        return (ln([(x, y-8), (x, y+8)], "#555", 3) + f'<rect x="{x-5}" y="{y-12}" width="10" height="5" rx="2" fill="{ACC}"/>'
                f'<rect x="{x-5}" y="{y+7}" width="10" height="5" rx="2" fill="{ACC}"/>')
    return (ln([(x-8, y), (x+8, y)], "#555", 3) + f'<rect x="{x-12}" y="{y-5}" width="5" height="10" rx="2" fill="{ACC}"/>'
            f'<rect x="{x+7}" y="{y-5}" width="5" height="10" rx="2" fill="{ACC}"/>')

def mat(x1, x2):
    return f'<rect x="{x1}" y="{FLOOR-4}" width="{x2-x1}" height="6" rx="3" fill="{MAT}"/>'

def arc(d):
    return (f'<path d="{d}" fill="none" stroke="{ACC}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 5"/>')

def arrow(x, y, ang):
    a = math.radians(ang); L = 6
    p1 = (x - L*math.cos(a-0.5), y - L*math.sin(a-0.5)); p2 = (x - L*math.cos(a+0.5), y - L*math.sin(a+0.5))
    return ln([p1, (x, y), p2], ACC, 2.4)

def svg(body, bgx=110, floor=True):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -8 220 128" width="440" height="256">'
            f'<rect y="-8" width="220" height="128" fill="#FFFFFF"/>'
            f'<circle cx="{bgx}" cy="64" r="50" fill="#E3F3F5"/>'
            f'<circle cx="{bgx+52}" cy="30" r="9" fill="#FEF3E2"/>'
            + (f'<rect x="14" y="{FLOOR}" width="192" height="3" rx="1.5" fill="#E6E6E6"/>' if floor else "") + body + '</svg>')

P = {}
# 1 Standing squat: chair behind, sitting back, arms reaching forward
P["standing-squat"] = svg(chair(74, 1) + figure(dict(
    hip=(100, 74), bk=(122, 80), ba=(116, 106), bt=(126, 107), fk=(125, 78), fa=(119, 106), ft=(130, 107),
    sh=(115, 48), be=(131, 50), bw=(148, 49), fe=(133, 46), fw=(151, 45), head=(124, 33)), face=(1, -0.2))
    + arc("M88,64 Q84,78 92,88") + arrow(92, 88, 60))
# 2 Calf raise: chair in front, hands on backrest, up on toes
P["calf-raise"] = svg(chair(146, 1) + figure(dict(
    hip=(108, 56), bk=(106, 80), ba=(104, 99), bt=(112, 108), fk=(110, 80), fa=(108, 99), ft=(117, 108),
    sh=(112, 27), be=(126, 40), bw=(141, 41), fe=(128, 38), fw=(143, 40), head=(116, 13)), face=(1, 0))
    + arc("M90,104 L90,86") + arrow(90, 86, -90))
# 3 Hip extension: holding chair in front, back leg straight behind
P["hip-extension"] = svg(chair(150, 1) + figure(dict(
    hip=(112, 58), bk=(96, 80), ba=(82, 100), bt=(78, 108), fk=(114, 82), fa=(114, 106), ft=(124, 107),
    sh=(120, 30), be=(134, 42), bw=(146, 41), fe=(136, 40), fw=(148, 39), head=(125, 16)), face=(1, 0))
    + arc("M74,92 Q78,78 88,70") + arrow(88, 70, -40))
# 4 Leg curl: holding chair, back heel toward buttock
P["leg-curl"] = svg(chair(150, 1) + figure(dict(
    hip=(112, 58), bk=(110, 82), ba=(90, 74), bt=(86, 82), fk=(114, 82), fa=(114, 106), ft=(124, 107),
    sh=(118, 30), be=(133, 42), bw=(146, 41), fe=(135, 40), fw=(148, 39), head=(123, 16)), face=(1, 0))
    + arc("M84,100 Q76,88 82,76") + arrow(82, 76, -70))
# 5 Single leg lunge: hand on chair, back knee lowered
P["single-leg-lunge"] = svg(chair(152, 1) + figure(dict(
    hip=(110, 70), bk=(92, 96), ba=(72, 100), bt=(68, 108), fk=(130, 78), fa=(128, 106), ft=(138, 107),
    sh=(112, 42), be=(126, 54), bw=(146, 51), fe=(124, 58), fw=(118, 70), head=(116, 28)), face=(1, -0.1))
    + arc("M86,72 L86,88") + arrow(86, 88, 90))
# 6 Shifting side to side: front view, weight on one leg, arrows both sides
P["shifting-side-to-side"] = svg(figure(dict(
    hip=(114, 58), bk=(104, 82), ba=(98, 106), bt=(92, 107), fk=(124, 82), fa=(128, 106), ft=(134, 107),
    sh=(110, 30), be=(94, 46), bw=(92, 62), fe=(126, 46), fw=(130, 62), head=(108, 15)), face=(0.05, 1))
    + arc("M70,40 L84,40") + arrow(70, 40, 180) + arc("M140,40 L154,40") + arrow(154, 40, 0))
# 7 Baby cobra: lying on front, chest slightly lifted on forearms
P["baby-cobra"] = svg(mat(30, 196) + figure(dict(
    hip=(100, 100), bk=(74, 102), ba=(48, 103), bt=(42, 98), fk=(74, 102), fa=(48, 103), ft=(42, 98),
    sh=(138, 86), be=(140, 103), bw=(156, 103), fe=(142, 103), fw=(158, 103), head=(156, 74)), face=(1, -0.5))
    + arc("M150,58 Q162,58 168,66") + arrow(168, 66, 50))
# 8 Bridge walkout: on back, hips raised, knees bent
P["bridge-walkout"] = svg(mat(30, 196) + figure(dict(
    hip=(104, 78), bk=(128, 72), ba=(140, 102), bt=(150, 103), fk=(130, 74), fa=(144, 102), ft=(154, 103),
    sh=(66, 96), be=(80, 104), bw=(94, 104), fe=(82, 104), fw=(96, 104), head=(50, 98)), face=(-0.3, -1))
    + arc("M104,60 L104,48") + arrow(104, 48, -90))
# 9 Hammer curls: standing, one arm curled with dumbbell
P["bicep-curls-hammer-curls"] = svg(figure(dict(
    hip=(108, 56), bk=(106, 80), ba=(104, 106), bt=(113, 107), fk=(112, 80), fa=(112, 106), ft=(121, 107),
    sh=(112, 27), be=(100, 44), bw=(96, 60), fe=(116, 46), fw=(128, 30), head=(116, 13),
    behind=dumbbell((96, 62)), mid=""), face=(1, 0)) + dumbbell((129, 28))
    + arc("M140,58 Q150,40 140,24") + arrow(140, 24, -110))
# 10 Superman: lying face down, arms and legs lifted
P["back-extension-superman"] = svg(mat(22, 200) + figure(dict(
    hip=(98, 98), bk=(72, 94), ba=(46, 88), bt=(40, 82), fk=(72, 96), fa=(46, 92), ft=(40, 86),
    sh=(132, 92), be=(150, 86), bw=(168, 80), fe=(152, 84), fw=(172, 76), head=(144, 80)), face=(1, -0.3))
    + arc("M44,70 Q40,62 46,56") + arrow(46, 56, -60) + arc("M176,62 Q182,56 178,50") + arrow(178, 50, -110))

# --- App chooser cards (#apps) ---
# Proactive Care: a longitudinal health profile card with the senior's bust and a trend line
def proactive():
    s = '<rect x="34" y="10" width="152" height="96" rx="10" fill="#FFFFFF" stroke="#D5ECEF" stroke-width="2"/>'
    s += '<rect x="34" y="10" width="152" height="16" rx="8" fill="#E3F3F5"/><rect x="34" y="18" width="152" height="8" fill="#E3F3F5"/>'
    s += dot(44, 18, 2.4, ACC) + dot(52, 18, 2.4, "#BFE3E8") + dot(60, 18, 2.4, "#BFE3E8")
    s += '<clipPath id="av"><circle cx="66" cy="56" r="22"/></clipPath><circle cx="66" cy="56" r="22" fill="#E3F3F5"/><g clip-path="url(#av)">'
    s += ln([(66, 72), (66, 90)], SHIRT, 24) + head((66, 54), (1, 0.15)) + '</g>'
    s += '<rect x="42" y="86" width="48" height="12" rx="6" fill="#E3F3F5"/>'
    for k, w in enumerate((48, 40, 52)):
        s += f'<rect x="98" y="{36+k*9}" width="{w}" height="4" rx="2" fill="{"#2F4858" if k == 0 else "#D5D5D5"}"/>'
    s += ln([(98, 92), (112, 92), (118, 80), (126, 100), (132, 86), (142, 86), (150, 76), (160, 82), (172, 70)], SHIRT, 2.6)
    for x, y in ((112, 92), (142, 86), (172, 70)):
        s += dot(x, y, 3, ACC)
    s += f'<path d="M168,36 a6,6 0 0 1 10,-2 a6,6 0 0 1 10,2 q0,8 -10,14 q-10,-6 -10,-14z" fill="{ACC}" transform="translate(-6,0)"/>'
    return s
P["app-proactive-care"] = svg(proactive(), floor=False)

# Thali: a steel plate from above with katoris, rice, roti and salad
def thali():
    cx, cy = 110, 58
    s = dot(cx, cy+3, 50, "#D9DEE0") + dot(cx, cy, 50, "#E9EDEE") + dot(cx, cy, 43, "#F5F7F7")
    for (x, y, fill) in ((86, 30, "#F2C14E"), (110, 24, "#7FB069"), (134, 30, "#C8553D"), (148, 52, "#FFFFFF")):
        s += dot(x, y+1.5, 11.5, "#C9CFD1") + dot(x, y, 11.5, "#E1E6E7") + dot(x, y, 8.5, fill)
    s += dot(134, 28, 1.4, "#F6D7A7") + dot(84, 28, 1.6, "#FFE08A") + dot(108, 22, 1.4, "#A9D18E") + dot(113, 26, 1.2, "#A9D18E")
    for (x, y) in ((76, 64), (82, 72)):  # rotis
        s += dot(x, y, 15, "#E8C690") + dot(x-4, y-3, 1.6, "#B9824A") + dot(x+5, y+2, 1.4, "#B9824A") + dot(x+1, y+7, 1.2, "#B9824A")
    s += f'<ellipse cx="{cx+18}" cy="{cy+18}" rx="18" ry="12" fill="#FFFFFF" stroke="#ECECEC" stroke-width="1.5"/>'  # rice
    s += dot(cx+12, cy+16, 1.2, "#E5E5E5") + dot(cx+20, cy+20, 1.2, "#E5E5E5") + dot(cx+25, cy+14, 1.2, "#E5E5E5")
    s += dot(108, 52, 6, "#9BCB6B") + dot(108, 52, 4.2, "#C9E4A6") + dot(100, 58, 5, "#E85D4A") + dot(100, 58, 3.4, "#F28B7A")  # salad
    s += f'<path d="M96,48 l7,-3" stroke="#F8A424" stroke-width="3" stroke-linecap="round"/>'
    s += f'<path d="M166,90 q10,-14 24,-14" fill="none" stroke="{ACC}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 5"/>'
    s += ln([(170, 24), (176, 30), (188, 16)], SHIRT, 3)  # tick
    return s
P["app-thali"] = svg(thali(), floor=False)

os.makedirs(OUT, exist_ok=True)
for k, v in P.items():
    open(os.path.join(OUT, k + ".svg"), "w").write(v)
print(len(P), "written")
