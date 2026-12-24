"""Build src/track/monaco.ts from the chained OSM centerline.

- race direction (Sainte-Devote first), start at the start/finish node
- resampled every 8 m, light smoothing
- elevation from known landmark heights along the lap (DEM is unusable here)
- tunnel ranges from OSM tunnel=yes
- landmark positions (casino, pool) in local metres
Also writes a PPM top view for a visual check.

Usage: python3 -I build_monaco.py chain.json landmarks.json out.ts preview.ppm
"""
import json
import math
import sys

from packed_points import decimals, points_ts

d = json.load(open(sys.argv[1]))
lm = json.load(open(sys.argv[2]))
pts = d["points"]
lat0, lon0 = d["lat0"], d["lon0"]

# race direction: keep start point first, reverse the rest
pts = [pts[0]] + list(reversed(pts[1:]))

# cumulative distance
def cum(ps):
    c = [0.0]
    for i in range(1, len(ps)):
        c.append(c[-1] + math.hypot(ps[i][0] - ps[i - 1][0], ps[i][1] - ps[i - 1][1]))
    return c

c = cum(pts + [pts[0]])
L = c[-1]

# street boundaries in race order (first occurrence start/end distances)
spans = []
for i, p in enumerate(pts):
    name = p[2]
    if not spans or spans[-1][0] != name:
        spans.append([name, c[i], c[i]])
    spans[-1][2] = c[i + 1]
for s in spans:
    print(f"{s[1]:7.0f} {s[2]:7.0f}  {s[0]}")

def first(name, which=1, nth=0):
    found = [s for s in spans if s[0] == name]
    return found[nth][which]

# elevation anchors (distance → metres), race order
anchors = [
    (0, 7.0),
    (first("Boulevard Albert 1er", 2, 0), 8.0),            # Sainte-Devote
    (first("Avenue d'Ostende", 1), 9.0),                   # start of Beau Rivage climb
    (first("Avenue d'Ostende", 2), 33.0),                  # top of Beau Rivage
    ((first("Avenue de Monte-Carlo", 1, 0) + first("Avenue de Monte-Carlo", 2, 0)) / 2, 40.0),  # Massenet
    (first("Place du Casino", 1), 44.0),                   # Casino square (highest)
    (first("Place du Casino", 2), 43.0),
    (first("Avenue des Spélugues", 1), 39.0),              # Mirabeau Haute
    (first("Avenue des Spélugues", 2), 20.0),              # after the hairpin / Mirabeau Bas
    (first("Avenue Princesse Grace", 2), 11.0),            # Portier
    (first("Boulevard Louis II", 2, 0), 8.0),              # tunnel exit
    (first("Quai des États-Unis", 1), 4.0),                # Tabac
    (first("Route de la Piscine", 1), 3.0),                # swimming pool
    (first("Quai Antoine 1er", 1), 3.5),                   # Rascasse
    (first("Avenue du Port", 1), 5.0),                     # Anthony Noghes
    (L, 7.0),
]
anchors.sort()
print("anchors:", [(round(a), h) for a, h in anchors])

def elev(s):
    for (s0, h0), (s1, h1) in zip(anchors, anchors[1:]):
        if s0 <= s <= s1:
            u = (s - s0) / (s1 - s0 or 1)
            u = u * u * (3 - 2 * u)  # smoothstep: no slope kinks at anchors
            return h0 + (h1 - h0) * u
    return anchors[-1][1]

# resample every 8 m along the closed polyline
STEP = 8.0
closed = pts + [pts[0]]
out = []
j = 0
n = int(L // STEP)
for k in range(n):
    s = k * L / n
    while c[j + 1] < s:
        j += 1
    u = (s - c[j]) / (c[j + 1] - c[j] or 1)
    a, b = closed[j], closed[j + 1]
    out.append([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[3] or b[3], s])

# light smoothing of x/z (OSM node noise), keep tunnel flags
sm = []
for i in range(n):
    p0, p1, p2 = out[i - 1], out[i], out[(i + 1) % n]
    sm.append([(p0[0] + 2 * p1[0] + p2[0]) / 4, (p0[1] + 2 * p1[1] + p2[1]) / 4, p1[2], p1[3]])

# smooth elevation with a wide window so gradients stay realistic
ys = [elev(p[3]) for p in sm]
W = 4
ys = [sum(ys[(i + k) % n] for k in range(-W, W + 1)) / (2 * W + 1) for i in range(n)]

# game coordinates: x_game = -east so that the map is not mirrored
# (car frame: +x is LEFT when facing +z) → x_game = -east, z_game = north
def g(xe, zn):
    return (-xe, zn)

def local(lat, lon):
    R = 6371000.0
    return ((lon - lon0) * math.radians(1) * R * math.cos(math.radians(lat0)), (lat - lat0) * math.radians(1) * R)

pts_game = [(*g(p[0], p[1]), y) for p, y in zip(sm, ys)]
tunnels = []
for i, p in enumerate(sm):
    if p[2] and (not tunnels or tunnels[-1][1] != i - 1):
        tunnels.append([i, i])
    elif p[2]:
        tunnels[-1][1] = i
# merge tunnel ranges separated by short gaps (OSM splits the tunnel)
merged = []
for t in tunnels:
    if merged and t[0] - merged[-1][1] <= 4:
        merged[-1][1] = t[1]
    else:
        merged.append(t)
tun_m = [[round(a * L / n), round(b * L / n)] for a, b in merged]

marks = {k: g(*local(*v)) for k, v in lm.items() if k in ("casino", "pool")}

# ---------- road width, measured from OSM sidewalks / walls (optional 6th arg: raw map.json) ----------
# For each centerline point, cast a perpendicular ray left and right and find the
# first sidewalk (or wall / guard rail) line. Sidewalk lines run along the middle
# of the sidewalk, so subtract half a sidewalk on each side.
SIDEWALK_HALF = 1.0
MIN_W, MAX_W, FALLBACK_W = 7.0, 13.5, 10.0
widths = [FALLBACK_W] * n
width_src = "fallback"
if len(sys.argv) > 5:
    raw = json.load(open(sys.argv[5]))
    nodes_r = {e["id"]: (e["lat"], e["lon"]) for e in raw["elements"] if e["type"] == "node"}
    edges = []
    for e in raw["elements"]:
        if e["type"] != "way":
            continue
        t = e.get("tags", {})
        is_edge = (
            t.get("footway") == "sidewalk"
            or t.get("barrier") in ("guard_rail", "wall", "retaining_wall", "kerb", "jersey_barrier")
        )
        if not is_edge:
            continue
        pts_e = [local(*nodes_r[nid]) for nid in e["nodes"] if nid in nodes_r]
        half = SIDEWALK_HALF if t.get("footway") == "sidewalk" else 0.0
        for a, b in zip(pts_e, pts_e[1:]):
            edges.append((a, b, half))

    # spatial hash of edge segments (20 m cells)
    CELLW = 20.0
    grid_e = {}
    for k, (a, b, _) in enumerate(edges):
        for cx in range(int(math.floor(min(a[0], b[0]) / CELLW)), int(math.floor(max(a[0], b[0]) / CELLW)) + 1):
            for cz in range(int(math.floor(min(a[1], b[1]) / CELLW)), int(math.floor(max(a[1], b[1]) / CELLW)) + 1):
                grid_e.setdefault((cx, cz), []).append(k)

    def ray(px_, pz_, dx, dz, maxd=14.0):
        """distance to the first edge segment along the ray (minus sidewalk half width)"""
        best = None
        cand = set()
        for s in (0, 0.5, 1.0):
            qx, qz = px_ + dx * maxd * s, pz_ + dz * maxd * s
            for ox in (-1, 0, 1):
                for oz in (-1, 0, 1):
                    cand.update(grid_e.get((int(math.floor(qx / CELLW)) + ox, int(math.floor(qz / CELLW)) + oz), []))
        for k in cand:
            (ax, az), (bx, bz), half = edges[k]
            ex, ez = bx - ax, bz - az
            den = dx * ez - dz * ex
            if abs(den) < 1e-9:
                continue
            t_ = ((ax - px_) * ez - (az - pz_) * ex) / den
            u_ = ((ax - px_) * dz - (az - pz_) * dx) / den
            if 1.5 < t_ < maxd and 0 <= u_ <= 1:
                d_ = t_ - half
                if best is None or d_ < best:
                    best = d_
        return best

    raw_w = []
    for i in range(n):
        p0, p2 = sm[i - 1], sm[(i + 1) % n]
        tx, tz = p2[0] - p0[0], p2[1] - p0[1]
        l_ = math.hypot(tx, tz) or 1
        tx, tz = tx / l_, tz / l_
        nx_, nz_ = -tz, tx  # left normal in east/north
        dl = ray(sm[i][0], sm[i][1], nx_, nz_)
        dr = ray(sm[i][0], sm[i][1], -nx_, -nz_)
        w = None
        if dl is not None and dr is not None:
            w = dl + dr
        if w is not None and not (MIN_W - 1 <= w <= MAX_W + 2):
            w = None  # implausible (crossing street, plaza…)
        raw_w.append(w)

    measured = sum(1 for w in raw_w if w is not None)
    # fill gaps by linear interpolation along the lap
    known = [i for i, w in enumerate(raw_w) if w is not None]
    if known:
        filled = [0.0] * n
        for i in range(n):
            if raw_w[i] is not None:
                filled[i] = raw_w[i]
                continue
            prev = max((k for k in known if k < i), default=known[-1] - n)
            nxt = min((k for k in known if k > i), default=known[0] + n)
            u_ = (i - prev) / (nxt - prev)
            filled[i] = raw_w[prev % n] * (1 - u_) + raw_w[nxt % n] * u_
        # median then mean filter: kill outliers, keep real narrowings
        med = [sorted(filled[(i + k) % n] for k in range(-3, 4))[3] for i in range(n)]
        widths = [min(MAX_W, max(MIN_W, sum(med[(i + k) % n] for k in range(-2, 3)) / 5)) for i in range(n)]
        width_src = f"measured {measured}/{n} points"

# ---- documented values where OSM can't measure (or measures the wrong thing) ----
# - start/finish straight (Bd Albert 1er): widest part of the circuit, ~12 m
# - Fairmont (ex Loews) hairpin: narrowest part, ~8 m at the apex (estimate, weak source)
# - swimming pool section: the nearest sidewalk is past the quay → cap at 11.5 m
def street_at(i):
    s = i * L / n
    return next((sp[0] for sp in spans if sp[1] <= s < sp[2]), "?")

if width_src.startswith("measured"):
    for i in range(n):
        st = street_at(i)
        if st == "Boulevard Albert 1er" and raw_w[i] is None:
            widths[i] = 12.0
        if st == "Route de la Piscine":
            widths[i] = min(widths[i], 11.5)
    # hairpin apex = tightest turn on Avenue des Spélugues
    def turn(i):
        a, b, c = sm[i - 1], sm[i], sm[(i + 1) % n]
        h1 = math.atan2(b[0] - a[0], b[1] - a[1]); h2 = math.atan2(c[0] - b[0], c[1] - b[1])
        d = (h2 - h1 + math.pi) % (2 * math.pi) - math.pi
        return abs(d)
    sp_idx = [i for i in range(n) if street_at(i) == "Avenue des Spélugues"]
    apex = max(sp_idx, key=turn)
    for i in range(n):
        dist = min(abs(i - apex), n - abs(i - apex)) * L / n  # metres along the lap
        k = math.exp(-(dist / 20.0) ** 2)
        widths[i] = widths[i] * (1 - k) + 8.0 * k
    # gentle transitions
    widths = [sum(widths[(i + k) % n] for k in range(-2, 3)) / 5 for i in range(n)]
    print(f"hairpin apex at {apex * L / n:.0f} m")

# per street summary
print(f"width source: {width_src}")
by_street = {}
for i in range(n):
    s = i * L / n
    name = next((sp[0] for sp in spans if sp[1] <= s < sp[2]), "?")
    by_street.setdefault(name, []).append(widths[i])
raw_by_street = {}
if width_src.startswith("measured"):
    for i in range(n):
        s = i * L / n
        name = next((sp[0] for sp in spans if sp[1] <= s < sp[2]), "?")
        raw_by_street.setdefault(name, []).append(raw_w[i])
for name, ws in by_street.items():
    raws = [w for w in raw_by_street.get(name, []) if w is not None]
    med = sorted(raws)[len(raws) // 2] if raws else float("nan")
    print(f"  {name:28s} {min(ws):5.1f} – {max(ws):5.1f} m  (avg {sum(ws) / len(ws):4.1f})"
          f"   measured {len(raws)}/{len(ws)}, raw median {med:4.1f}")

grades = [(ys[(i + 1) % n] - ys[i]) / (L / n) * 100 for i in range(n)]
print(f"points={n} length={L:.0f} m  elevation {min(ys):.1f}–{max(ys):.1f} m  max grade {max(grades):.1f}% min {min(grades):.1f}%")
print("tunnels (m):", tun_m)
print("landmarks:", {k: (round(v[0]), round(v[1])) for k, v in marks.items()})

with open(sys.argv[3], "w") as f:
    f.write("// Generated by build_monaco.py from OpenStreetMap data (© OpenStreetMap contributors, ODbL).\n")
    f.write("// Centerline of the Circuit de Monaco, race direction, metres. Elevation from landmark heights.\n")
    f.write("import { unpackPoints } from './packedPoints';\n")
    f.write("import type { TrackData } from './track';\n\n")
    f.write("export const TRACK_MONACO: TrackData = {\n")
    f.write("  name: 'Monaco',\n  width: 9,\n  walls: true,\n  scenery: 'monaco',\n")
    f.write(f"  tunnels: {json.dumps(tun_m)},\n")
    f.write("  landmarks: {\n")
    for k, (x, z) in marks.items():
        f.write(f"    {k}: {{ x: {x:.1f}, z: {z:.1f} }},\n")
    f.write("  },\n")
    f.write(points_ts([decimals([p[0] for p in pts_game], 1), decimals([p[1] for p in pts_game], 1),
                       decimals([p[2] for p in pts_game], 2), decimals(widths, 1)]))
    f.write("};\n")

# --- PPM preview (top view, north up, east right) ---
Wpx, Hpx = 900, 900
xs = [p[0] for p in sm]; zs = [p[1] for p in sm]
minx, maxx, minz, maxz = min(xs) - 60, max(xs) + 60, min(zs) - 60, max(zs) + 60
sc = min(Wpx / (maxx - minx), Hpx / (maxz - minz))
img = [[(0, 0, 0)] * Wpx for _ in range(Hpx)]
def px(xe, zn):
    return int((xe - minx) * sc), int(Hpx - 1 - (zn - minz) * sc)
def dot(xe, zn, col, r=1):
    cx, cy = px(xe, zn)
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if 0 <= cx + dx < Wpx and 0 <= cy + dy < Hpx:
                img[cy + dy][cx + dx] = col
for i, p in enumerate(sm):
    h = ys[i]
    shade = int(80 + 175 * (h - min(ys)) / (max(ys) - min(ys)))
    col = (255, 60, 60) if p[2] else (shade, shade, shade)
    a, b = sm[i], sm[(i + 1) % n]
    for t in range(8):
        dot(a[0] + (b[0] - a[0]) * t / 8, a[1] + (b[1] - a[1]) * t / 8, col, 1)
dot(sm[0][0], sm[0][1], (0, 255, 0), 5)
dot(sm[5][0], sm[5][1], (0, 160, 0), 3)
for k, v in lm.items():
    e = local(*v)
    dot(e[0], e[1], {"casino": (255, 200, 0), "pool": (0, 150, 255), "port": (200, 0, 255)}[k], 6)
with open(sys.argv[4], "wb") as f:
    f.write(f"P6 {Wpx} {Hpx} 255\n".encode())
    f.write(bytes(v for row in img for px_ in row for v in px_))
