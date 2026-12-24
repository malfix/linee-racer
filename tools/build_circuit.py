"""Build a real circuit (src/track/circuits/<key>.ts) from OpenStreetMap + a DEM.

Usage: python3 -I tools/build_circuit.py <key|all> <cache_dir>
Config: tools/circuits.json (one entry per circuit, see README «Piste reali»).

Steps
 1. centerline: an OSM `type=circuit` relation (osm.relation), or, where there is
    none, the `highway=raceway` ways around a point (osm.around = [lat, lon, m]),
    pit lanes dropped and dead ends pruned until one loop is left
 2. race direction: majority of the ways' `oneway=yes` tags when OSM has them;
    always cross-checked with the direction of the first corner after the start
    (config t1 = "L"/"R"); if they disagree the build stops
 3. start/finish: the relation's start node, else the point of the main straight
    next to the middle of the pit lane, else config `start` [lat, lon]
 4. resampled every 8 m, [1,2,1] smoothing (config smooth, passes, default 4)
 5. elevation: Copernicus GLO-90 via Open-Meteo (one sample every ~25 m), median
    filter (trees, buildings) + moving average: an estimate, not a survey
 6. crossings (Suzuka): the pass named in `over` gets a bridge, 7 m clearance
Downloads are cached in <cache_dir>: rebuilding needs no network.
Data © OpenStreetMap contributors (ODbL); elevation © Copernicus / Open-Meteo.
"""
import json
import math
import os
import sys
import time
import urllib.parse
import urllib.request

from packed_points import decimals, points_ts

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
UA = {"User-Agent": "linee-racer-track-builder/1.0"}
R_EARTH = 6371000.0
STEP = 8.0


def fetch(url, cache, data=None):
    if os.path.exists(cache):
        return json.load(open(cache))
    wait = 5
    for _ in range(8):
        try:
            req = urllib.request.Request(url, data=data, headers=UA)
            body = urllib.request.urlopen(req, timeout=120).read()
            if body.lstrip().startswith(b"{"):
                j = json.loads(body)
                json.dump(j, open(cache, "w"))
                return j
            print(f"  not JSON from {url[:60]}…, retry in {wait}s")
        except Exception as e:  # network hiccup / overload: back off
            print(f"  {e} — retry in {wait}s")
        time.sleep(wait)
        wait = min(wait * 2, 120)
    sys.exit(f"cannot download {url}")


def overpass(q, cache):
    return fetch("https://overpass-api.de/api/interpreter", cache, urllib.parse.urlencode({"data": q}).encode())


# ---------------------------------------------------------------- centerline

def is_pit(tags):
    name = (tags.get("name", "") + " " + tags.get("name:en", "")).lower()
    return (tags.get("service") == "pit_lane" or tags.get("area") == "yes"
            or any(w in name for w in ("pit lane", "pitlane", "pit road", "boxengasse", "pit exit", "pit entry")))


def from_relation(cfg, cache_dir):
    rid = cfg["osm"]["relation"]
    d = fetch(f"https://api.openstreetmap.org/api/0.6/relation/{rid}/full.json", os.path.join(cache_dir, f"rel_{rid}.json"))
    rel = next(e for e in d["elements"] if e["type"] == "relation" and e["id"] == rid)
    ways = {e["id"]: e for e in d["elements"] if e["type"] == "way"}
    nodes = {e["id"]: (e["lat"], e["lon"]) for e in d["elements"] if e["type"] == "node"}
    start = next((m["ref"] for m in rel["members"] if m["type"] == "node" and m["role"] in ("start", "start-finish", "start_finish", "finish")), None)
    pit = [ways[m["ref"]] for m in rel["members"] if m["type"] == "way" and m["role"] in ("pit_lane", "pit", "pitlane") and m["ref"] in ways]
    skip = set(cfg["osm"].get("skip", []))
    segs = []
    for m in rel["members"]:
        if (m["type"] == "way" and m["role"] in ("", "track", "circuit", "forward", "backward", "main_track") and m["ref"] in ways
                and m["ref"] not in skip and not is_pit(ways[m["ref"]].get("tags", {}))):
            w = ways[m["ref"]]
            if m["role"] in ("forward", "backward"):  # route-style roles: the race direction, explicit
                w = dict(w, tags=dict(w.get("tags", {}), oneway="yes" if m["role"] == "forward" else "-1"))
            segs.append(w)
    if start is None and not pit:
        # the relation has neither: look for the pit lane among the raceways around the track
        ns = [nodes[n] for w in segs for n in w["nodes"] if n in nodes]
        lat, lon = sum(a for a, _ in ns) / len(ns), sum(o for _, o in ns) / len(ns)
        d2 = overpass(f'[out:json][timeout:90];way["highway"="raceway"](around:2500,{lat},{lon});(._;>;);out;',
                      os.path.join(cache_dir, f"ways_{cfg['key']}.json"))
        nodes.update({e["id"]: (e["lat"], e["lon"]) for e in d2["elements"] if e["type"] == "node"})
        pit = [e for e in d2["elements"] if e["type"] == "way" and is_pit(e.get("tags", {}))]
    return segs, nodes, start, pit


def from_ways(cfg, cache_dir):
    lat, lon, r = cfg["osm"]["around"]
    d = overpass(f'[out:json][timeout:90];way["highway"="raceway"](around:{r},{lat},{lon});(._;>;);out;',
                 os.path.join(cache_dir, f"ways_{cfg['key']}.json"))
    nodes = {e["id"]: (e["lat"], e["lon"]) for e in d["elements"] if e["type"] == "node"}
    ways = [e for e in d["elements"] if e["type"] == "way"]
    skip = set(cfg["osm"].get("skip", []))
    pit = [w for w in ways if is_pit(w.get("tags", {}))]
    # pitAsTrack: OSM lacks the main straight, the pit lane beside it stands in for it (approximation)
    segs = [w for w in ways if w["id"] not in skip and (cfg["osm"].get("pitAsTrack") or not is_pit(w.get("tags", {})))]
    return segs, nodes, None, pit


def split_at_junctions(segs):
    """Ways may share nodes in their middle: split them so chaining works end to end."""
    count = {}
    for w in segs:
        for n in w["nodes"]:
            count[n] = count.get(n, 0) + 1
    out = []
    for w in segs:
        cur = [w["nodes"][0]]
        for n in w["nodes"][1:]:
            cur.append(n)
            if count[n] > 1 and n != w["nodes"][-1]:
                out.append({"id": w["id"], "nodes": cur, "tags": w.get("tags", {})})
                cur = [n]
        out.append({"id": w["id"], "nodes": cur, "tags": w.get("tags", {})})
    return out


def road_path(a, b, nodes, cache_dir):
    """shortest path a → b on the OSM road network around the gap (Dijkstra), or None"""
    import heapq
    (la, oa), (lb, ob) = nodes[a], nodes[b]
    d = dist(nodes, a, b)
    q = f'[out:json][timeout:90];way["highway"](around:{d / 2 + 150:.0f},{(la + lb) / 2:.6f},{(oa + ob) / 2:.6f});(._;>;);out;'
    g = overpass(q, os.path.join(cache_dir, f"roads_{a}_{b}.json"))
    rn = {e["id"]: (e["lat"], e["lon"]) for e in g["elements"] if e["type"] == "node"}
    nodes.update(rn)
    adj = {}
    for w in g["elements"]:
        if w["type"] == "way":
            for x, y in zip(w["nodes"], w["nodes"][1:]):
                if x in rn and y in rn:
                    c = dist(nodes, x, y)
                    adj.setdefault(x, []).append((y, c))
                    adj.setdefault(y, []).append((x, c))
    if a not in adj or b not in adj:
        return None
    best, prev, heap = {a: 0.0}, {}, [(0.0, a)]
    while heap:
        c, x = heapq.heappop(heap)
        if x == b:
            path = [b]
            while path[-1] != a:
                path.append(prev[path[-1]])
            return path[::-1], c
        if c > best.get(x, 1e18):
            continue
        for y, w in adj[x]:
            if c + w < best.get(y, 1e18):
                best[y], prev[y] = c + w, x
                heapq.heappush(heap, (c + w, y))
    return None


def repair(segs, nodes, cache_dir, snap=25.0, bridge=160.0, reach=700.0):
    """OSM circuits are often not topologically clean: way ends a few metres from
    the next way (no shared node), or a piece missing. Snap loose ends onto the
    nearest node of another way (≤ snap m); then join what is still open in pairs
    (shortest first): along the real roads when OSM has them (≤ reach m), else
    with a straight piece (≤ bridge m). Every fill is reported."""
    segs = [dict(w, nodes=list(w["nodes"])) for w in segs]

    def degrees():
        deg = {}
        for w in segs:
            for n in w["nodes"]:
                deg[n] = deg.get(n, 0) + 1
        return deg

    deg = degrees()
    for wi, w in enumerate(segs):
        for k in (0, -1):
            e = w["nodes"][k]
            if w["nodes"][0] != w["nodes"][-1] and deg[e] == 1:
                best = min(((dist(nodes, e, n), n) for wj, v in enumerate(segs) if wj != wi for n in v["nodes"] if n in nodes),
                           default=(1e9, None))
                if best[0] <= snap:
                    w["nodes"][k] = best[1]
    # open ends: loose ends, and nodes where oneway ways only arrive (exits) or only leave (entries)
    deg = degrees()
    arrive, leave, owner = {}, {}, {}
    for wi, w in enumerate(segs):
        ow = w.get("tags", {}).get("oneway")
        a, b = w["nodes"][0], w["nodes"][-1]
        owner.setdefault(a, set()).add(wi)
        owner.setdefault(b, set()).add(wi)
        for n, out_ok, in_ok in ((a, ow != "-1", ow != "yes"), (b, ow != "yes", ow != "-1")):
            if out_ok:
                leave[n] = True
            if in_ok:
                arrive[n] = True
    exits = [n for n in owner if (deg[n] == 1 and n not in leave) or (n in arrive and n not in leave) or deg[n] == 1]
    entries = [n for n in owner if (deg[n] == 1 and n not in arrive) or (n in leave and n not in arrive) or deg[n] == 1]
    pairs = sorted((dist(nodes, a, b), a, b) for a in exits for b in entries
                   if a != b and not (owner[a] & owner[b]) and dist(nodes, a, b) <= reach)
    done_a, done_b = set(), set()
    for d, a, b in pairs:
        if a in done_a or b in done_b or a in done_b or b in done_a:
            continue
        r = road_path(a, b, nodes, cache_dir)
        if r and r[1] <= 2.5 * d + 30:
            segs.append({"id": 0, "nodes": r[0], "tags": {"name": "fill", "oneway": "yes"}})
            print(f"  WARNING: OSM gap of {d:.0f} m ({a} → {b}): filled along the roads ({r[1]:.0f} m)")
        elif d <= bridge:
            segs.append({"id": 0, "nodes": [a, b], "tags": {"name": "fill", "oneway": "yes"}})
            print(f"  WARNING: OSM gap of {d:.0f} m ({a} → {b}): bridged with a straight line")
        else:
            continue
        done_a.add(a)
        done_b.add(b)
    return segs


def chain_loop(segs, nodes, expected, cache_dir):
    """Chain pieces into the closed loop; with branches, follow the straightest continuation."""
    segs = repair(segs, nodes, cache_dir)
    pieces = split_at_junctions(segs)
    if os.environ.get("BC_DEBUG"):
        d0 = {}
        for p in pieces:
            for n in (p["nodes"][0], p["nodes"][-1]):
                d0[n] = d0.get(n, 0) + 1
        print("    loose ends after repair:", [(n, nodes[n]) for n, k in d0.items() if k == 1])
    # drop dead ends (leftovers of old layouts) until every piece end meets another piece
    while True:
        deg = {}
        for p in pieces:
            for n in (p["nodes"][0], p["nodes"][-1]):
                deg[n] = deg.get(n, 0) + 1
        keep = [p for p in pieces if p["nodes"][0] == p["nodes"][-1] or (deg[p["nodes"][0]] > 1 and deg[p["nodes"][-1]] > 1)]
        if len(keep) == len(pieces):
            break
        pieces = keep
    if os.environ.get("BC_DEBUG"):
        print(f"    pieces after pruning: {len(pieces)}")
    by_end = {}
    for i, p in enumerate(pieces):
        by_end.setdefault(p["nodes"][0], []).append(i)
        by_end.setdefault(p["nodes"][-1], []).append(i)

    def ll(n):
        return nodes[n]

    def bearing(a, b):
        (la1, lo1), (la2, lo2) = ll(a), ll(b)
        return math.atan2((la2 - la1), (lo2 - lo1) * math.cos(math.radians(la1)))

    def oneway(i):
        return pieces[i]["tags"].get("oneway")

    def can_enter(i, at):
        """oneway pieces only in their direction: entered at their first node (or last for -1)"""
        ow = oneway(i)
        if ow == "yes":
            return pieces[i]["nodes"][0] == at
        if ow == "-1":
            return pieces[i]["nodes"][-1] == at
        return True

    def length(ch):
        return sum(dist(nodes, x, y) for (x, _), (y, _) in zip(ch, ch[1:] + ch[:1]))

    def walk(first, strict):
        """follow pieces from `first` until the chain comes back onto itself: that is the loop"""
        used = [False] * len(pieces)
        used[first] = True
        fn = pieces[first]["nodes"][::-1] if oneway(first) == "-1" else pieces[first]["nodes"]
        chain = [(n, pieces[first]) for n in fn]
        seen = {n: k for k, (n, _) in enumerate(chain[:-1])}
        while True:
            end = chain[-1][0]
            if end in seen:  # closed: drop the lead-in before the loop
                loop = chain[seen[end]:-1]
                return loop if length(loop) > 0.5 * expected else None
            seen[end] = len(chain) - 1
            cands = [i for i in by_end.get(end, []) if not used[i] and (can_enter(i, end) or not strict)]
            if not cands:
                if os.environ.get("BC_DEBUG"):
                    print(f"    walk from piece {pieces[first]['id']} stuck at node {end} {nodes[end]} after {length(chain):.0f} m")
                return None
            h_in = bearing(chain[-2][0], end)

            def turn(i):
                ns = pieces[i]["nodes"] if pieces[i]["nodes"][0] == end else pieces[i]["nodes"][::-1]
                dh = bearing(end, ns[1]) - h_in
                return abs((dh + math.pi) % (2 * math.pi) - math.pi)
            # never a U-turn into the other carriageway when something goes on
            ahead = [i for i in cands if turn(i) < math.radians(120)] or cands
            i = min(ahead, key=turn)
            used[i] = True
            ns = pieces[i]["nodes"] if pieces[i]["nodes"][0] == end else pieces[i]["nodes"][::-1]
            for n in ns[1:-1]:
                seen.setdefault(n, len(chain))
                chain.append((n, pieces[i]))
            chain.append((ns[-1], pieces[i]))

    # start from the longest pieces; keep the loop closest to the official length. Oneway
    # tags/roles first; OSM sometimes has a role backwards, so if that finds nothing within
    # 2 %, try again with them as hints only (no U-turns, straightest way on)
    order = sorted(range(len(pieces)), key=lambda i: -sum(dist(nodes, x, y) for x, y in zip(pieces[i]["nodes"], pieces[i]["nodes"][1:])))
    tried, best = [], None
    for strict in (True, False):
        for first in order[:40]:
            ch = walk(first, strict)
            if os.environ.get("BC_DEBUG"):
                print(f"    walk ({'strict' if strict else 'loose'}) from {pieces[first]['id']}: {None if ch is None else round(length(ch))}")
            if ch and len(ch) > 2:
                err = abs(length(ch) / expected - 1)
                tried.append(round(length(ch)))
                if best is None or err < best[0]:
                    best = (err, ch, strict)
        if best and best[0] < 0.02:
            break
    if best and best[0] < 0.08:
        if not best[2]:
            print("  WARNING: loop found ignoring some oneway roles (wrong in OSM?)")
        return best[1]
    sys.exit(f"no loop close to {expected} m (loops found: {sorted(set(tried))})")


def dist(nodes, a, b):
    (a1, o1), (a2, o2) = nodes[a], nodes[b]
    return math.hypot((o1 - o2) * 111320 * math.cos(math.radians(a1)), (a1 - a2) * 110540)


# ---------------------------------------------------------------- geometry helpers

def cum(ps):
    c = [0.0]
    for i in range(1, len(ps)):
        c.append(c[-1] + math.hypot(ps[i][0] - ps[i - 1][0], ps[i][1] - ps[i - 1][1]))
    return c


def resample(pts, step):
    closed = pts + [pts[0]]
    c = cum(closed)
    L = c[-1]
    n = int(round(L / step))
    out, j = [], 0
    for k in range(n):
        s = k * L / n
        while c[j + 1] < s:
            j += 1
        u = (s - c[j]) / (c[j + 1] - c[j] or 1)
        a, b = closed[j], closed[j + 1]
        out.append([a[k2] + (b[k2] - a[k2]) * u for k2 in range(len(a))])
    return out, L


def first_corner(pts):
    """direction of the first real corner from the start: 'L' or 'R' (x east, z north)"""
    n = len(pts)
    head = lambda i: math.atan2(pts[(i + 1) % n][1] - pts[i][1], pts[(i + 1) % n][0] - pts[i][0])
    W = 10  # 80 m window
    for i in range(0, n // 3):
        dh = (head(i + W) - head(i) + math.pi) % (2 * math.pi) - math.pi
        if abs(dh) > math.radians(35):
            return ("L" if dh > 0 else "R"), i * STEP
    return "?", 0


def segments_cross(p1, p2, p3, p4):
    d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0])
    if abs(d) < 1e-9:
        return None
    t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d
    u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d
    return (t, u) if 0 <= t <= 1 and 0 <= u <= 1 else None


def crossings(pts):
    n = len(pts)
    out = []
    for i in range(n):
        for j in range(i + 3, n):
            if i == 0 and j == n - 1:
                continue
            if segments_cross(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n]):
                out.append((i, j))
    return out


# ---------------------------------------------------------------- build

def build(cfg, cache_dir):
    key = cfg["key"]
    print(f"== {key}")
    segs, nodes, start_node, pit = (from_relation if "relation" in cfg["osm"] else from_ways)(cfg, cache_dir)
    chain = chain_loop(segs, nodes, cfg["length"], cache_dir)
    lat0 = sum(nodes[n][0] for n, _ in chain) / len(chain)
    lon0 = sum(nodes[n][1] for n, _ in chain) / len(chain)

    def xy(lat, lon):  # x east, z north
        return ((lon - lon0) * math.radians(1) * R_EARTH * math.cos(math.radians(lat0)), (lat - lat0) * math.radians(1) * R_EARTH)

    def latlon(x, z):
        return (lat0 + math.degrees(z / R_EARTH), lon0 + math.degrees(x / (R_EARTH * math.cos(math.radians(lat0)))))

    pts = [[*xy(*nodes[n])] for n, _ in chain]

    # race direction: oneway votes along the chain order
    votes = 0
    for (a, wa), (b, _) in zip(chain, chain[1:]):
        if wa.get("tags", {}).get("oneway") == "yes":
            ns = wa["nodes"]
            if a in ns and b in ns:
                votes += 1 if ns.index(b) > ns.index(a) else -1
    # start: start node, else main straight beside the pit lane, else config
    if start_node is not None and start_node in nodes:
        sx, sz = xy(*nodes[start_node])
        how = "nodo di partenza OSM"
    elif cfg.get("start"):
        sx, sz = xy(*cfg["start"])
        how = "config"
    elif pit:
        # the stretch of track alongside the pit lane (each pit node → nearest track point,
        # within 120 m), then the middle of that stretch by arc length
        cs = [0.0]
        for a, b in zip(pts, pts[1:] + pts[:1]):
            cs.append(cs[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        Ltot = cs[-1]
        ss = []
        for w in pit:
            for nid in w["nodes"]:
                if nid in nodes:
                    px, pz = xy(*nodes[nid])
                    j = min(range(len(pts)), key=lambda i: (pts[i][0] - px) ** 2 + (pts[i][1] - pz) ** 2)
                    if (pts[j][0] - px) ** 2 + (pts[j][1] - pz) ** 2 < 40 ** 2:
                        ss.append(cs[j])
        if not ss:
            sys.exit(f"{key}: pit lane too far from the track: set config start")
        ss.sort()
        # contiguous stretches (breaks > 150 m), the longest one is the pit straight
        runs, cur = [], [ss[0]]
        for v in ss[1:]:
            if v - cur[-1] > 150:
                runs.append(cur)
                cur = [v]
            else:
                cur.append(v)
        runs.append(cur)
        if len(runs) > 1 and runs[0][0] + Ltot - runs[-1][-1] <= 150:  # joined across the seam
            runs[0] = [v - Ltot for v in runs.pop()] + runs[0]
        run = max(runs, key=lambda r: r[-1] - r[0])
        span = run[-1] - run[0]
        smid = (run[0] + span / 2) % Ltot
        j = max(i for i in range(len(pts)) if cs[i] <= smid)
        sx, sz = pts[j]
        how = f"metà del rettilineo box ({span:.0f} m)"
    else:
        sys.exit(f"{key}: no start node, no pit lane: set config start")
    i0 = min(range(len(pts)), key=lambda i: (pts[i][0] - sx) ** 2 + (pts[i][1] - sz) ** 2)

    def oriented(reverse):
        p = pts[i0:] + pts[:i0]
        return [p[0]] + p[1:][::-1] if reverse else p

    t1 = {}
    for rev in (False, True):
        rs, _ = resample(oriented(rev), STEP)
        t1[rev] = first_corner(rs)
    want = cfg["t1"]
    by_t1 = [rev for rev in (False, True) if t1[rev][0] == want]
    if votes and len(by_t1) == 1 and (votes < 0) != by_t1[0]:
        sys.exit(f"{key}: oneway tags ({votes:+d}) disagree with T1={want} ({t1})")
    if len(by_t1) != 1 and "cw" in cfg:
        # first corner the same both ways: clockwise or not (shoelace, x east / z north)
        def area(p):
            return sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) / 2
        by_t1 = [rev for rev in (False, True) if (area(oriented(rev)) < 0) == cfg["cw"]]
    if len(by_t1) != 1:
        if not votes:
            sys.exit(f"{key}: cannot tell the race direction (T1 {t1}, no oneway tags)")
        reverse = votes < 0
    else:
        reverse = by_t1[0]
    pts = oriented(reverse)
    print(f"  start: {how}; oneway votes {votes:+d}; first corner {t1[reverse][0]} at {t1[reverse][1]:.0f} m")

    rs, L = resample(pts, STEP)
    n = len(rs)
    if how != "nodo di partenza OSM" and how != "config":
        # estimated start: move it onto the longest straight within ±600 m, at 60 % of it
        # (the line is usually on the pit straight, closer to turn 1 than to the last corner)
        def head(i):
            a, b = rs[i % n], rs[(i + 1) % n]
            return math.atan2(b[1] - a[1], b[0] - a[0])
        W = 5  # 40 m
        straight = [abs((head(i + W) - head(i) + math.pi) % (2 * math.pi) - math.pi) < math.radians(8) for i in range(n)]
        R = int(600 / STEP)
        best, i = (0, 0), -R
        while i < R:
            if straight[i % n]:
                j = i
                while straight[j % n] and j - i < n // 2:
                    j += 1
                if j - i > best[1] - best[0]:
                    best = (i, j)
                i = j
            else:
                i += 1
        if best[1] - best[0] > 10:
            k = (best[0] + int(0.6 * (best[1] - best[0]))) % n
            rs = rs[k:] + rs[:k]
            print(f"  start moved {k * STEP if k < n / 2 else (k - n) * STEP:+.0f} m onto a {(best[1] - best[0]) * STEP:.0f} m straight")
    raw = rs
    # light smoothing (σ ≈ 11 m): OSM node noise out, corners kept
    for _ in range(cfg.get("smooth", 4)):
        rs = [[(rs[i - 1][k] + 2 * rs[i][k] + rs[(i + 1) % n][k]) / 4 for k in range(2)] for i in range(n)]

    # ---- elevation (sampled on the unsmoothed line: the DEM cache does not depend on smoothing) ----
    every = max(1, int(25 / STEP))
    idx = list(range(0, n, every))
    lls = [latlon(*raw[i]) for i in idx]
    elev = []
    for b in range(0, len(lls), 100):
        part = lls[b:b + 100]
        q = urllib.parse.urlencode({"latitude": ",".join(f"{a:.6f}" for a, _ in part), "longitude": ",".join(f"{o:.6f}" for _, o in part)})
        j = fetch(f"https://api.open-meteo.com/v1/elevation?{q}", os.path.join(cache_dir, f"elev_{key}_{b}_{len(part)}_{hash(q) & 0xffffffff:x}.json"))
        elev += j["elevation"]
        time.sleep(0.3)
    m = len(elev)
    med = [sorted(elev[(i + k) % m] for k in range(-3, 4))[3] for i in range(m)]  # median of 7 (~175 m)
    ys = []
    for i in range(n):  # linear interpolation back to every sample
        f = i / every
        a = int(f) % m
        ys.append(med[a] + (med[(a + 1) % m] - med[a]) * (f - int(f)))
    W = int(cfg.get("elevSmooth", 120) / STEP)
    for _ in range(2):
        ys = [sum(ys[(i + k) % n] for k in range(-W, W + 1)) / (2 * W + 1) for i in range(n)]

    # ---- crossings: bridge for the pass named in `over` ----
    xs = crossings(rs)
    if xs:
        if "over" not in cfg:
            sys.exit(f"{key}: the centerline crosses itself at {[(a * STEP, b * STEP) for a, b in xs]} m: set config over")
        for i, j in xs:
            up, down = (i, j) if cfg["over"] == "first" else (j, i)
            need = ys[down] + 7.0 - ys[up]
            if need > 0:
                R = int(220 / STEP)
                for k in range(-R, R + 1):
                    w = 0.5 * (1 + math.cos(math.pi * k / R))  # smooth ramp up and down
                    ys[(up + k) % n] += need * w
            print(f"  crossing at {i * STEP:.0f} m / {j * STEP:.0f} m: bridge on the {cfg['over']} pass")

    base = min(ys)
    ys = [y - base for y in ys]
    game = [(-p[0], p[1], y) for p, y in zip(rs, ys)]  # game coords: x = −east, z = north
    print(f"  length {L:.0f} m (official {cfg['length']} m, {100 * (L / cfg['length'] - 1):+.1f}%), climb {max(ys):.1f} m, {n} points")

    const = "TRACK_" + key.upper().replace("-", "_")
    os.makedirs(os.path.join(ROOT, "src/track/circuits"), exist_ok=True)
    with open(os.path.join(ROOT, f"src/track/circuits/{key}.ts"), "w") as f:
        f.write("// Generated by tools/build_circuit.py from OpenStreetMap data (© OpenStreetMap contributors, ODbL).\n")
        f.write(f"// {cfg['full']}, race direction, metres. Elevation: Copernicus GLO-90 via Open-Meteo (smoothed, estimate).\n")
        f.write(f"// Width {cfg['width']} m: estimate (OSM has no width data).\n")
        f.write("import { unpackPoints } from '../packedPoints';\n")
        f.write("import type { TrackData } from '../track';\n\n")
        f.write(f"export const {const}: TrackData = {{\n")
        f.write(f"  name: {json.dumps(cfg['name'], ensure_ascii=False)},\n  width: {cfg['width']},\n")
        if cfg.get("walls"):
            f.write("  walls: true,\n")
        # cm: 0.1 m rounding makes fake kinks on straights
        f.write(points_ts([decimals([p[k] for p in game], 2) for k in range(3)]))
        f.write("};\n")
    return const


def write_index(cfgs):
    with open(os.path.join(ROOT, "src/track/circuits/index.ts"), "w") as f:
        f.write("// Generated by tools/build_circuit.py from tools/circuits.json: real circuits, calendar order.\n")
        f.write("import type { TrackData } from '../track';\n")
        for c in cfgs:
            f.write(f"import {{ TRACK_{c['key'].upper().replace('-', '_')} }} from './{c['key']}';\n")
        f.write("\nexport interface CircuitEntry {\n  key: string;\n  name: string;\n  place: string;\n  description: string;\n  data: TrackData;\n  /** official length (m) */\n  length: number;\n  /** round in the 2026 calendar */\n  round: number;\n}\n\n")
        f.write("export const CIRCUITS: CircuitEntry[] = [\n")
        for c in cfgs:
            f.write(f"  {{ key: '{c['key']}', name: {json.dumps(c['name'], ensure_ascii=False)}, place: {json.dumps(c['place'], ensure_ascii=False)},\n")
            f.write(f"    description: {json.dumps(c['description'], ensure_ascii=False)},\n")
            f.write(f"    data: TRACK_{c['key'].upper().replace('-', '_')}, length: {c['length']}, round: {c['round']} }},\n")
        f.write("];\n")


if __name__ == "__main__":
    want, cache_dir = sys.argv[1], sys.argv[2]
    os.makedirs(cache_dir, exist_ok=True)
    cfgs = json.load(open(os.path.join(HERE, "circuits.json")))
    for c in cfgs:
        if want == c["key"] or (want == "all" and not c.get("disabled")):
            build(c, cache_dir)
    built = [c for c in cfgs if not c.get("disabled") and os.path.exists(os.path.join(ROOT, f"src/track/circuits/{c['key']}.ts"))]
    write_index(built)
