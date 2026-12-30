"""BURY ME IN NEON: level 2 (DEAD NEON). Outlaw thrash, 144 BPM, E Phrygian dominant, 36 bars.

    1-8    gallop riff, a tremolo-soaked western lead that turns into harmonised high gain
    9-16   thrash verse, harmonic-minor runs
    17-24  chorus: Am G F E under a sung hook
    25-28  stop-time break: clean twang, walking bass, rim clicks
    29-36  half-time breakdown, then a solo over the climb back to bar 1

Original composition and lyrics.
"""

ID, TITLE, BPM, BARS = "buryMeInNeon", "BURY ME IN NEON", 144, 36
SCALE = [0, 1, 4, 5, 7, 8, 10]  # E Phrygian dominant
ROOT = 4


def rep(n, count, art="m1"):
    return " ".join([n + art] * count) + " "


# --- rhythm guitar -----------------------------------------------------------
G = "E2m2 E2m1 E2m1 E2m2 E2m1 E2m1 "
A1 = G + "F2p2 E2m1 E2m1 G#2p2 F2p2"
A2 = G + "A2p2 G#2p2 F2p4"
A = [A1, A2, A1, "C3p3 B2p3 A2p2 G#2p4 F2p4", A1, A2, A1, "F2p4 r1 F2m1 F2m1 F2m1 G#2p4 B2p4"]
B1 = rep("E2", 8) + "F2p2 E2m1 E2m1 G#2p4"
B2 = rep("E2", 8) + "A2p2 G#2p2 F2p4"
B3 = rep("A2", 8) + "C3p2 A2m1 A2m1 B2p4"
B = [B1, B2, B3, rep("F2", 8) + "F2p2 G#2p2 B2p4", B1, B2, B3, "F2p4 F2m1 F2m1 F2m1 F2m1 E2p4 G#2p4"]


def ride(n):
    return f"{n}p4 {n}m2 {n}m1 {n}m1 {n}p4 {n}m2 {n}m1 {n}m1"


C = [ride("A2"), ride("G2"), ride("F2"), "E2p4 E2m2 E2m1 E2m1 E2p4 G#2p4"] * 2
C[7] = "E2p4 E2p4 G#2p4 B2p4"
S1 = "E2p2 r2 E2m1 E2m1 r2 G#2p2 r2 F2p2 r2"
D = [S1, "E2p2 r2 E2m1 E2m1 r2 A2p2 G#2p2 F2p4", S1, rep("E2", 8) + "F2p4 G#2p4"]
K = "E2M1 E2M1 r2 E2M1 r2 E2M1 r2 "
E = [
    K + "E2M2 r2 F2p2",
    K + "G#2p3 F2p3",
    K + "E2M2 r2 F2p2",
    "E2M1 E2M1 E2M1 E2M1 r2 F2p2 r2 G#2p2 B2p4",
    ride("A2"),
    ride("F2"),
    ride("D3"),
    "E2m1 E2m1 E2m1 E2m1 F2m1 F2m1 F2m1 F2m1 G#2p4 B2p4",
]
RHYTHM = A + B + C + D + E

# --- lead guitar -------------------------------------------------------------


def run(names):
    return " ".join(n + "n1" for n in names.split())


LEAD_A = [
    "E4n3 F4n1 G#4n4 B4v8",
    "C5n3 B4n1 A4n2 G#4n2 F4v8",
    "E4n3 F4n1 G#4n4 B4n4 D5n4",
    "C5n3 B4n3 A4n2 G#4v8",
    "E5v6 F5n2 E5n4 D5n4",
    "C5n3 B4n1 A4n2 G#4n2 F4v8",
    "E4n2 G#4n2 B4n2 E5n2 F5v8",
    "E5n2 D5n2 C5n2 B4n2 B4b8:1",
]
fall = run("E5 D5 C5 B4 C5 B4 A4 G#4 A4 G#4 F4 E4 F4 G#4 A4 B4")
LEAD_B = [
    fall,
    run("C5 B4 A4 G#4 A4 B4 C5 D5") + " E5v8",
    run("A4 C5 E5 C5 A4 C5 E5 C5 B4 D5 F5 D5 B4 D5 F5 D5"),
    "E5v8 D5n4 B4n4",
    fall,
    run("C5 B4 A4 G#4 A4 B4 C5 D5") + " F5v8",
    run("A4 C5 E5 A5 E5 C5 A4 C5 B4 D5 F5 A5 F5 D5 B4 D5"),
    "G#5v8 F5n4 E5n4",
]
LEAD_C = [
    "A5v12 G5n4",
    "B5v8 A5n4 G5n4",
    "A5v8 C6n4 A5n4",
    "G#5v8 B5n4 G#5n4",
    "E5n4 A5v12",
    "D5n4 G5v8 B5n4",
    "C6v8 A5n4 F5n4",
    "E5n2 F5n2 G#5n2 B5n2 B5b8:1",
]
LEAD_D = [
    "E4n3 G#4n3 B4n2 C5v8",
    "B4n3 A4n3 G#4n2 F4v8",
    "E4n2 F4n2 G#4n2 A4n2 B4n2 C5n2 D5n4",
    "E5v8 F5n2 E5n2 D5n2 B4n2",
]
LEAD_E = [
    "E5x6 F5x2 E6h8:3",
    run("B4 C5 B4 A4 G#4 A4 B4 C5") + " D5v8",
    "E5x6 F5x2 B6h8:-9",
    run("E4 F4 G#4 A4 B4 C5 D5 E5") + " F5v8",
    run("A5 G#5 A5 C6 B5 A5 G#5 F5 E5 F5 G#5 A5 E5 D5 C5 B4"),
    run("C5 F5 A5 C6 A5 F5 C5 A4 C5 F5 A5 C6 B5 A5 G#5 F5"),
    run("D5 F5 A5 D6 A5 F5 D5 A4") + " F5v8",
    "E5n2 F5n2 G#5n2 A5n2 B5b8:1",
]
LEAD = LEAD_A + LEAD_B + LEAD_C + LEAD_D + LEAD_E
HARMONY_BARS = [4, 5, 6, 7, 9, 11, 13, 15, *range(16, 24), 29, 31, 34, 35]
CLEAN_BARS = [0, 1, 2, 3, 24, 25, 26, 27]  # the western twang

# --- bass (sounding pitch) ---------------------------------------------------
BG = "E1o2 E1m1 E1m1 E1o2 E1m1 E1m1 "
BA1 = BG + "F1o2 E1m1 E1m1 G#1o2 F1o2"
BA2 = BG + "A1o2 G#1o2 F1o2 C2m1 F1m1"
T1 = "E1o2 E1o2 E1o2 E2o2 F1o2 E1m1 E1m1 G#1o4"
T2 = "E1o2 E1o2 E1o2 E2o2 A1o2 G#1o2 F1o4"
T3 = "A1o2 A1o2 A1o2 E2o2 C2o2 A1m1 A1m1 B1o4"
BK = "E1m1 E1m1 r2 E1m1 r2 E1m1 r2 "
BASS = [
    BA1, BA2, BA1, "C2o3 B1o3 A1o2 G#1o4 F1o2 F2m1 F1m1",
    BA1, BA2, BA1, "F1o4 r1 F1m1 F1m1 F1m1 G#1o4 B1o4",
    T1, T2, T3, "F1o2 F1o2 F1o2 C2o2 F1o2 G#1o2 B1o4",
    T1, T2, T3, "F1o4 F1m1 F1m1 F1m1 F1m1 E1o4 G#1o4",
    "A1o4 A1m2 A1m1 A1m1 C2o2 E2o2 A1o2 G#1o2",
    "G1o4 G1m2 G1m1 G1m1 B1o2 D2o2 G1o2 G1o2",
    "F1o4 F1m2 F1m1 F1m1 A1o2 C2o2 F2o2 C2o2",
    "E1o4 E1m2 E1m1 E1m1 E2o4 G#1o4",
    "A1o4 A1m2 A1m1 A1m1 E2o2 C2o2 A1o2 G#1o2",
    "G1o4 G1m2 G1m1 G1m1 D2o2 B1o2 G1o2 G1o2",
    "F1o4 F1m2 F1m1 F1m1 C2o2 A1o2 F1o2 F1o2",
    "E1o4 E1o4 G#1o4 B1o4",
    "E1o2 r2 E2m1 E1m1 G#1o2 A1o2 B1o2 C2o2 B1o2",
    "E1o2 r2 E2m1 E1m1 D2o2 C2o2 B1o2 A1o2 G#1o2",
    "F1o2 r2 F2m1 F1m1 A1o2 C2o2 F2o2 E2o2 C2o2",
    "E1m1 E1m1 E1m1 E1m1 E1m1 E1m1 E1m1 E1m1 F1o4 G#1o4",
    BK + "E1o2 r2 F1o2",
    BK + "G#1o3 F1o3",
    BK + "E1o2 r2 F1o2",
    "E1m1 E1m1 E1m1 E1m1 r2 F1o2 r2 G#1o2 B1o4",
    "A1o4 A1m2 A1m1 A1m1 C2o2 E2o2 A1o2 G#1o2",
    "F1o4 F1m2 F1m1 F1m1 A1o2 C2o2 F2o2 C2o2",
    "D2o4 D2m2 D2m1 D2m1 F2o2 D2o2 A1o2 D2o2",
    "E1m1 E1m1 E1m1 E1m1 F1m1 F1m1 F1m1 F1m1 G#1o4 B1o4",
]

# --- drums -------------------------------------------------------------------
hat = "x-o-x-o-x-o-x-o-"
KG = "x-xxx-xxx-xxx-xx"
DA1 = {"K": KG, "S": "----X-------X---", "hs": hat}
DA1c = {**DA1, "cl": "X---------------"}
DA2 = {"K": KG, "S": "----X--g----X-g-", "hs": hat}
FA4 = {"K": "x--x--x-x---x-x-", "S": "----X---X-x-----", "cr": "X--X--X---------", "t1": "------------xx--", "f2": "--------------xX"}
FA8 = {"K": "x---xxx-x---x---", "S": "--------X---XxXX", "cl": "X-------X-------", "f1": "----x-xx--------"}
KS = "x--xx--xx--xx--x"
DB1 = {"K": KS, "S": "--X---X---X---X-", "rd": "x-x-x-x-x-x-x-x-"}
DB1c = {**DB1, "cr": "X---------------"}
DB3 = {"K": KS, "S": "--X---X---X---X-", "rb": "x---x---x---x---"}
FB4 = {"K": "x--xx--xx---x---", "S": "--X---X---X-XXxx", "rd": "x-x-x-x---------", "t2": "-----------x----", "cl": "------------x---"}
FB8 = {"K": "x---xxxxx---x---", "S": "----X-------xxXX", "cl": "X-------X-------", "t1": "--------xx------", "t2": "----------xx----"}
KD = "x" * 16
DC1 = {"K": KG, "S": "----X-------X---", "cl": "X-------x-------", "cr": "----x-------x---"}
DC2 = {"K": KD, "S": "----X-------X---", "cl": "X-------x-------", "cr": "----x-------x---"}
FC4 = {"K": KG, "S": "----X-------XxXx", "cl": "X-------x-------", "cr": "----x-------x---"}
FC8 = {"K": "x---x---x---x---", "S": "----X-------X-XX", "cl": "X---X---X---X---", "f2": "------xx--xx----"}
DD1 = {"K": "x-------x---x---", "rs": "----x-------x---", "hc": "x-x-x-x-x-x-x-x-", "S": "-------g-g-----g"}
DD2 = {"K": "x-------x---x-x-", "rs": "----x-------x---", "hc": "x-x-x-x-x-x-----", "ho": "--------------x-", "S": "-------g-g------"}
DD1c = {**DD1, "sp": "x---------------"}
FD4 = {"K": "x---x---x---x---", "S": "ooooxxxxX-xxX-XX", "hp": "x---x---x---x---"}
KB = "xx--x--x--x---x-"
DE1 = {"K": KB, "S": "--------X-------", "nl": "X---X---X---X---"}
DE1c = {**DE1, "cl": "X---------------"}
DE2 = {"K": "xx--x--x--x--x--", "S": "--------X-----gg", "nl": "X---X---X---X---"}
DE4 = {"K": "xxxx--x---x-x---", "S": "--------X----xXX", "nr": "X-----X---X-X---", "f2": "----xx-------x--"}
SOLO = {"K": KD, "S": "----X-------X---", "rb": "x---x---x---x---"}
SOLOc = {**SOLO, "cl": "X---------------"}
BUILD = {"K": "x---x---x---x---", "S": "x-x-x-x-xxxxXXXX", "cr": "X-------X---X---", "t1": "-x-x------------", "t2": "-----x-x--------"}
DRUMS = (
    [DA1c, DA2, DA1, FA4, DA1c, DA2, DA1, FA8]
    + [DB1c, DB1, DB1, FB4, DB1c, DB3, DB3, FB8]
    + [DC1, DC1, DC1, FC4, DC2, DC2, DC2, FC8]
    + [DD1c, DD2, DD1, FD4]
    + [DE1c, DE2, DE1, DE4, SOLOc, SOLO, SOLO, BUILD]
)

# --- vocals (see null_hymn.py for the notation) ------------------------------
HEYS = "HH-EY1:G4:6 r:2 HH-EY1:G4:6 r:2 HH-EY1:B4:14"
VOCALS = [
    ("scream", 0 * 16, "R-EY1-Z:G4:4 DH-AH0:E4:2 S-T-EY1-K-S:G4:6 AH0-N-D:E4:2 R-EY1-Z:G4:4 DH-AH0:E4:2 D-EH1-D:B4:10"),
    ("shout", 2 * 16, HEYS),
    ("scream", 4 * 16, "L-AY1-T:G4:4 DH-AH0:E4:2 S-AY1-N:G4:6 AH0-N-D:E4:2 L-UW1-Z:G4:4 Y-UH1-R:E4:2 HH-EH1-D:B4:10"),
    ("shout", 6 * 16, HEYS),
    ("scream", 8 * 16, "K-AA1-R-D-Z:G4:4 AH1-V:G4:2 B-OW1-N:G4:6 AA1-N:E4:2 V-EH1-L-V-AH0-T:A4:8 G-R-IY1-N:B4:10"),
    ("growl", 10 * 16, "EH1-V-ER0-IY0:E3:6 S-EY1-N-T:E3:4 HH-AE1-Z:E3:2 G-AA1-T:E3:4 AH0:E3:4 S-K-IY1-M:E3:11"),
    ("scream", 12 * 16, "EY1-N-JH-AH0-L-Z:G4:6 W-IH1-TH:G4:2 AH0:G4:2 M-AA1-R-K-ER0:A4:8 D-UW1:B4:12"),
    ("growl", 14 * 16, "AE1-N-D:E3:2 DH-AH0:E3:2 R-IY1-P-ER0-Z:E3:8 K-AW1-N-T-IH0-NG:E3:8 T-UW1:E3:11"),
    ("sing", 16 * 16, "B-EH1-R-IY0:A4:4 ~:B4:2 M-IY1:C5:4 IH1-N:B4:2 N-IY1-AA0-N:C5:4 ~:D5:4 L-AY1-T:B4:10"),
    ("sing", 18 * 16, "R-OW1-L:C5:4 DH-AH0:C5:2 B-OW1-N-Z:C5:4 AH0-N-D:B4:2 K-IH1-S:A4:4 T-AH0-N-AY1-T:B4:3 ~:G#4:11"),
    ("sing", 20 * 16, "IH1-F:C5:4 DH-AH0:D5:2 HH-AW1-S:E5:4 IH1-Z:D5:2 G-AA1-N-AH0:C5:4 ~:D5:4 W-IH1-N:B4:10"),
    ("sing", 22 * 16, "T-EH1-L:C5:4 DH-AH0:C5:2 D-EH1-V-AH0-L:D5:4 ~:C5:2 D-IY1-L:A4:4 M-IY1:B4:4 IH1-N:E5:10"),
    ("growl", 24 * 16, "W-AH1-N:E3:4 M-AO1-R:E3:4 HH-AE1-N-D:E3:8 W-AH1-N:E3:4 M-AO1-R:E3:4 S-IH1-N:E3:7"),
    ("scream", 26 * 16, "AO1-L:B4:12 IH1-N:B4:18"),
    ("growl", 28 * 16, "B-EH1-R-IY0:E3:8 M-IY1:E3:22"),
    ("growl", 30 * 16, "B-EH1-R-IY0:E3:8 M-IY1:E3:8 D-IY1-P:E3:14"),
    ("scream", 32 * 16, "L-EH1-T:G4:4 IH1-T:G4:4 B-ER1-N:B4:22"),
    ("scream", 34 * 16, "B-ER1-N:A4:12 B-ER1-N:B4:18"),
]
LYRICS = [
    "raise the stakes and raise the dead", "hey hey hey", "light the sign and lose your head", "hey hey hey",
    "cards of bone on velvet green", "every saint has got a scheme", "angels with a marker due", "and the reaper's counting too",
    "bury me in neon light", "roll the bones and kiss tonight", "if the house is gonna win", "tell the devil deal me in",
    "one more hand one more sin", "all in", "bury me", "bury me deep", "let it burn", "burn burn",
]
CHORUS = {16: "Am", 17: "G", 18: "F", 19: "E", 20: "Am", 21: "G", 22: "F", 23: "E"}
