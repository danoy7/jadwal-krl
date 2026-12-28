"""Ubah hasil ekstraksi PDF (raw.json) menjadi src/data/jadwal.json aplikasi.

Pemakaian: python3 -I convert.py raw.json jadwal.json [jadwal-lama.json]
Lin yang tabelnya tidak ada di PDF diambil dari jadwal-lama.json. Lin Bandara dan Lin Merak
ditambahkan sesudahnya dengan tools/lin-tambahan.py.
"""
import json
import re
import sys

LINES = {
    "B": {"name": "Lin Bogor", "short": "Bogor", "icon": "B", "color": "#E21F26",
          "route": "Jakarta Kota – Bogor/Nambo"},
    "K": {"name": "Lin Cikarang", "short": "Cikarang", "icon": "C", "color": "#27AAE1",
          "route": "Kampung Bandan – Cikarang, lewat Manggarai atau Pasar Senen"},
    "R": {"name": "Lin Rangkasbitung", "short": "Rangkasbitung", "icon": "R", "color": "#8CC63F",
          "route": "Tanah Abang – Rangkasbitung"},
    "T": {"name": "Lin Tangerang", "short": "Tangerang", "icon": "T", "color": "#B5651D",
          "route": "Duri – Tangerang"},
    "P": {"name": "Lin Tanjung Priok", "short": "Tanjung Priok", "icon": "TP", "color": "#E24A96",
          "route": "Jakarta Kota – Tanjung Priok"},
}
TITLE_LINE = {"Bogor": "B", "Bekasi": "K", "Rangkasbitung": "R", "Tangerang": "T", "Tanjung": "P"}

STATIONS = {
    "NMO": "Nambo", "CBN": "Cibinong", "PDRG": "Pondok Rajeg", "BOO": "Bogor", "CLT": "Cilebut",
    "BJD": "Bojong Gede", "CTA": "Citayam", "DP": "Depok", "DPB": "Depok Baru",
    "POC": "Pondok Cina", "UI": "Univ. Indonesia", "UP": "Univ. Pancasila",
    "LNA": "Lenteng Agung", "TNT": "Tanjung Barat", "PSM": "Pasar Minggu",
    "PSMB": "Pasar Minggu Baru", "DRN": "Duren Kalibata", "CW": "Cawang", "TEB": "Tebet",
    "MRI": "Manggarai", "CKI": "Cikini", "GDD": "Gondangdia", "GMR": "Gambir", "JUA": "Juanda",
    "SW": "Sawah Besar", "MGB": "Mangga Besar", "JAY": "Jayakarta", "JAKK": "Jakarta Kota",
    "CKR": "Cikarang", "TLM": "Metland Telaga Murni", "CIT": "Cibitung", "TB": "Tambun",
    "BKST": "Bekasi Timur", "BKS": "Bekasi", "KRI": "Kranji", "CUK": "Cakung",
    "KLDB": "Klender Baru", "BUA": "Buaran", "KLD": "Klender", "JNG": "Jatinegara",
    "POK": "Pondok Jati", "KMT": "Kramat", "GST": "Gang Sentiong", "PSE": "Pasar Senen",
    "KMO": "Kemayoran", "RJW": "Rajawali", "MTR": "Matraman", "SUD": "Sudirman",
    "SUDB": "Sudirman Baru", "THB": "Tanah Abang", "DU": "Duri", "AK": "Angke",
    "KPB": "Kampung Bandan", "RK": "Rangkasbitung", "CTR": "Citeras", "MJ": "Maja",
    "CKY": "Cikoya", "TGS": "Tigaraksa", "TEJ": "Tenjo", "DAR": "Daru", "CJT": "Cilejit",
    "PRP": "Parung Panjang", "JTK": "Jatake", "CC": "Cicayur", "CSK": "Cisauk",
    "SRP": "Serpong", "RU": "Rawa Buntu", "SDM": "Sudimara", "JMU": "Jurang Mangu",
    "PDJ": "Pondok Ranji", "KBY": "Kebayoran", "PLM": "Palmerah", "TNG": "Tangerang",
    "THI": "Tanah Tinggi", "BPR": "Batu Ceper", "PI": "Poris", "KDS": "Kali Deres",
    "RW": "Rawa Buaya", "BOI": "Bojong Indah", "TKO": "Taman Kota", "PSG": "Pesing",
    "GRG": "Grogol", "AC": "Ancol", "JIS": "Jakarta International Stadium",
    "TPK": "Tanjung Priok",
}

# Jarak antarstasiun bertetangga (km). Sumber: tabel jarak Wikipedia per lintas dan data
# lintas Bekasi dari aplikasi sebelumnya. Nilai bertanda ~ adalah perkiraan (tidak tercantum).
KM = [
    # Bogor: Jakarta Kota - Manggarai - Bogor
    ("JAKK", "JAY", 1.4), ("JAY", "MGB", 1.0), ("MGB", "SW", 1.1), ("SW", "JUA", 0.7),
    ("JUA", "GMR", 1.1), ("GMR", "GDD", 1.1), ("GDD", "CKI", 1.7), ("CKI", "MRI", 1.6),
    ("MRI", "TEB", 2.61), ("TEB", "CW", 1.301), ("CW", "DRN", 1.475), ("DRN", "PSMB", 1.509),
    ("PSMB", "PSM", 1.695), ("PSM", "TNT", 3.031), ("TNT", "LNA", 2.46), ("LNA", "UP", 1.029),
    ("UP", "UI", 2.264), ("UI", "POC", 1.109), ("POC", "DPB", 2.57), ("DPB", "DP", 1.741),
    ("DP", "CTA", 5.084), ("CTA", "BJD", 5.197), ("BJD", "CLT", 4.331), ("CLT", "BOO", 7.518),
    # cabang Nambo
    ("CTA", "PDRG", 3.3), ("PDRG", "CBN", 3.44), ("CBN", "NMO", 6.527),
    # Bekasi: lintas timur dari Jatinegara
    ("JNG", "KLD", 3.4), ("KLD", "BUA", 3.1), ("BUA", "KLDB", 1.3), ("KLDB", "CUK", 1.3),
    ("CUK", "KRI", 3.1), ("KRI", "BKS", 2.5), ("BKS", "BKST", 1.9), ("BKST", "TB", 3.5),
    ("TB", "CIT", 4.0), ("CIT", "TLM", 2.4), ("TLM", "CKR", 2.34),
    # lingkar: Jatinegara - Manggarai - Kampung Bandan - Pasar Senen - Jatinegara
    ("JNG", "MTR", 1.3), ("MTR", "MRI", 1.3), ("MRI", "SUD", 3.19), ("SUD", "SUDB", 0.41),
    ("SUDB", "THB", 2.43), ("THB", "DU", 3.63), ("DU", "AK", 1.23), ("AK", "KPB", 3.15),
    ("KPB", "RJW", 1.45), ("RJW", "KMO", 1.9), ("KMO", "PSE", 1.44), ("PSE", "GST", 1.56),
    ("GST", "KMT", 0.98), ("KMT", "POK", 1.82), ("POK", "JNG", 1.24),
    ("KPB", "JAKK", 1.8),
    # Rangkasbitung
    ("THB", "PLM", 3.191), ("PLM", "KBY", 3.737), ("KBY", "PDJ", 6.218), ("PDJ", "JMU", 2.179),
    ("JMU", "SDM", 1.974), ("SDM", "RU", 4.566), ("RU", "SRP", 2.413), ("SRP", "CSK", 1.784),
    ("CSK", "CC", 2.519), ("CC", "JTK", 3.0), ("JTK", "PRP", 2.968), ("PRP", "CJT", 7.025),
    ("CJT", "DAR", 2.675), ("DAR", "TEJ", 3.902), ("TEJ", "TGS", 2.974), ("TGS", "CKY", 2.651),
    ("CKY", "MJ", 1.853), ("MJ", "CTR", 8.6), ("CTR", "RK", 8.6),
    # Tangerang
    ("DU", "GRG", 1.7), ("GRG", "PSG", 2.036), ("PSG", "TKO", 1.514), ("TKO", "BOI", 2.434),
    ("BOI", "RW", 1.152), ("RW", "KDS", 2.504), ("KDS", "PI", 2.548), ("PI", "BPR", 1.8),
    ("BPR", "THI", 2.0), ("THI", "TNG", 1.609),
    # Tanjung Priok (perkiraan, total Jakarta Kota - Tanjung Priok 8,1 km)
    ("KPB", "AC", 2.4), ("AC", "JIS", 1.8), ("JIS", "TPK", 2.1),
]

ABBR = {k.lower(): k for k in STATIONS}
# Versi berkas PDF dan tanggal Gapeka mulai berlaku: sesuaikan setiap memakai PDF baru.
UPDATED = "26 Desember 2026"
EFFECTIVE = "1 Desember 2026"
WEEKDAY = "Sabtu/Minggu/Libur Nasional Batal"
# Kereta luar biasa: hanya beroperasi pada tanggal yang tertulis, mis. "KLB Event BTS 26, 27, 29 Des 2026"
EVENT = re.compile(r"^KLB Event (.+?) ((?:\d{1,2}, ?)*\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$")
MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
START = re.compile(r"Mulai melayani pengguna dari St\. (.+)$")


def tmin(s):
    return int(s[:2]) * 60 + int(s[3:])


def main(src, dst, old=None):
    tables = json.load(open(src))
    trips, notes, weekday, full, through = [], {}, [], set(), {}
    patterns, events = {}, {}
    for t in tables:
        title = t["title"]
        line = next(v for k, v in TITLE_LINE.items() if f"Line {k}" in title)
        dirlabel = title.split(" tujuan ")[1]
        dirlabel = {"Kampung Bandan-Bekasi/Cikarang": "Kampung Bandan/Jakarta Kota",
                    "Nambo/Bogor": "Bogor/Nambo"}.get(dirlabel, dirlabel)
        cols = t["stations"]
        for r in t["rows"]:
            m = re.match(r"^((?:D1/)?\d{4,5}[A-Z]?)(?:\s+-\s+(\d{4}[A-Z]?))?\s+(.+)$", r["ka_rel"])
            assert m, r
            no, nxt, rel = m.group(1), m.group(2), m.group(3)
            path = [c for c in cols if c in r["cells"]]
            toks = [r["cells"][c] for c in path]
            note = r["note"]
            sm = START.match(note)
            if sm:
                code = next(k for k, v in STATIONS.items() if v == sm.group(1))
                k = path.index(code)
                path, toks = path[k:], toks[k:]
            # relasi harus cocok dengan stasiun awal dan akhir
            leg = rel.split(" - ")[0] if nxt else rel
            ends = [ABBR[x.strip().lower()] for x in re.split(r"\s*-\s*", leg)]
            if not (ends[0] == path[0] and ends[-1] == path[-1]):
                print("PERINGATAN relasi tidak cocok:", no, rel, path[0], "->", path[-1])
            assert toks[0] != "Ls" and toks[-1] != "Ls", no
            if nxt:
                through[no] = nxt
            if note == "Full Racket":
                full.update([no] + ([nxt] if nxt else []))
            elif note == WEEKDAY:
                weekday.append(no)
            elif EVENT.match(note):
                name, days, mon, year = EVENT.match(note).groups()
                dates = tuple(f"{year}-{MONTHS.index(mon) + 1:02d}-{int(d):02d}" for d in days.split(","))
                events.setdefault((name, dates), []).append(no)
            elif note:
                assert "KLB" not in note, (no, note)
                notes[no] = note
            trips.append({"no": no, "line": line, "dir": dirlabel, "cols": cols,
                          "path": path, "toks": toks})

    # Catatan Tangerang tercetak di tengah dua baris sehingga terbaca menempel pada baris yang
    # salah. Pasangannya pasti: 2115 lanjut sebagai 5776 dan 2124 adalah lanjutan 5747.
    for k in ("2113", "2115", "2122", "2124"):
        notes.pop(k, None)
    notes["2115"] = "Lanjut sebagai KA 5776 (Duri - Manggarai)"
    notes["2124"] = "Sebelumnya dari KA 5747 (Manggarai - Duri)"
    through["2115"] = "5776"
    through["5747"] = "2124"

    nos = [t["no"] for t in trips]
    assert len(nos) == len(set(nos)), "nomor KA ganda"
    byno = {t["no"]: t for t in trips}
    for a, b in through.items():
        assert byno[a]["path"][-1] == byno[b]["path"][0], (a, b)

    # Pola lintasan: daftar stasiun berurutan per tabel; perjalanan = potongan berurutan dari pola.
    groups = {}
    for t in trips:
        groups.setdefault((t["line"], t["dir"]), []).append(t)
    pid = {}
    for (line, d), ts in groups.items():
        shapes = sorted({tuple(t["path"]) for t in ts}, key=lambda p: (-len(p), p))
        pats = []
        for s in shapes:
            if any(len(p) >= len(s) and any(p[i:i + len(s)] == s for i in range(len(p) - len(s) + 1)) for p in pats):
                continue
            pats.append(s)
        n = sum(1 for k in patterns if k[0] == line)
        for p in pats:
            n += 1
            patterns[f"{line}{n}"] = {"line": line, "dir": d, "st": list(p)}
        for t in ts:
            s = t["path"]
            for k, p in patterns.items():
                st = p["st"]
                if p["line"] != line or p["dir"] != d:
                    continue
                for i in range(len(st) - len(s) + 1):
                    if tuple(st[i:i + len(s)]) == tuple(s):
                        pid[t["no"]] = k
                        break
                if t["no"] in pid:
                    break
            assert t["no"] in pid, t["no"]

    # Pakai lagi kode pola dari berkas lama agar perubahan data mudah dibandingkan.
    prev = json.load(open(old)) if old else None
    if prev:
        shape = lambda p: (p["line"], p["dir"], tuple(p["st"]))
        ids = {shape(p): k for k, p in prev["patterns"].items()}
        if all(shape(p) in ids for p in patterns.values()):
            new = {k: ids[shape(p)] for k, p in patterns.items()}
            pid = {no: new[k] for no, k in pid.items()}
            patterns = {new[k]: p for k, p in patterns.items()}
            patterns = {k: patterns[k] for k in prev["patterns"] if k in patterns}
            for r in prev["rows"]:
                no, k = r.split()[:2]
                t = byno.get(no)
                st = patterns[k]["st"] if t and k in patterns else []
                if t and t["path"][0] in st and patterns[k]["dir"] == t["dir"]:
                    i = st.index(t["path"][0])
                    if st[i:i + len(t["path"])] == t["path"]:
                        pid[no] = k

    rows = [
        " ".join([t["no"], pid[t["no"]], t["path"][0]] + [x.replace(":", "") for x in t["toks"]])
        for t in trips
    ]

    used = {c for t in trips for c in t["path"]}
    if prev:
        have = {t["line"] for t in trips}
        for k, p in prev["patterns"].items():
            if p["line"] in LINES and p["line"] not in have:
                patterns[k] = p
                used.update(p["st"])
        keep = [r for r in prev["rows"] if prev["patterns"][r.split()[1]]["line"] in set(LINES) - have]
        print("dari berkas lama:", len(keep), "KA", sorted(set(LINES) - have))
        rows += keep
        kept = {r.split()[0] for r in keep}
        assert not kept & set(nos), "nomor KA ganda dengan berkas lama"
        full |= kept & set(prev["fullRacket"])
        weekday += sorted(kept & set(prev["weekdayOnly"]))
        notes.update({k: v for k, v in prev["notes"].items() if k in kept})
        through.update({k: v for k, v in prev["through"].items() if k in kept})
    km_codes = {a for a, _, _ in KM} | {b for _, b, _ in KM}
    assert used <= set(STATIONS), used - set(STATIONS)
    assert used <= km_codes, used - km_codes
    # setiap pasangan stasiun berurutan dalam pola harus punya jarak
    pairs = {frozenset((a, b)) for a, b, _ in KM}
    for k, p in patterns.items():
        for a, b in zip(p["st"], p["st"][1:]):
            assert frozenset((a, b)) in pairs, (k, a, b)

    names = {**STATIONS, **(prev["stations"] if prev else {})}  # ejaan yang sudah disunting tetap dipakai
    out = {
        "_info": f"Gapeka 2026 KAI Commuter, berlaku sejak {EFFECTIVE}, versi berkas {UPDATED}",
        "updated": UPDATED,
        "effective": EFFECTIVE,
        "lines": LINES,
        "stations": {c: names[c] for c in STATIONS if c in used},
        "patterns": patterns,
        "distance": [[a, b, d] for a, b, d in KM],
        "fullRacket": sorted(full),
        "through": dict(sorted(through.items())),
        "weekdayOnly": sorted(weekday),
        "notes": dict(sorted(notes.items())),
        "events": [{"name": f"KLB Konser {n}", "dates": list(d), "trains": ks} for (n, d), ks in events.items()],
        "rows": rows,
    }
    json.dump(out, open(dst, "w"), ensure_ascii=False, indent=1)
    print("trips", len(rows), "patterns", len(patterns), "stations", len(out["stations"]))
    for k, p in patterns.items():
        print(k, p["dir"], len(p["st"]), p["st"][0], "->", p["st"][-1])
    print("through", len(through), "full", len(full), "weekday", len(weekday), "notes", notes)


if __name__ == "__main__":
    main(*sys.argv[1:4])
