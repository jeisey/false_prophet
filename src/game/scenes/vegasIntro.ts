/** Level 2's intro panels: the bus, the road, the hole in the road. */
import Phaser from 'phaser';
import { App } from '../../app';
import { BAND, MEMBER_ORDER } from '../../data/band';
import { MUSICIAN_FRAME } from '../art/characters';
import { FONT, img, INV_RES, particles, setFrame, txt } from '../sceneUtil';
import { layout } from '../Layout';
import type { SfxName } from '../../audio/sfxBank';

export interface IntroStageArt {
  build(panel: number): void;
  update(panel: number, t: number, dt: number): void;
}

export class VegasIntro implements IntroStageArt {
  private hero: Phaser.GameObjects.Image | null = null;
  private bus: Phaser.GameObjects.Image | null = null;
  private busY = 0;
  private portal: Phaser.GameObjects.Image | null = null;
  private dashes: Phaser.GameObjects.Graphics | null = null;
  private roadside: Phaser.GameObjects.Image[] = [];

  constructor(
    private scene: Phaser.Scene,
    private layer: Phaser.GameObjects.Container,
    private flash: Phaser.GameObjects.Rectangle,
    private sfx: (name: SfxName, volume: number) => void,
  ) {}

  build(i: number): void {
    this.hero = this.bus = this.portal = this.dashes = null;
    this.roadside = [];
    if (i === 0 || i === 1) this.highway(i);
    else if (i === 2) this.eyeInTheRoad();
    else if (i === 3) this.fall();
    else if (i === 4) this.jackpot();
    else this.wake();
  }

  private sky(top: number, bottom: number): void {
    const { W, H } = layout.state;
    const g = this.scene.add.graphics();
    g.fillGradientStyle(top, top, bottom, bottom, 1);
    g.fillRect(0, 0, W, H);
    for (let k = 0; k < 90; k++) {
      g.fillStyle(0xefe4cc, Math.random() * 0.7 + 0.1);
      g.fillCircle(Math.random() * W, Math.random() * H * 0.45, Math.random() * 1.3 + 0.3);
    }
    this.layer.add(g);
  }

  /** The Strip, seen from too far away: a smear of light with towers in it. */
  private skyline(y: number, alpha = 1): void {
    const { scene } = this;
    const { W } = layout.state;
    const glow = img(scene, W * 0.62, y, 'fx_glow').setTint(0xff3ad0).setBlendMode(Phaser.BlendModes.ADD).setScale(14 * INV_RES, 5 * INV_RES).setAlpha(0.55 * alpha);
    const g = scene.add.graphics();
    const r = new Phaser.Math.RandomDataGenerator(['strip']);
    for (let k = 0; k < 26; k++) {
      const x = W * 0.2 + k * W * 0.031;
      const h = r.between(16, 74) * (1 - Math.abs(k - 13) / 18);
      g.fillStyle(0x120a20, 1).fillRect(x, y - h, 13, h + 2);
      for (let q = 0; q < h / 9; q++) g.fillStyle([0xffcf3a, 0xff3ad0, 0x2fe6ff][r.between(0, 2)], 0.85 * alpha).fillRect(x + r.between(1, 9), y - h + q * 8 + 3, 3, 2);
    }
    // the beam everyone can see from space
    g.fillStyle(0xfff0d0, 0.09).fillTriangle(W * 0.6, y - 50, W * 0.5, 0, W * 0.72, 0);
    this.layer.add([glow, g]);
  }

  private highway(i: number): void {
    const { scene } = this;
    const { W, H } = layout.state;
    this.sky(0x150a30, 0x3a1238);
    const horizon = H * 0.5;
    this.skyline(horizon);
    const land = scene.add.graphics();
    land.fillStyle(0x1b1020, 1).fillRect(0, horizon, W, H - horizon);
    land.fillStyle(0x2a1830, 1);
    for (let k = 0; k < 9; k++) land.fillTriangle(k * 80 - 60, horizon + 2, k * 80, horizon - 14 - (k % 3) * 12, k * 80 + 70, horizon + 2);
    land.fillStyle(0x0c0a12, 1).fillRect(0, H * 0.6, W, 92);
    land.fillStyle(0x6a5a50, 0.6).fillRect(0, H * 0.6, W, 3).fillRect(0, H * 0.6 + 89, W, 3);
    this.layer.add(land);
    this.dashes = scene.add.graphics();
    this.layer.add(this.dashes);
    for (let k = 0; k < 4; k++) {
      const p = img(scene, (k / 4) * (W + 200), H * 0.6 + 4, k % 2 ? 'd_pole_0' : 'd_cactus_1').setOrigin(0.5, 1).setScale(1.1 * INV_RES).setTint(0x8a7a9a);
      this.roadside.push(p);
      this.layer.add(p);
    }
    const scale = i === 0 ? 1.15 : 2.5;
    this.busY = H * 0.6 + 62;
    this.bus = img(scene, i === 0 ? -120 : W * 0.5, this.busY, 'lm_bus_side').setOrigin(0.5, 0.94).setScale(scale * INV_RES);
    const beam = scene.add.graphics();
    this.layer.add([beam, this.bus]);
    if (i === 0) scene.tweens.add({ targets: this.bus, x: W * 0.62, duration: 3300, ease: 'Sine.easeOut' });
    else {
      // five people being loud in a hearse
      MEMBER_ORDER.forEach((id, k) => {
        const e = particles(scene, W * 0.5 - 120 + k * 52, this.busY - 74, 'fx_note', {
          speedX: { min: -190, max: -90 },
          speedY: { min: -120, max: -40 },
          lifespan: 1300,
          scale: { start: 0.7, end: 0.1 },
          alpha: { start: 1, end: 0 },
          tint: App.look(id).fx,
          frequency: 260 + k * 40,
        });
        this.layer.add(e);
      });
      const sign = txt(scene, W * 0.5, H * 0.24, 'FALSE PROPHET\nTONIGHT — THE GOLDEN COFFIN', { fontFamily: FONT.display, fontSize: '34px', color: '#ff7ae0', align: 'center', stroke: '#12060f', strokeThickness: 8 }).setOrigin(0.5);
      this.layer.add(sign);
      scene.tweens.add({ targets: sign, alpha: 0.55, yoyo: true, repeat: -1, duration: 210 });
    }
  }

  /** From the driver's seat: the vanishing point blinks. */
  private eyeInTheRoad(): void {
    const { scene } = this;
    const { W, H } = layout.state;
    this.sky(0x1a0f2e, 0x4a1030);
    const horizon = H * 0.36;
    this.skyline(horizon, 0.6);
    const g = scene.add.graphics();
    g.fillStyle(0x1b1020, 1).fillRect(0, horizon, W, H - horizon);
    g.fillStyle(0x0c0a12, 1).fillPoints([{ x: W * 0.47, y: horizon }, { x: W * 0.53, y: horizon }, { x: W * 1.15, y: H }, { x: -W * 0.15, y: H }], true);
    g.fillStyle(0xd8b04a, 0.8);
    for (let k = 1; k < 7; k++) {
      const y0 = horizon + (H - horizon) * Math.pow(k / 7, 2.2);
      const y1 = horizon + (H - horizon) * Math.pow((k + 0.45) / 7, 2.2);
      const w = 1 + k * 2.2;
      g.fillPoints([{ x: W / 2 - w, y: y0 }, { x: W / 2 + w, y: y0 }, { x: W / 2 + w * 1.2, y: y1 }, { x: W / 2 - w * 1.2, y: y1 }], true);
    }
    this.layer.add(g);
    const y = H * 0.56;
    const glow = img(scene, W / 2, y, 'fx_glow').setTint(0xff2a4a).setBlendMode(Phaser.BlendModes.ADD).setScale(9 * INV_RES, 0.2 * INV_RES).setAlpha(0.8);
    // full-size shapes opened from a slit, so the outline keeps its weight
    const hole = scene.add.ellipse(W / 2, y, 330, 130, 0x05020a, 1).setStrokeStyle(6, 0xff3ad0).setScale(1, 0.03);
    this.portal = img(scene, W / 2, y, 'lm_portal').setScale(1.7 * INV_RES, 0.02 * INV_RES).setTint(0xff9ae8);
    const pupil = scene.add.ellipse(W / 2, y, 30, 112, 0xff2a4a, 1).setScale(1, 0.03);
    this.layer.add([glow, hole, this.portal, pupil]);
    scene.tweens.add({ targets: hole, scaleY: 1, delay: 700, duration: 1100, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: this.portal, scaleY: 0.66 * INV_RES, delay: 700, duration: 1100, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: pupil, scaleY: 1, delay: 800, duration: 1100, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: glow, scaleY: 5 * INV_RES, delay: 700, duration: 1100 });
    for (const s of [-1, 1]) {
      const beam = scene.add.graphics();
      beam.fillStyle(0xfff0b0, 0.1).fillTriangle(W / 2 + s * 130, H, W / 2 + s * 20, y, W / 2 + s * 170, y);
      this.layer.add(beam);
    }
  }

  private fall(): void {
    const { scene } = this;
    const { W, H } = layout.state;
    this.sky(0x2a0a3a, 0x05030a);
    const cy = H * 0.42;
    for (let k = 0; k < 5; k++) {
      const ring = img(scene, W / 2, cy, 'lm_portal').setScale((6 - k) * 0.95 * INV_RES).setTint([0xff3ad0, 0x2fe6ff, 0xffcf3a][k % 3]).setAlpha(0.65).setBlendMode(Phaser.BlendModes.ADD);
      this.layer.add(ring);
      scene.tweens.add({ targets: ring, angle: k % 2 ? 360 : -360, scale: ring.scale * 1.7, duration: 3200 });
    }
    for (const key of ['p_card', 'p_chip', 'p_coin', 'fx_note']) {
      this.layer.add(
        particles(scene, W / 2, cy, key, {
          speed: { min: 140, max: 460 },
          lifespan: 1300,
          scale: { start: 0.4, end: 2.2 },
          rotate: { min: 0, max: 360 },
          frequency: 95,
        }),
      );
    }
    this.bus = img(scene, W / 2, cy, 'lm_bus_side').setScale(2.1 * INV_RES);
    this.busY = cy;
    this.layer.add(this.bus);
    scene.tweens.add({ targets: this.bus, angle: 540, scale: 0.7 * INV_RES, duration: 3200, ease: 'Quad.easeIn' });
  }

  private jackpot(): void {
    const { scene } = this;
    const { W, H } = layout.state;
    this.sky(0x0a0a1e, 0x05030a);
    const cy = H * 0.4;
    const calm = App.store.settings;
    this.flash.setAlpha(calm.reducedFlash ? 0.35 : 1);
    scene.tweens.add({ targets: this.flash, alpha: 0, duration: 900 });
    if (!calm.reducedShake) scene.cameras.main.shake(700, 0.02);
    App.haptic('heavy');
    const box = scene.add.graphics();
    box.fillStyle(0xf6ecd4, 1).fillRoundedRect(W / 2 - 170, cy + 80, 340, 120, 12);
    box.lineStyle(8, 0xe0aa3a, 1).strokeRoundedRect(W / 2 - 170, cy + 80, 340, 120, 12);
    this.layer.add(box);
    for (let k = 0; k < 3; k++) {
      const sev = txt(scene, W / 2 + (k - 1) * 110, cy + 140, '7', { fontFamily: FONT.display, fontSize: '96px', color: '#d8142c', stroke: '#2a0408', strokeThickness: 6 }).setOrigin(0.5).setAlpha(0);
      this.layer.add(sev);
      scene.tweens.add({ targets: sev, alpha: 1, delay: 120 + k * 200, duration: 60 });
      scene.time.delayedCall(120 + k * 200, () => this.sfx('tick', 0.6));
    }
    const word = txt(scene, W / 2, cy - 30, 'JACKPOT.', { fontFamily: FONT.display, fontSize: '104px', color: '#ffcf3a', stroke: '#07060a', strokeThickness: 10 }).setOrigin(0.5).setScale(3).setAngle(-7);
    this.layer.add(word);
    scene.tweens.add({ targets: word, scale: 1, duration: 260, ease: 'Back.easeOut' });
    for (const key of ['p_coin', 'p_chip', 'fx_shard']) {
      const spill = particles(scene, W / 2, cy + 80, key, {
        speed: { min: 220, max: 640 },
        lifespan: 1700,
        gravityY: 700,
        scale: { min: 0.8, max: 2 },
        rotate: { min: 0, max: 360 },
        emitting: false,
      });
      spill.explode(24);
      this.layer.add(spill);
    }
    scene.time.delayedCall(80, () => this.sfx('crash', 0.8));
  }

  private wake(): void {
    const { scene } = this;
    const { W, H } = layout.state;
    this.sky(0x1a0f3a, 0x4a1a3a);
    const horizon = H * 0.52;
    const g = scene.add.graphics();
    // two moons: this is not quite Nevada
    g.fillStyle(0xe8dcc4, 1).fillCircle(W * 0.76, H * 0.16, 34);
    g.fillStyle(0xff7ae0, 0.9).fillCircle(W * 0.62, H * 0.11, 13);
    g.fillStyle(0x2a1430, 1);
    for (let k = 0; k < 6; k++) g.fillRect(k * W * 0.19 - 20, horizon - 40 - (k % 3) * 22, W * 0.13, 90);
    g.fillStyle(0x3a2036, 1).fillRect(0, horizon, W, H - horizon);
    g.fillStyle(0x4a2a42, 1).fillEllipse(W * 0.2, horizon + 26, W * 0.9, 60).fillEllipse(W * 0.86, horizon + 60, W * 0.8, 70);
    this.layer.add(g);
    const casino = img(scene, W * 0.82, horizon + 12, 'lm_casino').setOrigin(0.5, 0.95).setScale(0.36 * INV_RES).setAlpha(0.85);
    const wreck = img(scene, W * 0.27, H * 0.62, 'lm_bus').setOrigin(0.5, 0.9).setScale(0.72 * INV_RES);
    const fire = img(scene, W * 0.4, H * 0.6, 'fx_glow').setTint(0xff6a1f).setBlendMode(Phaser.BlendModes.ADD).setScale(3 * INV_RES).setAlpha(0.5);
    this.layer.add([casino, wreck, fire]);
    scene.tweens.add({ targets: fire, alpha: 0.25, yoyo: true, repeat: -1, duration: 210 });
    const starter = App.run?.starter ?? 'lead';
    const look = App.look(starter);
    const glow = img(scene, W / 2, H * 0.66, 'fx_glow').setTint(look.fx).setBlendMode(Phaser.BlendModes.ADD).setScale(5 * INV_RES).setAlpha(0);
    this.hero = img(scene, W / 2, H * 0.74, look.sprite('idle0')).setOrigin(MUSICIAN_FRAME.originX, MUSICIAN_FRAME.originY).setScale(3 * INV_RES).setAlpha(0);
    const bubble = txt(scene, W / 2 + 10, H * 0.74 - 290, BAND[starter].vegasWakeLine, {
      fontFamily: FONT.brush,
      fontSize: '30px',
      color: '#07060a',
      backgroundColor: '#efe4cc',
      padding: { x: 18, y: 10 },
      align: 'center',
      wordWrap: { width: W - 110 },
    }).setOrigin(0.5).setAlpha(0);
    const name = txt(scene, W / 2, H * 0.86, `${BAND[starter].name} — ${BAND[starter].role}`, { fontFamily: FONT.ui, fontStyle: '700', fontSize: '20px', color: BAND[starter].colorCss }).setOrigin(0.5);
    this.layer.add([glow, this.hero, bubble, name]);
    scene.tweens.add({ targets: this.hero, alpha: 1, duration: 600 });
    scene.tweens.add({ targets: glow, alpha: 0.7, duration: 1200, yoyo: true, repeat: -1 });
    scene.tweens.add({ targets: bubble, alpha: 1, delay: 900, duration: 200 });
  }

  update(panel: number, t: number, dt: number): void {
    const { W, H } = layout.state;
    if (panel <= 1 && this.dashes) {
      const speed = panel === 0 ? 420 : 760;
      const off = (t * speed) % 90;
      this.dashes.clear().fillStyle(0xd8b04a, 0.85);
      for (let x = -90; x < W + 90; x += 90) this.dashes.fillRect(x - off, H * 0.6 + 43, 46, 5);
      for (const p of this.roadside) {
        p.x -= speed * 0.7 * dt;
        if (p.x < -100) p.x += W + 260;
      }
      if (this.bus) this.bus.y = this.busY + Math.abs(Math.sin(t * 14)) * -3;
    }
    if (this.portal) this.portal.rotation = Math.sin(t * 5) * 0.03;
    if (panel === 3 && this.bus) this.bus.x = W / 2 + Math.sin(t * 9) * 20;
    if (this.hero) setFrame(this.hero, App.look(App.run?.starter ?? 'lead').sprite(Math.floor(t / 0.42) % 2 ? 'idle1' : 'idle0'));
  }
}
