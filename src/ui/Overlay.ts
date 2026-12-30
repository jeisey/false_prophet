/**
 * HTML overlay for menus and modal moments. Kept to a handful of DOM nodes;
 * gameplay HUD lives in Phaser. Every control is a real <button> with visible
 * focus, large touch targets and keyboard support.
 */
import { App } from '../app';
import { BAND, MEMBER_ORDER, type MemberId } from '../data/band';
import { UPGRADES, type UpgradeId } from '../data/upgrades';
import { STEM_IDS, type SongId, type StemId } from '../config/audioConfig';
import { MUSIC_CREDITS } from '../data/credits';
import { STAGES, STAGE_ORDER, isStageId, type StageId } from '../data/stages';
import { ART } from '../game/art/atlas';
import { MUSICIAN_FRAME } from '../game/art/characters';
import { ART_RES, JOYSTICK } from '../config/gameConfig';
import { SIGNATURES, type SignatureDef } from '../data/signatures';
import { skinsFor, type Appearance, type SkinId } from '../data/skins';
import { formatClock, type RunState } from '../state/RunState';
import { goToMenu, startRun } from '../flow';
import type { BackdropScene } from '../game/scenes/BackdropScene';
import { SignatureOverlay, type SignatureHooks, type SignatureSnapshot } from './SignatureOverlay';

type Cleanup = () => void;

const RUN_CYCLE = ['run0', 'run1', 'run2', 'run3'] as const;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export class Overlay {
  private cleanups: Cleanup[] = [];
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  /** What Back (Android) does on the current screen; null = nothing to go back to. */
  private backHandler: (() => void) | null = null;
  private signature: SignatureOverlay | null = null;
  current: string = 'none';

  constructor(private root: HTMLElement) {
    document.addEventListener('keydown', (e) => this.keyHandler?.(e));
  }

  clear(): void {
    for (const c of this.cleanups) c();
    this.cleanups = [];
    this.keyHandler = null;
    this.backHandler = null;
    this.signature = null;
    this.root.querySelectorAll(':scope > .screen').forEach((n) => n.remove());
    this.current = 'none';
  }

  /**
   * Android Back: go back one level on the current screen. Returns false when
   * there is nothing to go back to (title / gameplay), so the caller decides.
   */
  back(): boolean {
    if (!this.backHandler) return false;
    this.backHandler();
    return true;
  }

  private screen(cls: string, html: string): HTMLElement {
    this.clear();
    const el = document.createElement('div');
    el.className = `screen ${cls}`;
    el.innerHTML = html;
    this.root.appendChild(el);
    return el;
  }

  private click(el: Element | null, fn: () => void, sfx: 'uiClick' | 'uiConfirm' | null = 'uiClick'): void {
    if (!el) return;
    el.addEventListener('click', (e) => {
      e.preventDefault();
      if (sfx) App.audio.playSfx(sfx, { volume: 0.8 });
      fn();
    });
  }

  private focusFirst(el: HTMLElement | null): void {
    if (!el || document.body.classList.contains('touch')) return;
    el.focus({ preventScroll: true });
  }

  private backdrop(mode: 'title' | 'select' | 'hidden', focus: MemberId | null = null): void {
    const sc = App.game.scene.getScene('backdrop') as BackdropScene | null;
    if (sc && App.game.scene.isActive('backdrop')) sc.setMode(mode, focus);
  }

  /** First meaningful gesture on the title unlocks Web Audio + starts loading stems. */
  private unlockAudio(): void {
    App.audio.initialize();
    App.audio.setSong(App.songFor(App.stage.id));
    void App.audio.load().catch(() => undefined);
  }

  // ------------------------------------------------------------------ title

  showTitle(): void {
    this.backdrop('title');
    const skull = ART.dataUrl('sigil');
    const bests = STAGE_ORDER.map((id) => App.store.stageProgress(id).best).filter((t): t is number => t !== null);
    const best = bests.length ? Math.max(...bests) : null;
    const wins = Object.values(App.store.progress.victoriesByMember).reduce((a, b) => a + b, 0);
    const el = this.screen(
      'title',
      `
      <button class="plate small corner-btn" data-act="settings" aria-label="Settings">SETTINGS</button>
      <div class="taglines" aria-hidden="true"><div>LOUDER<br>FURTHER<br>STRANGER<br>TOGETHER</div><div>CRASHED<br>STRANDED<br>RECORD<br>SURVIVE</div></div>
      <h1 class="logo"><span class="fp">FALSE PROPHET</span><span class="bd">BREAKDOWN</span></h1>
      <div class="spacer"></div>
      <div class="menu-stack">
        <button class="plate big" data-act="play"><span class="skull l" style="background-image:url(${skull})"></span>PLAY<span class="skull r" style="background-image:url(${skull})"></span></button>
        <button class="plate small" data-act="howto">HOW TO PLAY</button>
        <div class="fine">${best !== null ? `BEST ESCAPE: <b>${formatClock(best)}</b> TO SPARE &middot; ` : ''}${wins ? `VICTORIES: <b>${wins}</b>` : 'THE BAND IS WAITING'}</div>
      </div>`,
    );
    this.current = 'title';
    this.click(el.querySelector('[data-act=play]'), () => {
      this.unlockAudio();
      this.showSelect();
    }, 'uiConfirm');
    this.click(el.querySelector('[data-act=howto]'), () => {
      this.unlockAudio();
      this.showHowTo(() => this.showTitle());
    });
    this.click(el.querySelector('[data-act=settings]'), () => {
      this.unlockAudio();
      this.showSettings(() => this.showTitle(), false);
    });
    this.focusFirst(el.querySelector('[data-act=play]') as HTMLElement);
    this.keyHandler = (e) => {
      if (e.key === 'Enter' && document.activeElement === document.body) {
        this.unlockAudio();
        this.showSelect();
      }
    };
  }

  // ------------------------------------------------------------------ select

  showSelect(): void {
    let sel: MemberId = App.store.progress.lastStarter ?? App.selected ?? 'lead';
    const cards = MEMBER_ORDER.map((id) => {
      const m = BAND[id];
      const wins = App.store.progress.victoriesByMember[id];
      return `<button class="card" role="radio" data-id="${id}" style="--mc:${m.colorCss}" aria-label="${m.name}, ${m.role}">
        <img src="${ART.dataUrl(App.look(id).portrait)}" alt="" draggable="false">
        ${wins ? `<span class="wins" title="Victories">&#9733;${wins}</span>` : ''}
        <span class="name">${m.name}</span><span class="role">${m.role}</span></button>`;
    }).join('');
    const venues = STAGE_ORDER.map((id) => {
      const st = STAGES[id];
      const p = App.store.stageProgress(id);
      const tag = p.best !== null ? `BEST ${formatClock(p.best)}` : p.introWatched ? st.place : id === 'island' ? st.place : 'NEW VENUE';
      return `<button class="venue" role="radio" data-stage="${id}" style="--vc:${st.accentCss}" aria-label="Level ${st.number}: ${esc(st.name)}, ${esc(st.place)}" title="${esc(st.blurb)}">
        <span class="num">${st.number}</span><span class="vname">${esc(st.name)}</span><span class="vtag">${esc(tag)}</span></button>`;
    }).join('');
    const el = this.screen(
      'select shade',
      `
      <button class="plate small corner-btn left" data-act="back" aria-label="Back">BACK</button>
      <h1 class="brush" style="margin-top:calc(var(--u)*56)">WHO WAKES UP FIRST?</h1>
      <div class="venues" role="radiogroup" aria-label="Venue">${venues}</div>
      <div class="lineup" role="radiogroup" aria-label="Band members">${cards}</div>
      <div class="stage"><canvas width="300" height="340" aria-hidden="true"></canvas></div>
      <div class="skin-pick" role="radiogroup" aria-label="Skin"></div>
      <div class="detail scrolls" aria-live="polite"><div class="info"></div></div>
      <div class="menu-stack" style="margin-top:calc(var(--u)*14)">
        <button class="plate big" data-act="start" style="font-size:calc(var(--u)*50)">START RUN</button>
      </div>`,
    );
    this.current = 'select';
    const detail = el.querySelector('.detail') as HTMLElement;
    const stage = el.querySelector('.stage') as HTMLElement;
    const info = el.querySelector('.info') as HTMLElement;
    const skinPick = el.querySelector('.skin-pick') as HTMLElement;
    const canvas = el.querySelector('canvas') as HTMLCanvasElement;
    const startBtn = el.querySelector('[data-act=start]') as HTMLElement;

    const render = () => {
      const m = BAND[sel];
      const look = App.look(sel);
      const sig = SIGNATURES[sel];
      el.style.setProperty('--accent', m.colorCss);
      detail.style.setProperty('--mc', m.colorCss);
      skinPick.style.setProperty('--mc', m.colorCss);
      startBtn.style.setProperty('--plate-edge', m.colorCss);
      el.querySelectorAll('.card').forEach((c) => {
        const on = (c as HTMLElement).dataset.id === sel;
        c.classList.toggle('sel', on);
        c.setAttribute('aria-checked', String(on));
      });
      // skin picker: one clearly labelled button per skin (cosmetic only)
      skinPick.innerHTML =
        `<span class="k">SKIN</span>` +
        skinsFor(sel)
          .map((sk) => `<button class="skin-btn" role="radio" data-skin="${sk.id}" aria-checked="${sk.id === look.skin}" aria-label="${esc(sk.name)}" title="${esc(sk.blurb)}">${esc(sk.short)}</button>`)
          .join('');
      info.innerHTML = `
        <div class="dname">${esc(m.name)}</div>
        <div class="drole">${esc(m.role)}${look.skin === 'original' ? '' : ` &middot; <span class="dskin">${esc(look.name)}</span>`}</div>
        <div class="dtag">${esc(m.tagline)}</div>
        <p>${esc(m.identity)}</p>
        <div class="moves">
          <div class="solo-box"><div class="k">SOLO &middot; BUTTON</div><div class="v">${esc(m.soloName)}</div><div class="d">${esc(m.soloDesc)}</div></div>
          <div class="solo-box sig-box"><div class="k">SIGNATURE &middot; ONCE, BELOW 50% HP</div><div class="v">${esc(sig.name)}</div><div class="d">${esc(sig.ask)} ${esc(sig.reward)}</div></div>
        </div>
        <div class="passive"><b>${esc(m.passiveName)}:</b> ${esc(m.passiveDesc)}</div>`;
      this.backdrop('hidden');
      App.selected = sel;
    };
    const chooseVenue = (id: StageId) => {
      if (id !== App.selectedStage) App.audio.playSfx('uiConfirm', { volume: 0.5, rate: 0.9 + STAGES[id].number * 0.1 });
      App.selectedStage = id;
      App.store.setLastStage(id);
      const song = App.songFor(id);
      if (App.audio.song.id !== song.id) {
        App.audio.setSong(song);
        void App.audio.load().catch(() => undefined);
      }
      el.querySelectorAll('.venue').forEach((v) => v.setAttribute('aria-checked', String((v as HTMLElement).dataset.stage === id)));
    };
    el.querySelectorAll('.venue').forEach((v) => {
      v.addEventListener('click', () => {
        const id = (v as HTMLElement).dataset.stage;
        if (isStageId(id)) chooseVenue(id);
      });
    });
    chooseVenue(App.selectedStage);
    const pick = (id: MemberId, scroll = true) => {
      if (id !== sel) App.audio.playSfx('uiClick', { volume: 0.6, rate: 0.9 + MEMBER_ORDER.indexOf(id) * 0.08 });
      sel = id;
      render();
      if (scroll) (el.querySelector(`.card[data-id=${id}]`) as HTMLElement)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    };
    el.querySelectorAll('.card').forEach((c) => {
      c.addEventListener('click', () => pick((c as HTMLElement).dataset.id as MemberId, false));
    });
    // Skin buttons live OUTSIDE the swipe zones below and stop their own touch
    // events, so choosing a skin can never be read as a character swipe.
    const chooseSkin = (skin: SkinId) => {
      if (!App.store.setSkin(sel, skin)) return;
      App.audio.playSfx('uiClick', { volume: 0.7, rate: 1.2 });
      App.haptic('tap');
      // the card thumbnail follows the selection (data URLs are cached per art key)
      const img = el.querySelector(`.card[data-id=${sel}] img`) as HTMLImageElement | null;
      if (img) img.src = ART.dataUrl(App.look(sel).portrait);
      render();
    };
    skinPick.addEventListener('click', (e) => {
      const b = (e.target as Element | null)?.closest?.('[data-skin]') as HTMLElement | null;
      if (b) chooseSkin(b.dataset.skin as SkinId);
    });
    for (const type of ['touchstart', 'touchend', 'touchmove'] as const) skinPick.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    // swipe on the stage / detail panel cycles members (clearly horizontal swipes only,
    // so scrolling the detail text never changes the character)
    let sx = 0;
    let sy = 0;
    for (const zone of [detail, stage]) {
      zone.addEventListener(
        'touchstart',
        (e) => {
          sx = e.touches[0].clientX;
          sy = e.touches[0].clientY;
        },
        { passive: true },
      );
      zone.addEventListener('touchend', (e) => {
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          const i = MEMBER_ORDER.indexOf(sel);
          pick(MEMBER_ORDER[(i + (dx < 0 ? 1 : 4)) % 5]);
        }
      });
    }
    const go = () => {
      App.audio.initialize();
      const stage = App.selectedStage;
      startRun(sel, App.store.stageProgress(stage).introWatched && !App.store.settings.introAlways, stage);
    };
    this.click(startBtn, go, 'uiConfirm');
    this.click(el.querySelector('[data-act=back]'), () => this.showTitle());
    this.backHandler = () => this.showTitle();
    this.keyHandler = (e) => {
      const i = MEMBER_ORDER.indexOf(sel);
      if (e.key === 'ArrowRight' || e.key === 'd') pick(MEMBER_ORDER[(i + 1) % 5]);
      else if (e.key === 'ArrowLeft' || e.key === 'a') pick(MEMBER_ORDER[(i + 4) % 5]);
      else if (e.key === 'k' || e.key === 'K') {
        // K cycles the selected member's skin
        const list = skinsFor(sel);
        const cur = list.findIndex((q) => q.id === App.look(sel).skin);
        chooseSkin(list[(cur + 1) % list.length].id);
      } else if (e.key === 'v' || e.key === 'V') {
        // V cycles the venue
        chooseVenue(STAGE_ORDER[(STAGE_ORDER.indexOf(App.selectedStage) + 1) % STAGE_ORDER.length]);
      } else if (e.key === 'Escape') this.showTitle();
      else if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) go();
      else return;
      e.preventDefault();
    };
    render();
    this.focusFirst(el.querySelector(`.card[data-id=${sel}]`) as HTMLElement);
    setTimeout(() => (el.querySelector(`.card[data-id=${sel}]`) as HTMLElement)?.scrollIntoView({ inline: 'center', block: 'nearest' }), 30);

    // animated preview: run for 2 beats, shred for 1, idle for 1
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    const t0 = performance.now();
    const GROUND_Y = 328;
    const tick = (now: number) => {
      const beat = Math.max(0, now - t0) / 468.75;
      const b = Math.floor(beat) % 4;
      const look = App.look(sel);
      // canvasOf() caches one crop per art key, so cycling skins never grows it past the atlas
      const src = b < 2 ? ART.canvasOf(look.sprite(RUN_CYCLE[Math.floor(beat * 4) % 4])) : b === 2 ? ART.canvasOf(look.sprite(beat % 1 < 0.6 ? 'atk' : 'idle1')) : ART.canvasOf(look.sprite(Math.floor(beat * 2) % 2 ? 'idle1' : 'idle0'));
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const g = ctx.createRadialGradient(150, 250, 10, 150, 250, 150);
      g.addColorStop(0, look.fxCss + '66');
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 300, 340);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.ellipse(150, 318, 70, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // keep the feet on the ground line and fit the whole frame (hats, crowns,
      // big hair) inside the canvas whatever frame size the art uses
      const sc = Math.min(300 / (72 * ART_RES), (GROUND_Y - 4) / (MUSICIAN_FRAME.originY * src.height));
      const dw = src.width * sc;
      const dh = src.height * sc;
      ctx.drawImage(src, 150 - MUSICIAN_FRAME.originX * dw, GROUND_Y - MUSICIAN_FRAME.originY * dh, dw, dh);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    this.cleanups.push(() => cancelAnimationFrame(raf));
  }

  // ------------------------------------------------------------------ how to play

  showHowTo(back: () => void): void {
    const touch = document.body.classList.contains('touch');
    const steps: [string, string, string, string][] = [
      ['ui_joy_base', touch ? 'MOVE' : 'MOVE', touch ? 'Drag anywhere with one thumb. The stick appears right under it and follows you.' : 'WASD or arrow keys. On a phone: drag anywhere with one thumb.', '#b455ff'],
      ['fx_bolt', 'ATTACKS ARE AUTOMATIC', 'Your instrument fires on its own. Where you stand and which way you run decide what it hits.', '#2fe6ff'],
      [App.look(App.selected).solo, 'SOLO', touch ? 'Tap the big button when it glows. Every musician plays a different SOLO.' : 'Press SPACE when it glows. Every musician plays a different SOLO.', '#ff6a1f'],
      ['fx_mark', 'SIGNATURE', touch ? 'Once per run, the first hit that drops you below half health opens a short touch challenge. Nail it for a one-off rescue move — miss it and you just fight on.' : 'Once per run, the first hit that drops you below half health opens a short challenge (keys shown on screen). Nail it for a one-off rescue move.', '#ff5ccf'],
      [App.stage.id === 'vegas' ? 'lm_claw' : 'lm_capsule', 'FIND THE BAND', 'Follow the colored signals. Beat the guardian, free your bandmate, and hear their part join the song.', '#9dff2e'],
      ['ui_breakdown', 'BREAKDOWN', touch ? 'All five together unlocks the band super. Fill the meter, then unleash it.' : 'All five together unlocks it. Press SHIFT.', '#ff2a2a'],
      [App.stage.id === 'vegas' ? 'pit_head' : 'boss_head', '18:00 ON THE CLOCK', 'Reunite FALSE PROPHET, beat whoever is running the place and take the portal out before time is up.', '#efe4cc'],
    ];
    const el = this.screen(
      'howto-screen dim',
      `<button class="plate small corner-btn left" data-act="back">BACK</button>
       <h1 class="brush" style="margin-top:calc(var(--u)*56)">HOW TO SURVIVE</h1>
       <div class="howto">${steps
         .map(([k, t, d, c]) => `<div class="step" style="--c:${c}"><img src="${ART.dataUrl(k)}" alt=""><div><div class="t">${t}</div><div class="d">${d}</div></div></div>`)
         .join('')}</div>`,
    );
    this.current = 'howto';
    this.click(el.querySelector('[data-act=back]'), back);
    this.backHandler = back;
    this.focusFirst(el.querySelector('[data-act=back]') as HTMLElement);
    this.keyHandler = (e) => {
      if (e.key === 'Escape') back();
    };
  }

  // ------------------------------------------------------------------ settings / pause

  private settingsRows(): string {
    const s = App.store.settings;
    const tog = (key: string, label: string, on: boolean) =>
      `<div class="row"><span>${label}</span><button class="toggle" data-toggle="${key}" aria-pressed="${on}">${on ? 'ON' : 'OFF'}</button></div>`;
    return `
      <div class="row"><label for="vol-music">MUSIC</label><input id="vol-music" type="range" min="0" max="100" value="${Math.round(s.musicVolume * 100)}"></div>
      <div class="row"><label for="vol-sfx">SFX</label><input id="vol-sfx" type="range" min="0" max="100" value="${Math.round(s.sfxVolume * 100)}"></div>
      <div class="row"><label for="stick-sens">STICK SENSITIVITY</label><input id="stick-sens" type="range" min="${Math.round(JOYSTICK.sensitivityMin * 100)}" max="${Math.round(JOYSTICK.sensitivityMax * 100)}" step="5" value="${Math.round(s.stickSensitivity * 100)}" aria-describedby="stick-sens-help"></div>
      <div class="row-help" id="stick-sens-help">Higher = a smaller thumb movement reaches full speed. Lower = more travel, finer control.</div>
      ${tog('muted', 'MUTE ALL', s.muted)}
      ${tog('reducedShake', 'REDUCED SHAKE', s.reducedShake)}
      ${tog('reducedFlash', 'REDUCED FLASHING', s.reducedFlash)}
      ${tog('haptics', 'HAPTICS', s.haptics)}
      ${tog('damageNumbers', 'DAMAGE NUMBERS', s.damageNumbers)}
      ${tog('introAlways', 'ALWAYS PLAY INTRO', s.introAlways)}`;
  }

  private wireSettings(el: HTMLElement): void {
    const music = el.querySelector('#vol-music') as HTMLInputElement;
    const sfx = el.querySelector('#vol-sfx') as HTMLInputElement;
    music.addEventListener('input', () => App.store.updateSettings({ musicVolume: +music.value / 100 }));
    sfx.addEventListener('input', () => App.store.updateSettings({ sfxVolume: +sfx.value / 100 }));
    sfx.addEventListener('change', () => App.audio.playSfx('pickup', { volume: 1 }));
    const sens = el.querySelector('#stick-sens') as HTMLInputElement | null;
    sens?.addEventListener('input', () => App.store.updateSettings({ stickSensitivity: +sens.value / 100 }));
    el.querySelectorAll('[data-toggle]').forEach((b) => {
      b.addEventListener('click', () => {
        const key = (b as HTMLElement).dataset.toggle as keyof typeof App.store.settings;
        const next = !(App.store.settings[key] as boolean);
        App.store.updateSettings({ [key]: next } as any);
        b.setAttribute('aria-pressed', String(next));
        b.textContent = next ? 'ON' : 'OFF';
        App.audio.playSfx('uiClick');
        if (key === 'haptics' && next) App.haptic('tap');
      });
    });
  }

  showSettings(back: () => void, inRun: boolean): void {
    // the stem check auditions the selected level's track
    if (!inRun && !App.run) App.audio.setSong(App.songFor(App.stage.id));
    const el = this.screen(
      'settings dim',
      `<button class="plate small corner-btn left" data-act="back">BACK</button>
       <h1 class="brush" style="margin:calc(var(--u)*56) 0 calc(var(--u)*14)">SETTINGS</h1>
       <div class="panel">
         ${this.settingsRows()}
         ${inRun ? '' : `${this.trackRows()}
         <div class="row" style="margin-top:calc(var(--u)*8)"><span>STEM CHECK</span><span class="fine stem-song"></span></div>
         <div class="stems">${STEM_IDS.map((id) => `<button class="stem-btn" data-stem="${id}" aria-pressed="false" style="--sc:${BAND[id].colorCss}">${App.audio.song.stems[id].label.replace(' Guitar', '').toUpperCase()}</button>`).join('')}</div>
         <div class="stem-status" aria-live="polite"></div>
         <details class="credits"><summary>MUSIC CREDITS</summary>${MUSIC_CREDITS.map((c) => `<p><b>${esc(c.what)}</b> ${esc(c.who)}</p>`).join('')}</details>`}
       </div>`,
    );
    this.current = 'settings';
    this.wireSettings(el);
    if (!inRun) this.wireTracks(el, this.wireStemCheck(el));
    const leave = () => {
      if (!inRun && !App.run) App.audio.stopTransport();
      back();
    };
    this.click(el.querySelector('[data-act=back]'), leave);
    this.backHandler = leave;
    this.focusFirst(el.querySelector('[data-act=back]') as HTMLElement);
    this.keyHandler = (e) => {
      if (e.key === 'Escape') leave();
    };
  }

  /** One track choice per level. Menu only: a run keeps the song it started with. */
  private trackRows(): string {
    const rows = STAGE_ORDER.map((id) => {
      const st = STAGES[id];
      const now = App.songFor(id);
      const buttons = st.songs
        .map((s) => `<button class="track-btn" role="radio" data-stage="${id}" data-song="${s.id}" aria-checked="${s.id === now.id}" title="${esc(s.note)}">${esc(s.title)}</button>`)
        .join('');
      return `<div class="tracks" role="radiogroup" aria-label="Track for level ${st.number}, ${esc(st.name)}" style="--tc:${st.accentCss}">
        <span class="k">${st.number} &middot; ${esc(st.name)}</span><div class="opts">${buttons}</div><span class="note" data-note="${id}">${esc(now.note)}</span></div>`;
    }).join('');
    return `<div class="row" style="margin-top:calc(var(--u)*8)"><span>SOUNDTRACK</span></div>${rows}`;
  }

  private wireTracks(el: HTMLElement, songChanged: () => void): void {
    el.querySelectorAll<HTMLElement>('.track-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const stage = b.dataset.stage;
        const song = b.dataset.song as SongId;
        if (!isStageId(stage) || !App.store.setTrack(stage, song)) return;
        App.audio.playSfx('uiClick', { volume: 0.7, rate: 1.2 });
        App.haptic('tap');
        el.querySelectorAll<HTMLElement>(`.track-btn[data-stage=${stage}]`).forEach((o) => o.setAttribute('aria-checked', String(o === b)));
        (el.querySelector(`[data-note=${stage}]`) as HTMLElement).textContent = App.songFor(stage).note;
        // the choice you just made is the one to audition, whichever level the menu has picked
        if (App.audio.song.id !== song) {
          App.audio.setSong(App.songFor(stage));
          void App.audio.load().catch(() => undefined);
          songChanged();
        }
      });
    });
  }

  /**
   * Debug-friendly stem mixer: proves sync + bar-quantized entrances.
   * Returns a reset to call after the engine has been given another song.
   */
  private wireStemCheck(el: HTMLElement): () => void {
    const status = el.querySelector('.stem-status') as HTMLElement;
    const on = new Set<StemId>();
    const reset = () => {
      on.clear();
      el.querySelectorAll('[data-stem]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      (el.querySelector('.stem-song') as HTMLElement).textContent = App.audio.song.title;
      status.textContent = 'Stems play in sync; each toggle lands on the next bar line.';
    };
    reset();
    let raf = 0;
    const updateStatus = () => {
      if (App.audio.transportRunning && App.audio.status === 'running') {
        const bar = App.audio.getCurrentBar();
        const beat = App.audio.getCurrentBeat();
        status.textContent = `BAR ${(Math.floor(bar) % App.audio.song.barsPerLoop) + 1}/${App.audio.song.barsPerLoop} · BEAT ${(Math.floor(beat) % 4) + 1} · ${on.size} STEM${on.size === 1 ? '' : 'S'} LIVE`;
      }
      raf = requestAnimationFrame(updateStatus);
    };
    raf = requestAnimationFrame(updateStatus);
    this.cleanups.push(() => cancelAnimationFrame(raf));
    el.querySelectorAll('[data-stem]').forEach((b) => {
      b.addEventListener('click', async () => {
        const id = (b as HTMLElement).dataset.stem as StemId;
        const song = App.audio.song.id;
        App.audio.initialize();
        try {
          status.textContent = 'Loading stems…';
          await App.audio.load();
          if (App.audio.song.id !== song || this.current !== 'settings') return; // another track, or left the screen
        } catch {
          status.textContent = `Audio unavailable: ${App.audio.lastError ?? 'unknown error'}`;
          return;
        }
        if (on.has(id)) on.delete(id);
        else on.add(id);
        if (!App.audio.transportRunning || App.audio.status !== 'running') {
          App.audio.startTransport(on);
        } else {
          App.audio.setStemActive(id, on.has(id));
        }
        b.setAttribute('aria-pressed', String(on.has(id)));
      });
    });
    return reset;
  }

  showPause(onResume: () => void, onQuit: () => void, onRestart: () => void): void {
    const run = App.run;
    const el = this.screen(
      'pause dim',
      `<h1 class="brush" style="margin:calc(var(--u)*60) 0 calc(var(--u)*6)">PAUSED</h1>
       <div class="fine" style="margin-bottom:calc(var(--u)*14)">${run ? `CLOCK FROZEN AT <b>${run.clockText}</b> &middot; BAND ${run.band.length}/5` : ''}</div>
       <div class="panel">${this.settingsRows()}</div>
       <div class="spacer"></div>
       <div class="menu-stack">
         <button class="plate big" data-act="resume" style="font-size:calc(var(--u)*48)">RESUME</button>
         <div class="btn-row">
           <button class="plate small" data-act="restart">RESTART RUN</button>
           <button class="plate small danger" data-act="quit">QUIT TO MENU</button>
         </div>
       </div>`,
    );
    this.current = 'pause';
    this.wireSettings(el);
    this.click(el.querySelector('[data-act=resume]'), onResume, 'uiConfirm');
    this.backHandler = onResume;
    this.click(el.querySelector('[data-act=quit]'), onQuit);
    this.click(el.querySelector('[data-act=restart]'), onRestart);
    this.focusFirst(el.querySelector('[data-act=resume]') as HTMLElement);
    this.keyHandler = (e) => {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        onResume();
      }
    };
  }

  // ------------------------------------------------------------------ level up

  showLevelUp(choices: UpgradeId[], title: string, onPick: (id: UpgradeId) => void): void {
    const run = App.run!;
    const accent = BAND[run.starter].colorCss;
    const cards = choices
      .map((id, i) => {
        const u = UPGRADES[id];
        const rank = run.rankOf(id);
        const pips = Array.from({ length: u.maxRank }, (_, k) => `<i class="${k < rank ? 'on' : k === rank ? 'next' : ''}"></i>`).join('');
        return `<button class="pedal" data-id="${id}" style="--pc:${u.color === '#101010' || u.color === '#141414' ? '#ff3c3c' : u.color}" aria-label="${u.name}: ${u.ranks[rank]}. Press ${i + 1}">
          <img src="${ART.dataUrl(`pedal_${id}`)}" alt="">
          <span><span class="pk">${u.kind}${rank ? ` · LEVEL ${rank + 1}` : ' · NEW'}</span>
          <div class="pn">${u.name}</div>
          <div class="pb">${esc(u.blurb)}</div>
          <div class="pr">${esc(u.ranks[rank])}</div>
          <div class="pips">${pips}</div></span></button>`;
      })
      .join('');
    const el = this.screen(
      'levelup dim',
      `<div class="hdr">${esc(title)}</div><div class="sub">PICK ONE PIECE OF GEAR</div><div class="pedals">${cards}</div>`,
    );
    el.style.setProperty('--accent', accent);
    this.current = 'levelup';
    // Back cannot dismiss a card choice (it would lose the upgrade): swallow it
    this.backHandler = () => undefined;
    let done = false;
    const choose = (id: UpgradeId) => {
      if (done) return;
      done = true;
      App.audio.playSfx('levelUp', { volume: 0.9 });
      App.haptic('success');
      onPick(id);
    };
    el.querySelectorAll('.pedal').forEach((b) => {
      // guard against the thumb that triggered the level-up tapping through instantly
      const armedAt = performance.now() + 280;
      b.addEventListener('click', () => {
        if (performance.now() < armedAt) return;
        choose((b as HTMLElement).dataset.id as UpgradeId);
      });
    });
    this.focusFirst(el.querySelector('.pedal') as HTMLElement);
    if (App.autopilot) setTimeout(() => choose(choices[0]), 350);
    this.keyHandler = (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= choices.length) {
        e.preventDefault();
        choose(choices[n - 1]);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const list = [...el.querySelectorAll('.pedal')] as HTMLElement[];
        const i = list.indexOf(document.activeElement as HTMLElement);
        list[(i + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length]?.focus();
      }
    };
  }

  // ------------------------------------------------------------------ signature challenge

  /**
   * Open a SIGNATURE challenge. The overlay reports one outcome through
   * `hooks.onDone`; clearing the screen for any other reason (quit, restart)
   * disposes it without a callback.
   */
  showSignature(def: SignatureDef, look: Appearance, hooks: SignatureHooks): void {
    const el = this.screen('dim', '');
    this.current = 'signature';
    const calm = App.store.settings.reducedFlash || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const sig = new SignatureOverlay(el, def, look, hooks, {
      sfx: (c) => App.audio.playSfx(c.name, { volume: c.volume, rate: c.rate }),
      haptic: (cue) => App.haptic(cue),
      resumeAudio: () => App.audio.resume(),
      calm,
      touch: document.body.classList.contains('touch'),
    });
    this.signature = sig;
    this.cleanups.push(() => sig.destroy());
    // Back / Esc pause the challenge in place; they never abandon it
    this.backHandler = () => sig.togglePause();
  }

  /** Freeze the open challenge (app backgrounded / pause request). */
  pauseSignature(): void {
    this.signature?.pause();
  }

  /** Debug/test: live state of the open challenge, or null. */
  signatureState(): SignatureSnapshot | null {
    return this.signature ? this.signature.snapshot() : null;
  }

  // ------------------------------------------------------------------ intro skip / tuning / audio chip

  showSkip(onSkip: () => void): void {
    const el = this.screen('intro-skip', `<button class="plate small corner-btn" data-act="skip" aria-label="Skip intro">SKIP &#9656;&#9656;</button>`);
    el.style.pointerEvents = 'none';
    (el.querySelector('button') as HTMLElement).style.pointerEvents = 'auto';
    this.current = 'intro';
    this.click(el.querySelector('[data-act=skip]'), onSkip);
    this.backHandler = onSkip;
    this.keyHandler = (e) => {
      if (e.key === 'Escape' || e.key === 's') onSkip();
    };
  }

  showTuning(): HTMLElement {
    const el = document.createElement('div');
    el.className = 'tuning';
    el.innerHTML = '<span>TUNING UP…</span>';
    this.root.appendChild(el);
    return el;
  }

  showAudioChip(onRetry: () => void): void {
    this.hideAudioChip();
    const b = document.createElement('button');
    b.className = 'audio-chip';
    b.textContent = 'AUDIO OFF — TAP TO RETRY';
    b.addEventListener('click', () => onRetry());
    this.root.appendChild(b);
  }

  hideAudioChip(): void {
    this.root.querySelectorAll('.audio-chip').forEach((n) => n.remove());
  }

  // ------------------------------------------------------------------ results

  showResults(run: RunState, isBest: boolean): void {
    const win = run.phase === 'victory';
    const starter = BAND[run.starter];
    const accent = win ? starter.colorCss : '#b3121d';
    const total = Object.values(run.stats.damageByMember).reduce((a, b) => a + b, 0) || 1;
    const bars = MEMBER_ORDER.filter((m) => run.stats.damageByMember[m] > 0)
      .sort((a, b) => run.stats.damageByMember[b] - run.stats.damageByMember[a])
      .map((m) => {
        const v = run.stats.damageByMember[m];
        return `<div class="dmg-bar" style="--mc:${BAND[m].colorCss}"><span>${BAND[m].name}</span><span class="bar"><i style="width:${Math.max(2, (v / total) * 100)}%"></i></span><span class="n">${Math.round((v / total) * 100)}%</span></div>`;
      })
      .join('');
    const ups = run.stats.upgradesChosen.map((u) => UPGRADES[u].name).join(', ') || '—';
    const reason = win
      ? run.stage.text.win
      : run.defeatReason === 'time'
        ? run.stage.text.loseTime
        : run.stage.text.loseHealth;
    const { winSmall, loseBig, newBest } = run.stage.text;
    const el = this.screen(
      'results dim',
      `<div class="big">${win ? `FALSE PROPHET<small>${esc(winSmall)}</small>` : `${esc(loseBig[0])}<small>${esc(loseBig[1])}</small>`}</div>
       ${win && isBest ? `<div class="new-best">${esc(newBest)}</div>` : ''}
       <div class="reason">${reason}</div>
       <dl class="stats">
         ${win ? `<dt>TIME REMAINING</dt><dd>${formatClock(run.timeRemaining)}</dd>` : `<dt>SURVIVED</dt><dd>${formatClock(run.elapsed)}</dd>`}
         <dt>VENUE</dt><dd>${esc(run.stage.name)}</dd>
         <dt>STARTING MEMBER</dt><dd style="color:${starter.colorCss}">${starter.name}</dd>
         <dt>BANDMATES RESCUED</dt><dd>${run.stats.rescueOrder.length} / 4</dd>
         <dt>ENEMIES DESTROYED</dt><dd>${run.stats.kills}</dd>
         <dt>BREAKDOWNS</dt><dd>${run.stats.breakdowns}</dd>
         <dt>GEAR</dt><dd style="font-size:calc(var(--u)*12);max-width:calc(var(--u)*240);text-align:right">${esc(ups)}</dd>
         <div class="dmg-bars">${bars}</div>
       </dl>
       <div class="btn-row" style="margin-top:calc(var(--u)*8)">
         <button class="plate big" data-act="again" style="font-size:calc(var(--u)*40);min-width:calc(var(--u)*260)">${win ? 'PLAY AGAIN' : 'TRY AGAIN'}</button>
       </div>
       <button class="plate small" data-act="menu">MAIN MENU</button>`,
    );
    el.style.setProperty('--accent', accent);
    this.current = 'results';
    const again = () => {
      App.audio.initialize();
      startRun(run.starter, true, run.stage.id);
    };
    this.click(el.querySelector('[data-act=again]'), again, 'uiConfirm');
    this.click(el.querySelector('[data-act=menu]'), () => goToMenu());
    this.backHandler = () => goToMenu();
    this.focusFirst(el.querySelector('[data-act=again]') as HTMLElement);
    this.keyHandler = (e) => {
      if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) again();
      if (e.key === 'Escape') goToMenu();
    };
  }
}
