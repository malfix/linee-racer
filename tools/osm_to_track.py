"""Chain an OSM circuit relation's ways into one closed centerline (metres).

Usage: python3 -I osm_to_track.py rel.json out.json [relation_id]
  relation_id: 148194 = Circuit de Monaco (default), 284565 = Monza
Output: {"points": [[x, z, street, tunnel], ...], "start": [x, z], "length": m}
x = east, z = north (metres, local equirectangular around the track centre).
"""
import json
import math
import sys

d = json.load(open(sys.argv[1]))
REL_ID = int(sys.argv[3]) if len(sys.argv) > 3 else 148194
rel = [e for e in d["elements"] if e["type"] == "relation" and e["id"] == REL_ID][0]
ways = {e["id"]: e for e in d["elements"] if e["type"] == "way"}
nodes = {e["id"]: (e["lat"], e["lon"]) for e in d["elements"] if e["type"] == "node"}

segs = []
start_node = None
for m in rel["members"]:
    if m["type"] == "node" and m["role"] in ("start-finish", "start") and start_node is None:
        start_node = m["ref"]
    if m["type"] != "way" or m["role"] != "":
        continue
    w = ways[m["ref"]]
    name = w.get("tags", {}).get("name", "")
    if "stands" in name.lower() or "pit" in name.lower():
        continue
    segs.append({"nodes": list(w["nodes"]), "name": name, "tunnel": w.get("tags", {}).get("tunnel") == "yes"})

# chain by shared endpoints, following member order but flipping as needed
chain = []  # list of (node, name, tunnel)
first = segs[0]
remaining = segs[1:]
cur = [(n, first["name"], first["tunnel"]) for n in first["nodes"]]
# orient the first segment so its end connects to the next one
nxt = remaining[0]["nodes"]
if cur[-1][0] not in (nxt[0], nxt[-1]):
    cur.reverse()
chain = cur
def dist(n1, n2):
    (a1, o1), (a2, o2) = nodes[n1], nodes[n2]
    return math.hypot((o1 - o2) * 111320 * math.cos(math.radians(a1)), (a1 - a2) * 110540)

while remaining:
    end = chain[-1][0]
    idx = next((i for i, s in enumerate(remaining) if end in (s["nodes"][0], s["nodes"][-1])), None)
    if idx is not None:
        s = remaining.pop(idx)
        ns = s["nodes"] if s["nodes"][0] == end else list(reversed(s["nodes"]))
        chain += [(n, s["name"], s["tunnel"]) for n in ns[1:]]
        continue
    # small mapping gap: connect to the nearest segment endpoint within 30 m
    best = min(
        ((dist(end, s["nodes"][k]), i, k) for i, s in enumerate(remaining) for k in (0, -1)),
        key=lambda t: t[0],
    )
    if best[0] > 30:
        sys.exit(f"gap after node {end}: nearest {best[0]:.0f} m")
    print(f"bridging gap of {best[0]:.1f} m after node {end}")
    s = remaining.pop(best[1])
    ns = s["nodes"] if best[2] == 0 else list(reversed(s["nodes"]))
    chain += [(n, s["name"], s["tunnel"]) for n in ns]

closed = chain[0][0] == chain[-1][0]
if closed:
    chain = chain[:-1]

lat0 = sum(nodes[n][0] for n, _, _ in chain) / len(chain)
lon0 = sum(nodes[n][1] for n, _, _ in chain) / len(chain)
R = 6371000.0
def xy(n):
    la, lo = nodes[n]
    return ((lo - lon0) * math.radians(1) * R * math.cos(math.radians(lat0)), (la - lat0) * math.radians(1) * R)

pts = [[*xy(n), name, tun] for n, name, tun in chain]

# rotate so the list starts at the start/finish node (or nearest)
if start_node is not None:
    sx, sz = xy(start_node)
    i0 = min(range(len(pts)), key=lambda i: (pts[i][0] - sx) ** 2 + (pts[i][1] - sz) ** 2)
    pts = pts[i0:] + pts[:i0]

length = sum(math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) for i in range(len(pts)))
json.dump({"points": pts, "length": length, "closed": closed, "lat0": lat0, "lon0": lon0,
           "latlon": [list(nodes[n]) for n, _, _ in chain]}, open(sys.argv[2], "w"))
print(f"closed={closed} points={len(pts)} length={length:.0f} m")
names = []
for p in pts:
    if not names or names[-1] != (p[2], p[3]):
        names.append((p[2], p[3]))
for n in names:
    print("  ", n)
