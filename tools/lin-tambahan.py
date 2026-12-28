"""Tambahkan Lin Bandara (A), Lin Merak (L), dan Lin Walahar (W) dari PDF KAI Commuter ke src/data/jadwal.json.

Pemakaian: python3 -I tools/lin-tambahan.py <bandara.pdf> <merak.pdf> <walahar.pdf> src/data/jadwal.json
Tata letak ketiga PDF ini berbeda dari jadwal KRL (tools/extract.py). Jalankan setelah tools/convert.py;
baris lama ketiga lin diganti seluruhnya.
"""
import json
import re
import sys

import pdfplumber

LINES = {
    # fare: tarif tetap sekali jalan (0 = tarif khusus yang tidak dihitung aplikasi).
    # only: hanya dipakai di Cari Jadwal bila asal atau tujuan hanya dilayani lin ini.
    "A": {"name": "Lin Bandara", "short": "Bandara", "icon": "A", "color": "#262262",
          "route": "Manggarai/Bogor – Bandara Soekarno-Hatta", "fare": 0, "only": True},
    "L": {"name": "Lin Merak", "short": "Merak", "icon": "LM", "color": "#00A651",
          "route": "Rangkasbitung – Merak", "fare": 3000},
    # fares: tarif KA yang berbeda dari tarif linnya (diisi dari PDF: KA bernama Jatiluhur).
    "W": {"name": "Lin Walahar", "short": "Walahar", "icon": "LW", "color": "#7A3E9D",
          "route": "Cikarang – Cikampek/Purwakarta", "fare": 4000, "fares": {}},
}
STATIONS = {
    "BST": "Bandara Soekarno-Hatta", "JBU": "Jambu Baru", "CT": "Catang", "CKL": "Cikeusal",
    "WLT": "Walantaka", "SG": "Serang", "KRA": "Karangantu", "TOJB": "Tonjong Baru",
    "CLG": "Cilegon", "KEN": "Krenceng", "MER": "Merak",
    "LMB": "Lemah Abang", "KDH": "Kedunggedeh", "KW": "Karawang", "KLI": "Klari",
    "KOS": "Kosambi", "DWN": "Dawuan", "CKP": "Cikampek", "CBR": "Cibungur", "PWK": "Purwakarta",
}
# Panjang rel antarstasiun (km) menurut OpenStreetMap.
KM = [
    ["BPR", "BST", 11.77],
    ["RK", "JBU", 6.65],
    ["JBU", "CT", 4.3],
    ["CT", "CKL", 6.65],
    ["CKL", "WLT", 7.59],
    ["WLT", "SG", 8.52],
    ["SG", "KRA", 8.17],
    ["KRA", "TOJB", 4.9],
    ["TOJB", "CLG", 7.71],
    ["CLG", "KEN", 3.61],
    ["KEN", "MER", 10.2],
    ["CKR", "LMB", 4.17],
    ["LMB", "KDH", 8.97],
    ["KDH", "KW", 5.93],
    ["KW", "KLI", 7.08],
    ["KLI", "KOS", 3.88],
    ["KOS", "DWN", 6.95],
    ["DWN", "CKP", 3.19],
    ["CKP", "CBR", 7.6],
    ["CBR", "PWK", 11.4],
]
# Stasiun yang dilalui KA Bandara; yang tidak ada di tabel PDF dilewati tanpa berhenti (Ls).
AIR = ("BOO CLT BJD CTA DP DPB POC UI UP LNA TNT PSM PSMB DRN CW TEB MRI SUD SUDB THB DU GRG PSG TKO "
       "BOI RW KDS PI BPR BST").split()
AIR_STOPS = ["BOO", "DPB", "MRI", "SUDB", "DU", "RW", "BPR", "BST"]  # kolom PDF, BNI City = SUDB
MRK = "RK JBU CT CKL WLT SG KRA TOJB CLG KEN MER".split()
WLH = "CKR LMB KDH KW KLI KOS DWN CKP CBR PWK".split()
JATILUHUR = 3000
PATTERNS = {
    "A1": {"line": "A", "dir": "Bandara Soekarno-Hatta", "st": AIR},
    "A2": {"line": "A", "dir": "Manggarai/Bogor", "st": AIR[::-1]},
    "L1": {"line": "L", "dir": "Merak", "st": MRK},
    "L2": {"line": "L", "dir": "Rangkasbitung", "st": MRK[::-1]},
    "W1": {"line": "W", "dir": "Cikampek/Purwakarta", "st": WLH},
    "W2": {"line": "W", "dir": "Cikarang", "st": WLH[::-1]},
}
TIME = re.compile(r"^\d\d:\d\d$")


def lines_of(words):
    """Kelompokkan kata menjadi baris menurut tengah tingginya."""
    out = []
    for w in sorted(words, key=lambda w: w["top"] + w["bottom"]):
        c = (w["top"] + w["bottom"]) / 2
        if out and c - out[-1][0] < 7:  # keterangan dua baris ikut barisnya; jarak antarbaris 18
            out[-1][1].append(w)
        else:
            out.append((c, [w]))
    return [sorted(ws, key=lambda w: w["x0"]) for _, ws in out]


def check(no, toks):
    m = [int(t[:2]) * 60 + int(t[3:]) for t in toks]
    assert all(a < b for a, b in zip(m, m[1:])), (no, toks)


def bandara(path):
    rows, weekday = [], []
    with pdfplumber.open(path) as pdf:
        assert len(pdf.pages) == 2
        for page, pat in zip(pdf.pages, ("A1", "A2")):
            words = page.extract_words()
            stops = AIR_STOPS if pat == "A1" else AIR_STOPS[::-1]
            for ws in lines_of(words):
                txt = [w["text"] for w in ws]
                toks = [t for t in txt if TIME.match(t)]
                if not toks:
                    continue
                assert re.match(r"^\d+$", txt[0]) and len(toks) in (6, 8), txt
                no = f"{txt[1]}/{txt[2]}"
                rel = txt[3]
                used = stops if len(toks) == 8 else [c for c in stops if c not in ("BOO", "DPB")]
                assert ("BOO" in rel) == (len(toks) == 8), txt
                check(no, toks)
                if txt[1].endswith("F"):
                    weekday.append(no)
                st = PATTERNS[pat]["st"]
                at = dict(zip(used, toks))
                span = st[st.index(used[0]): st.index(used[-1]) + 1]
                rows.append(" ".join([no, pat, used[0]] + [at[c].replace(":", "") if c in at else "Ls" for c in span]))
            note = sum(w["text"] == "Batal" for w in words)
            assert note == sum(r.split()[1] == pat and r.split()[0] in weekday for r in rows), (pat, note)
    return rows, weekday


def merak(path):
    rows = []
    with pdfplumber.open(path) as pdf:
        (page,) = pdf.pages
        for ws in lines_of(page.extract_words()):
            txt = [w["text"] for w in ws]
            toks = [t for t in txt if TIME.match(t)]
            if not toks:
                continue
            assert len(toks) == 11 and re.match(r"^3\d\d$", txt[1]), txt
            pat = "L1" if "Rangkasbitung-Merak" in txt else "L2"
            assert pat == "L1" or "Merak-Rangkasbitung" in txt, txt
            check(txt[1], toks)
            rows.append(" ".join([txt[1], pat, PATTERNS[pat]["st"][0]] + [t.replace(":", "") for t in toks]))
    return rows


def walahar(path):
    """Satu halaman, dua tabel. KA Jatiluhur hanya sampai Cikampek: dua sel stasiunnya kosong."""
    rows, jatiluhur = [], []
    with pdfplumber.open(path) as pdf:
        (page,) = pdf.pages
        for ws in lines_of(page.extract_words()):
            txt = [w["text"] for w in ws]
            if not any(TIME.match(t) for t in txt):
                continue
            no, name, rel = txt[1], txt[4], txt[5]
            toks = txt[6:]
            assert re.match(r"^3[78]\d$", no) and all(TIME.match(t) or t == "Ls" for t in toks), txt
            assert name in ("Walahar", "Jatiluhur") and (name == "Jatiluhur") == ("Cikampek" in rel), txt
            pat = "W1" if rel.startswith("Cikarang-") else "W2"
            st = PATTERNS[pat]["st"]
            a, b = (next(c for c, n in {**STATIONS, "CKR": "Cikarang"}.items() if n == x) for x in rel.split("-"))
            assert len(toks) == st.index(b) - st.index(a) + 1, txt
            check(no, [t for t in toks if t != "Ls"])
            rows.append(" ".join([no, pat, a] + [t.replace(":", "") for t in toks]))
            if name == "Jatiluhur":
                jatiluhur.append(no)
    return rows, jatiluhur


def main(fa, fm, fw, dst):
    d = json.load(open(dst))
    a, wd = bandara(fa)
    m = merak(fm)
    w, jat = walahar(fw)
    LINES["W"]["fares"] = {n: JATILUHUR for n in jat}
    old = {r.split()[0] for r in d["rows"] if r.split()[1][0] in LINES}
    d["lines"] = {**{k: v for k, v in d["lines"].items() if k not in LINES}, **LINES}
    d["stations"].update(STATIONS)
    d["patterns"] = {**{k: v for k, v in d["patterns"].items() if v["line"] not in LINES}, **PATTERNS}
    have = {frozenset(e[:2]) for e in KM}
    d["distance"] = [e for e in d["distance"] if frozenset(e[:2]) not in have] + KM
    d["weekdayOnly"] = sorted([n for n in d["weekdayOnly"] if n not in old] + wd)
    d["rows"] = [r for r in d["rows"] if r.split()[0] not in old] + a + m + w
    d["notes"] = {**{k: v for k, v in d["notes"].items() if k not in old}, **{n: "Commuter Line Jatiluhur" for n in jat}}
    nos = [r.split()[0] for r in d["rows"]]
    assert len(nos) == len(set(nos)), "nomor KA ganda"
    pairs = {frozenset(e[:2]) for e in d["distance"]}
    for k, p in PATTERNS.items():
        for x, y in zip(p["st"], p["st"][1:]):
            assert frozenset((x, y)) in pairs, ("jarak belum ada", k, x, y)
    json.dump(d, open(dst, "w"), ensure_ascii=False, indent=2)
    print("Bandara", len(a), "KA, hanya hari kerja", len(wd), "| Merak", len(m), "KA | Walahar", len(w), "KA | semua", len(nos))


if __name__ == "__main__":
    main(*sys.argv[1:5])
