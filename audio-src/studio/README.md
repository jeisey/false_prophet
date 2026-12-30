# Studio: how NULL HYMN and BURY ME IN NEON are made

Two original songs, written as note data in `songs/` and rendered to five
sample-aligned stems each. Every sound starts as a recording of a real
instrument or voice, except the sung and screamed words, which a singing model
performs from the score.

You only need this folder to **change** the songs. The finished stems are in
`public/audio/music/` and the game never runs any of this.

```
songs/*.py ──> score.py ──┬─> guitar.py ─> nam.py + amps.py ──┐
 (riffs, drums, lyrics)   ├─> drums.py ───────────────────────┼─> render.py ─> nh_* / bmn_* .flac
                          ├─> singer.py ─> voice.py ──────────┘        └────> MIDI in audio-src/<song>/
                          └─> write_midi                            check.py measures the result
```

| Part | Played with | How |
| ---- | ----------- | --- |
| Guitars | Guitar-TECHS dry recordings, two players | one note per string at a time, recorded palm mutes, vibrato and squeals; left and right are different players through different amps |
| Bass | Growlybass | picked samples with round robins, split into a clean low and a driven high band |
| Drums | CrocellKit | multi-microphone hits, a different recorded hit each time, separate left and right kick drums |
| Vocals | SoulX-Singer | notes, words and a hand-drawn pitch curve; screams use a real scream as the voice prompt |

Loops are seamless because every part is written into a circular buffer: a tail
that rings past the last bar lands on the first one. Effects are warmed up on
the end of the loop before they reach its start.

## Rules the songs follow

- **Same BPM as the level's original** (128 and 144). Weapons and bosses fire on
  the beat, so a different tempo would change the difficulty. A test enforces it.
- 60.000 s exactly: 32 bars at 128 BPM, 36 bars at 144 BPM = 2,880,000 samples.
- Any stem can be the only one playing, so none rests for long.
- `GAIN` in `render.py` must match the gains in `src/config/audioConfig.ts`.

## Rebuild

Python 3.11+ and an NVIDIA GPU with 6 GB for the vocals. The rest runs on a CPU.

```bash
pip install torch==2.7.1 torchaudio==2.7.1 numpy scipy soundfile pyloudnorm librosa numba \
            praat-parselmouth omegaconf einops transformers==4.45.2 accelerate==0.34.2
python audio-src/studio/prepare.py drums screams guitars singers
python audio-src/studio/render.py                  # everything
python audio-src/studio/render.py nullHymn bass    # one stem
python audio-src/studio/check.py                   # loudness, seams, timing, tuning
```

Downloads go in `audio-src/studio/.sources/` (ignored by git), or wherever
`FP_STUDIO_SOURCES` points. Sung takes are cached in its `work/takes/`.
`FP_STUDIO_REST=4` pauses 4 s between takes to keep a small GPU cool.

| Folder | What to put there | Licence |
| ------ | ----------------- | ------- |
| `gtechs/` | `P1_singlenotes`, `P1_techniques`, `P2_singlenotes`, `P2_techniques`, unzipped, from [Guitar-TECHS](https://zenodo.org/records/14963133) | CC BY 4.0 |
| `crocell/` | nothing: `prepare.py drums` fetches it from [DrumGizmo](https://drumgizmo.org/wiki/doku.php?id=kits:crocellkit) | CC BY 4.0 |
| `emvd.tar.xz`, `emvd_metadata_files.csv` | `audio.tar.xz` and `metadata_files.csv` from [EMVD](https://zenodo.org/records/17813678), renamed | CC BY 4.0 |
| `vocalset/FULL/` | the `*_row_straight` and `*_row_vibrato` takes of the female singers from [VocalSet](https://zenodo.org/records/1442513), folders kept | CC BY 4.0 |
| `growly/` | `staccato/`, `sustain/` and `scrape/` from [Growlybass](https://github.com/sfzinstruments/karoryfer.growlybass) | CC0 |
| `nam/` | the captures named in `amps.py`, from [NAM_models](https://github.com/pelennor2170/NAM_models) | GPL-3.0 |
| `ir2/` | the folder `Dauntless IRs` from [fnpngn/IR](https://github.com/fnpngn/IR) (Git LFS) | free to share, not for resale |
| `SoulX-Singer/` | a clone of [SoulX-Singer](https://github.com/Soul-AILab/SoulX-Singer), commit `e7cb724` | Apache 2.0 |
| `soulx/model.pt` | `model.pt` from its [model page](https://huggingface.co/Soul-AILab/SoulX-Singer) | Apache 2.0 |

None of these files are in this repository, only audio rendered with them. The
credits the licences ask for are in [CREDITS.md](../../CREDITS.md) and under
SETTINGS → MUSIC CREDITS.

## Voices

SoulX-Singer sings in the voice of a short prompt. Its authors ask that it is
not used to impersonate anyone. The prompts here are research recordings
published for reuse, shifted in pitch or formant, no singer is named as a
performer of these songs, and nobody is presented as having sung them.
