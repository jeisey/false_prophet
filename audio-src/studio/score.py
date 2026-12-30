"""The score language shared by every instrument.

Time is counted in sixteenth-note steps, sixteen to a bar. A guitar or bass line is a string
of tokens, ``<pitch><articulation><length>``:

    E2m1    palm mute, one step            E2p4    power chord, four steps
    E2M2    palm-muted power chord         E2o2    open (ringing) single note
    B4v8    sustained note with vibrato    B4b4:2  bend up two semitones
    E5h4    pinch harmonic                 D5s2    slide in from the previous pitch
    r2      rest

Drum bars are grids: any string length that divides a bar works, so ``x---`` is quarters and
32 characters is thirty-seconds. ``X`` accent, ``x`` normal, ``o`` soft, ``g`` ghost.
"""
import re
from collections import namedtuple

NAMES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
Note = namedtuple("Note", "step len midi art arg")
Hit = namedtuple("Hit", "step inst vel")
VEL = {"X": 1.0, "x": 0.82, "o": 0.6, "g": 0.32}


def pitch(name):
    m = re.fullmatch(r"([A-G])([#b]?)(-?\d)", name)
    return NAMES[m[1]] + {"#": 1, "b": -1, "": 0}[m[2]] + 12 * (int(m[3]) + 1)


def line(text, start=0):
    """Parse one bar or more of tokens. '|' is decoration but must fall on a bar line."""
    out, t = [], start
    for tok in text.split():
        if tok == "|":
            assert (t - start) % 16 == 0, f"bar line at step {t - start}: {text!r}"
            continue
        m = re.fullmatch(r"r(\d+)", tok)
        if m:
            t += int(m[1])
            continue
        m = re.fullmatch(r"([A-G][#b]?-?\d)([a-zA-Z])(\d+)(?::(-?[\d.]+))?", tok)
        assert m, f"bad token {tok!r}"
        out.append(Note(t, int(m[3]), pitch(m[1]), m[2], float(m[4]) if m[4] else 0.0))
        t += int(m[3])
    return out, t


def part(bars, loop_bars):
    """A list of one-bar strings (or multi-bar strings with '|') -> notes, length checked."""
    out, t = [], 0
    for b in bars:
        n, t2 = line(b, t)
        assert (t2 - t) % 16 == 0, f"{(t2 - t)} steps is not a whole bar: {b!r}"
        out += n
        t = t2
    assert t == loop_bars * 16, f"part is {t / 16} bars, song is {loop_bars}"
    return out


def drums(bars, loop_bars):
    """A list of {instrument: grid} dicts, one per bar."""
    assert len(bars) == loop_bars, (len(bars), loop_bars)
    out = []
    for i, bar in enumerate(bars):
        for inst, grid in bar.items():
            assert 16 % len(grid) == 0 or len(grid) % 4 == 0, grid
            for k, c in enumerate(grid):
                if c != "-":
                    out.append(Hit(i * 16 + k * 16 / len(grid), inst, VEL[c]))
    return sorted(out)


def write_midi(path, tracks, bpm, bars, title):
    """tracks: {name: (channel, program, [(step, len, midi, velocity)])}"""
    import mido

    f = mido.MidiFile(ticks_per_beat=480)
    head = mido.MidiTrack()
    head += [
        mido.MetaMessage("track_name", name=title),
        mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(bpm)),
        mido.MetaMessage("time_signature", numerator=4, denominator=4),
        mido.MetaMessage("end_of_track", time=bars * 4 * 480),
    ]
    f.tracks.append(head)
    for name, (ch, prog, notes) in tracks.items():
        ev = [(0, 0, mido.Message("program_change", channel=ch, program=prog))]
        for s, ln, m, v in notes:
            a, b = round(s * 120), max(round(s * 120) + 10, round((s + ln) * 120) - 4)
            v = max(1, min(127, round(v)))
            ev += [(a, 2, mido.Message("note_on", channel=ch, note=m, velocity=v)), (b, 1, mido.Message("note_off", channel=ch, note=m, velocity=0))]
        ev.sort(key=lambda e: e[:2])
        tr, now = mido.MidiTrack([mido.MetaMessage("track_name", name=name)]), 0
        for t, _, msg in ev:
            tr.append(msg.copy(time=t - now))
            now = t
        tr.append(mido.MetaMessage("end_of_track", time=max(0, bars * 1920 - now)))
        f.tracks.append(tr)
    f.save(str(path))
