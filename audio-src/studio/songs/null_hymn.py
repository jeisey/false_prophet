"""NULL HYMN: level 1 (BREAKDOWN). Metalcore, 128 BPM, E minor leaning Phrygian, 32 bars.

    1-8    main riff: 3+3+3+3+4 syncopation, harmonised lead, shouted calls
    9-16   verse: gallop under a tapped arpeggio, screamed lines
    17-24  chorus: open chords and double kick under a sung hook
    25-32  half-time breakdown, then a two-bar climb back into the riff

Original composition and lyrics. Every part has to hold up on its own, because a run can
start with any one member, so nobody rests for long.
"""

ID, TITLE, BPM, BARS = "nullHymn", "NULL HYMN", 128, 32
SCALE = [0, 1, 3, 5, 7, 8, 10]  # E Phrygian, for the lead harmony
ROOT = 4

# --- rhythm guitar -----------------------------------------------------------
G = "E2m1 E2m1 r1 E2m1 E2m1 r1 "
A = [
    G + "E2m1 E2m1 r1 E2m1 E2m1 r1 F2p4",
    G + "G2p2 F2p2 E2m1 E2m1 Bb2p4",
    G + "E2m1 E2m1 r1 E2m1 E2m1 r1 F2p4",
    G + "Bb2p2 A2p2 G2p2 F2p4",
]
A2 = A[:3] + [G + "G2p3 F2p3 B2p4"]


def gallop(n, tail):
    return f"{n}m2 {n}m1 {n}m1 {n}m2 {n}m1 {n}m1 " + tail


B = [
    gallop("E2", "E2m2 E2m1 E2m1 E2p4"),
    gallop("E2", "G2p4 F#2p4"),
    gallop("C3", "C3m2 C3m1 C3m1 C3p4"),
    gallop("D3", "D3p4 B2p4"),
    gallop("E2", "E2m2 E2m1 E2m1 E2p4"),
    gallop("E2", "G2p4 F#2p4"),
    gallop("F2", "F2p4 G2p4"),
    "A2p4 A2m1 A2m1 A2p2 B2p4 B2m1 B2m1 B2p2",
]


def anthem(n):
    return f"{n}p6 {n}p2 {n}m1 {n}m1 {n}p4 {n}p2"


C = [anthem(n) for n in ("E2", "C3", "G2", "D3", "E2", "C3", "A2")] + ["B2p6 B2p2 B2m1 B2m1 B2m1 B2m1 B2p4"]
D1 = "E2M2 r1 E2M2 r1 E2M2 r2 E2M1 E2M1 r2 F2p2"
D = [
    D1,
    "E2M2 r1 E2M2 r1 E2M2 r2 Bb2p4 F2p2",
    D1,
    "E2M1 E2M1 E2M1 r1 E2M1 E2M1 E2M1 r1 F2p4 Bb2p4",
    D1,
    "E2M2 r1 E2M2 r1 E2M2 r2 Bb2p4 A2p2",
    "E2m1 E2m1 E2m1 E2m1 E2m1 E2m1 E2m1 E2m1 F2m1 F2m1 F2m1 F2m1 G2m1 G2m1 G2m1 G2m1",
    "E2p2 F2p2 G2p2 Bb2p2 B2p2 D3p2 Eb3p4",
]
RHYTHM = A + A2 + B + C + D

# --- lead guitar -------------------------------------------------------------
LEAD_A = [
    "B4v6 C5n2 B4n2 G4n2 E4v4",
    "F4v6 G4n2 F4n2 E4n2 Bb4s4",
    "B4v6 D5n2 C5n2 B4n2 G4v4",
    "A4n3 G4n3 F4n2 E4v8",
    "B4v6 C5n2 B4n2 G4n2 B4v4",
    "C5v6 D5n2 C5n2 B4n2 Bb4s4",
    "E5v6 D5n2 C5n2 B4n2 G4v4",
    "A4n3 B4n3 C5n2 D5b8:2",
]


def tap(a, b, c, d):
    return " ".join(f"{n}n1" for n in (a, b, c, b, d, b, c, b))


T = {
    "Em": tap("E4", "B4", "G4", "E5"),
    "C": tap("E4", "C5", "G4", "E5"),
    "D": tap("F#4", "D5", "A4", "F#5"),
    "F": tap("F4", "C5", "A4", "F5"),
    "Bm": tap("F#4", "B4", "D4", "F#5"),
    "G": tap("G4", "D5", "B4", "G5"),
}
LEAD_B = [
    f"{T['Em']} {T['Em']}",
    f"{T['Em']} {T['G']}",
    f"{T['C']} {T['C']}",
    "F#5v8 E5n4 D5n4",
    f"{T['Em']} {T['Em']}",
    f"{T['Em']} {T['G']}",
    f"{T['F']} {T['F']}",
    "C5v4 E5n4 D#5b8:1",
]
LEAD_C = [
    "B5v12 A5n4",
    "G5v12 E5n4",
    "D5n4 G5v12",
    "A5v10 F#5n2 E5n4",
    "G5n4 B5v12",
    "C6v8 B5n4 G5n4",
    "A5v8 C6n4 B5n4",
    "B5v8 A5n4 F#5n4",
]
LEAD_D = [
    "E5x6 E5x2 Bb4v8",
    "F5x6 F5x2 E6h8:3",
    "E5x6 E5x2 Bb4v8",
    "E4n1 F4n1 G4n1 Bb4n1 B4n1 D5n1 E5n1 F5n1 G5v8",
    "E5x6 E5x2 Bb4v8",
    "F5x6 F5x2 B6h8:-7",
    "E4n1 E4n1 E4n1 E4n1 G4n1 G4n1 G4n1 G4n1 Bb4n1 Bb4n1 Bb4n1 Bb4n1 B4n1 B4n1 B4n1 B4n1",
    "D5n1 D5n1 D5n1 D5n1 E5n1 E5n1 E5n1 E5n1 F5n1 F5n1 F5n1 F5n1 D#5v4",
]
LEAD = LEAD_A + LEAD_B + LEAD_C + LEAD_D
# bars that get a second guitar a diatonic third below
HARMONY_BARS = [*range(0, 8), 11, 15, *range(16, 24)]

# --- bass (written at sounding pitch) ----------------------------------------
BA = "E1o2 r1 E1o2 r1 "
BASS = [
    BA + "E1o2 r1 E1o2 r1 F1o4",
    BA + "G1o2 F1o2 E1m1 E1m1 Bb1o4",
    BA + "E1o2 r1 E1m1 G1m1 r1 F1o4",
    BA + "Bb1o2 A1o2 G1o2 F1o2 E1o2",
    BA + "E1o2 r1 E1o2 r1 F1o4",
    BA + "G1o2 F1o2 E1m1 E1m1 Bb1o4",
    BA + "E1o2 r1 E1m1 G1m1 r1 F1o4",
    BA + "G1o3 F1o3 B1o2 D2o2",
    "E1o2 E1m1 E1m1 E1o2 E2m1 E1m1 E1o2 E1m1 E1m1 E1o2 D2m1 E2m1",
    "E1o2 E1m1 E1m1 E1o2 E2m1 E1m1 G1o4 F#1o2 F#1m1 A1m1",
    "C2o2 C2m1 C2m1 C2o2 G2m1 C2m1 C2o2 C2m1 C2m1 C2o2 B1m1 C2m1",
    "D2o2 D2m1 D2m1 D2o2 A2m1 D2m1 D2o4 B1o2 C2m1 D2m1",
    "E1o2 E1m1 E1m1 E1o2 E2m1 E1m1 E1o2 E1m1 E1m1 E1o2 D2m1 E2m1",
    "E1o2 E1m1 E1m1 E1o2 E2m1 E1m1 G1o4 F#1o2 F#1m1 A1m1",
    "F1o2 F1m1 F1m1 F1o2 C2m1 F1m1 F1o4 G1o4",
    "A1o4 A1m1 A1m1 C2o2 B1o4 B1m1 B1m1 D#2o2",
    "E1o6 E1o2 G1o2 A1o2 B1o4",
    "C2o6 C2o2 B1o2 G1o2 A1o2 B1o2",
    "G1o6 G1o2 B1o2 D2o2 G2s4",
    "D2o6 D2o2 A1o2 F#1o2 D2o4",
    "E1o6 E1o2 B1o2 E2o2 G1o4",
    "C2o6 C2o2 E2o2 D2o2 C2o4",
    "A1o6 A1o2 C2o2 E2o2 A1o4",
    "B1o6 B1o2 D#2o2 F#2o2 B1o4",
    BA + "E1o2 r2 E1m1 E1m1 r2 F1o2",
    BA + "E1o2 r2 Bb1o4 A1m1 G1m1",
    BA + "E1o2 r2 E1m1 E1m1 r2 F1o2",
    "E1m1 E1m1 E1m1 r1 E1m1 E1m1 E1m1 r1 F1o4 Bb1o4",
    BA + "E1o2 r2 E1m1 E1m1 r2 F1o2",
    BA + "E1o2 r2 Bb1o4 A1s2",
    "E1m1 E1m1 E2m1 E1m1 E1m1 E1m1 E2m1 E1m1 F1m1 F1m1 F2m1 F1m1 G1m1 G1m1 G2m1 G1m1",
    "E1o2 F1o2 G1o2 Bb1o2 B1o2 D2o2 Eb2o4",
]

# --- drums -------------------------------------------------------------------
# K kick, S snare, hc/hs/ho closed/semi/open hat, cl/cr crash, nl/nr china, rd/rb ride/bell,
# t1 t2 f1 f2 toms from high to low, sp splash
ka = "xx-x--xx-xx--x--"
sa = "----X--g----X---"
DA1 = {"K": ka, "S": sa, "cl": "X---------------", "nr": "----x---x---x---"}
DA2 = {"K": "xx-x--x-x-xx-x--", "S": "----X-------X--g", "nr": "x---x---x---x---"}
DA3 = {"K": ka, "S": sa, "nr": "x---x---x---x---"}
DA4 = {"K": "xx-x--x-x-x-xx--", "S": "----X-------X-gg", "nr": "x---x---x---x---"}
FILL_A = {"K": "xx-x--x-x--x--x-", "S": "----X---x-------", "t1": "--------" + "-xx-----", "t2": "----------" + "--xx--", "f2": "-" * 14 + "xX", "cl": "X---------------"}
ride = "x-o-x-o-x-o-x-o-"
DB1 = {"K": "x-xx--xxx-xx--xx", "S": "----X--g-g--X---", "hs": ride}
DB2 = {"K": "x-xx--xxx---x-xx", "S": "----X--g-g--X--g", "hs": ride}
DB1c = {**DB1, "cr": "X---------------"}
SK1 = {"K": "x-xxx-xxx-xxx-xx", "S": "--X---X---X---X-", "rb": "x---x---x---x---"}
SK1c = {**SK1, "cl": "X---------------"}
FILL_B = {"K": "x---x-x-x---x-x-", "S": "----X---" + "o-xxX-XX", "cr": "X-------x-------", "f1": "------------" + "-x--"}
KC = "xxx-xxx-xxx-xxx-"
KD = "x" * 16
DC1 = {"K": KC, "S": "----X-------X---", "cl": "X-------x-------", "cr": "----x-------x---"}
DC2 = {"K": KC, "S": "----X-------X-g-", "cl": "x-------x-------", "cr": "----x-------x---"}
DC3 = {"K": KD, "S": "----X-------X---", "cl": "X-------x-------", "cr": "----x-------x---"}
FILL_C = {"K": KD, "S": "----X-------" + "XxXX", "t1": "--------xx------", "t2": "----------xx----", "cl": "X---x-----------"}
KB = "x--x--x---xx--x-"
DD1 = {"K": KB, "S": "--------X-------", "nl": "X---X---X---X---"}
DD2 = {"K": "x--x--x---x---x-", "S": "--------X-----gg", "nl": "X---X---X---X---"}
DD4 = {"K": "xxx-xxx-x-x-x-x-", "S": "--------X-------", "nl": "X---X---X---X---", "f2": "-----------x-xxx"}
ROLL = {"K": "x---x---x-x-x-x-", "S": "g-g-g-g-o-ooxxxx", "cl": "X---------------", "hp": "x---x---x---x---"}
CLIMB = {"K": "x-x-x-x-x-x-xxxx", "S": "X-X-X-X-X-X-----", "cr": "X-X-X-X-X-X-X---", "f1": "-------------x--", "f2": "--------------xX"}
DRUMS = (
    [DA1, DA2, DA3, DA4, DA1, DA2, DA3, FILL_A]
    + [DB1c, DB2, DB1, DB2, SK1c, SK1, SK1, FILL_B]
    + [DC1, DC2, DC2, DC2, DC3, DC3, DC3, FILL_C]
    + [DD1, DD2, DD1, DD4, DD1, DD2, ROLL, CLIMB]
)

# --- vocals ------------------------------------------------------------------
# (style, start step, words). A word is ARPAbet:pitch:length; "~" holds the previous word on
# a new pitch, "r" rests. Styles: sing, scream (mid), growl (low), shout (gang).
VOCALS = [
    ("scream", 0 * 16, "HH-IH1-R:E4:4 DH-AH0:E4:2 S-AY1-L-AH0-N-S:E4:6 S-K-R-IY1-M:G4:12"),
    ("scream", 2 * 16, "T-EH1-R:E4:4 DH-AH0:E4:2 HH-EH1-V-AH0-N-Z:E4:6 D-AW1-N:G4:12"),
    ("scream", 4 * 16, "HH-IH1-R:E4:4 DH-AH0:E4:2 HH-AA1-L-OW0:E4:6 B-EH1-L:G4:12"),
    ("scream", 6 * 16, "D-R-AW1-N:E4:4 DH-EH1-M:E4:2 AO1-L:E4:4 IH1-N:E4:2 DH-AH0:E4:2 S-AW1-N-D:B4:14"),
    ("scream", 8 * 16, "B-R-OW1-K-AH0-N:G4:4 B-EH1-L-Z:G4:4 AE1-N-D:E4:4 HH-AA1-L-OW0:G4:4 K-R-AW1-N-Z:A4:12"),
    ("growl", 10 * 16, "EH1-V-ER0-IY0:E3:4 AY1-D-AH0-L-Z:E3:6 K-AH1-M-IH0-NG:E3:6 D-AW1-N:E3:12"),
    ("scream", 12 * 16, "T-IY1-TH:G4:4 AH1-V:G4:2 AY1-ER0-N:G4:6 T-AH1-NG:A4:4 AH1-V:A4:2 F-L-EY1-M:B4:10"),
    ("growl", 14 * 16, "N-AH1-N:E3:4 W-IH1-L:E3:4 EH1-V-ER0:E3:4 N-OW1:E3:4 Y-UH1-R:E3:4 N-EY1-M:E3:11"),
    ("sing", 16 * 16, "S-IH1-NG:G4:4 AH0-N-T-IH1-L:G4:2 ~:A4:4 DH-AH0:B4:2 S-AY1-L-AH0-N-S:D5:4 ~:C5:4 B-R-EY1-K-S:G4:10"),
    ("sing", 18 * 16, "W-IY1:G4:4 W-ER1:A4:2 N-EH1-V-ER0:B4:4 ~:A4:2 Y-UH1-R-Z:B4:4 T-UW1:D5:2 T-EY1-K:D5:12"),
    ("sing", 20 * 16, "EH1-V-R-IY0:G4:4 ~:G4:2 HH-AA1-R-T-S:A4:4 AH0:B4:2 HH-AE1-M-ER0:D5:4 ~:D5:4 N-AW1:E5:10"),
    ("sing", 22 * 16, "W-IY1:E5:4 W-IH1-L:D5:2 B-ER1-N:C5:4 DH-AH0:B4:2 K-W-AY1-AH0-T:C5:4 ~:A4:2 D-AW1-N:B4:12"),
    ("growl", 24 * 16, "N-OW1:E3:4 M-AO1-R:E3:4 G-AA1-D-Z:E3:12"),
    ("growl", 26 * 16, "N-OW1:E3:4 M-AO1-R:E3:4 G-R-EY1-V-Z:E3:12"),
    ("growl", 28 * 16, "R-IH1-P:E3:4 IH1-T:E3:4 AW1-T:E3:8 B-AY1:E3:4 DH-AH0:E3:2 R-UW1-T-S:E3:8"),
    ("scream", 30 * 16, "R-AY1-Z:B4:30"),
]
LYRICS = [
    "hear the silence scream", "tear the heavens down", "hear the hollow bell", "drown them all in the sound",
    "broken bells and hollow crowns", "every idol's coming down", "teeth of iron tongue of flame", "none will ever know your name",
    "sing until the silence breaks", "we were never yours to take", "every heart's a hammer now", "we will burn the quiet down",
    "no more gods", "no more graves", "rip it out by the roots", "rise",
]
CHORUS = {16: "Em", 17: "C", 18: "G", 19: "D", 20: "Em", 21: "C", 22: "Am", 23: "B"}
