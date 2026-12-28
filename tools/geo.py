#!/usr/bin/env python3
"""Membuat src/data/geo.json: koordinat stasiun dan jalur rel dari OpenStreetMap (lisensi ODbL).

Pakai: python3 -I tools/geo.py <stasiun.json> <rel.json> src/data/jadwal.json src/data/geo.json
Kedua berkas pertama adalah hasil Overpass (https://overpass-turbo.eu), kotak -6.75,105.95,-5.9,107.55:
  stasiun: [out:json];(node[railway~"^(station|halt)$"]({{bbox}});way[railway=station]({{bbox}}););out center tags;
  rel    : [out:json];way[railway=rail][!service]({{bbox}});out geom tags;
"""
import heapq
import json
import math
import re
import sys

fst, frel, fjad, fout = sys.argv[1:5]
jad = json.load(open(fjad))
N, KM = jad['stations'], jad['distance']
KX = 110.7 * math.cos(math.radians(6.3))


def km(a, b):
    return math.hypot((a[0] - b[0]) * 110.57, (a[1] - b[1]) * KX)


def norm(s):
    return re.sub(r'[^a-z0-9]', '', re.sub(r'\bstasiun\b', '', s.lower()))


by_ref, by_name = {}, {}
for e in json.load(open(fst))['elements']:
    t, c = e.get('tags', {}), e.get('center', e)
    # Hanya stasiun kereta api: LRT dan MRT bernama sama (Cawang, Manggarai, Matraman) dilewati.
    if 'lat' not in c or t.get('station') in ('light_rail', 'subway', 'monorail'):
        continue
    if not str(t.get('operator', '')).startswith(('KAI', 'PT K')):
        continue
    p = (c['lat'], c['lon'])
    by_ref.setdefault(t.get('railway:ref') or t.get('ref'), p)
    by_name.setdefault(norm(t.get('name', '')), p)
st = {c: by_name.get(norm(n)) or by_ref.get(c) for c, n in N.items()}
lost = [c for c, p in st.items() if not p]
if lost:
    sys.exit(f'stasiun tidak ditemukan di OSM: {lost}')

G = {}
for w in json.load(open(frel))['elements']:
    g = [(round(p['lat'], 6), round(p['lon'], 6)) for p in w['geometry']]
    # Lurusan panjang dibagi per 50 m agar selalu ada titik rel di dekat stasiun.
    full = g[:1]
    for a, b in zip(g, g[1:]):
        k = max(1, math.ceil(km(a, b) / 0.05))
        full += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(1, k)] + [b]
    for a, b in zip(full, full[1:]):
        G.setdefault(a, []).append((b, km(a, b)))
        G.setdefault(b, []).append((a, km(a, b)))


def route(a, b, r=0.18):
    """Jalur rel terpendek dari sekitar stasiun a ke sekitar stasiun b."""
    dist, prev = {}, {}
    goal = {n for n in G if km(n, b) < r}
    q = [(3 * km(n, a), n, None) for n in G if km(n, a) < r]
    heapq.heapify(q)
    best = None
    while q:
        d, n, p = heapq.heappop(q)
        if best and d >= best[0]:
            break
        if n in dist:
            continue
        dist[n], prev[n] = d, p
        if n in goal and (not best or d + 3 * km(n, b) < best[0]):
            best = (d + 3 * km(n, b), n)
        for m, l in G[n]:
            if m not in dist:
                heapq.heappush(q, (d + l, m, n))
    if not best:
        return None
    out, n = [], best[1]
    while n:
        out.append(n)
        n = prev[n]
    return out[::-1]


def simplify(p, eps=0.008):
    """Douglas-Peucker, toleransi 8 meter."""
    if len(p) < 3:
        return p
    a, b = p[0], p[-1]
    ax, ay, bx, by = a[1] * KX, a[0] * 110.57, b[1] * KX, b[0] * 110.57
    L = math.hypot(bx - ax, by - ay)
    d = [abs((bx - ax) * (ay - q[0] * 110.57) - (ax - q[1] * KX) * (by - ay)) / L if L else km(a, q) for q in p]
    i = max(range(1, len(p) - 1), key=lambda k: d[k])
    if d[i] <= eps:
        return [a, b]
    return simplify(p[: i + 1], eps)[:-1] + simplify(p[i:], eps)


R = lambda p: [round(p[0], 5), round(p[1], 5)]
tracks = {}
for a, b, d in KM:
    p = route(st[a], st[b])
    if not p:
        sys.exit(f'rel terputus: {a}-{b}')
    L = sum(km(x, y) for x, y in zip(p, p[1:]))
    if abs(L - d) > max(0.5, 0.2 * d):
        print(f'periksa {a}-{b}: OSM {L:.2f} km, tabel jarak {d} km, garis lurus {km(st[a], st[b]):.2f}')
    # Titik ujung = titik stasiun, supaya jalur antarpetak bersambung.
    mid = [q for q in simplify(p)[1:-1] if km(q, st[a]) > 0.05 and km(q, st[b]) > 0.05]
    tracks[f'{a}-{b}'] = [R(st[a])] + [R(q) for q in mid] + [R(st[b])]
json.dump(
    {
        '_info': 'Dibuat oleh tools/geo.py dari OpenStreetMap (c) kontributor OpenStreetMap, ODbL. Koordinat [lintang, bujur].',
        'stations': {c: R(p) for c, p in st.items()},
        'tracks': tracks,
    },
    open(fout, 'w'),
    separators=(',', ':'),
)
print(len(st), 'stasiun,', len(tracks), 'petak,', sum(map(len, tracks.values())), 'titik')
