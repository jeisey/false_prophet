import { describe, expect, it } from 'vitest';
import type { Vec } from '../src/data/map';
import { VEGAS_MAP } from '../src/data/vegas';
import { buildPath, nearestOnPath, pointOnPath, rollSlot, sectorColor } from '../src/game/systems/vegasMath';

describe('ghost traffic follows the road', () => {
  const road = buildPath([[0, 0], [100, 0], [100, 100]] as Vec[]);

  it('measures length and walks corners', () => {
    expect(road.length).toBe(200);
    expect(pointOnPath(road, 50)).toMatchObject({ x: 50, y: 0, angle: 0 });
    const p = pointOnPath(road, 150);
    expect(p.x).toBeCloseTo(100);
    expect(p.y).toBeCloseTo(50);
    expect(p.angle).toBeCloseTo(Math.PI / 2);
  });

  it('clamps past either end and offsets the lane to the right of travel', () => {
    expect(pointOnPath(road, -10)).toMatchObject({ x: 0, y: 0 });
    expect(pointOnPath(road, 999).y).toBeCloseTo(100);
    expect(pointOnPath(road, 50, 20).y).toBeCloseTo(20);
  });

  it('finds the nearest stretch of road', () => {
    const n = nearestOnPath(road, 130, 40);
    expect(n.s).toBeCloseTo(140);
    expect(n.dist).toBeCloseTo(30);
  });

  it('the start crossroads is within reach of both highways', () => {
    for (const r of VEGAS_MAP.roads) {
      expect(nearestOnPath(buildPath(r.pts), VEGAS_MAP.start.x, VEGAS_MAP.start.y).dist).toBeLessThan(600);
    }
  });
});

describe('slot shrines', () => {
  const share = (hp: number, want: string) => {
    let n = 0;
    for (let i = 0; i < 1000; i++) if (rollSlot((i + 0.5) / 1000, hp) === want) n++;
    return n / 1000;
  };

  it('can land on every result', () => {
    for (const r of ['cherries', 'sevens', 'bells', 'skulls']) expect(share(1, r)).toBeGreaterThan(0.1);
  });

  it('heals more often when the band is hurt, and ambushes less', () => {
    expect(share(0.2, 'cherries')).toBeGreaterThan(share(1, 'cherries'));
    expect(share(0.2, 'skulls')).toBeLessThan(share(1, 'skulls'));
  });
});

describe('the Pit Boss wheel', () => {
  it('alternates colors around the table', () => {
    const at = (deg: number) => sectorColor(Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180), 0, 8);
    expect([10, 55, 100, 145, 190, 235, 280, 325].map(at)).toEqual(['red', 'black', 'red', 'black', 'red', 'black', 'red', 'black']);
  });

  it('turns with the offset, and always leaves half the floor safe', () => {
    expect(sectorColor(1, 0.01, 0, 8)).toBe('red');
    expect(sectorColor(1, 0.01, Math.PI / 4, 8)).toBe('black');
    for (const sectors of [8, 10]) {
      let red = 0;
      for (let i = 0; i < 720; i++) if (sectorColor(Math.cos(i / 114.6), Math.sin(i / 114.6), 1.234, sectors) === 'red') red++;
      expect(red / 720).toBeCloseTo(0.5, 1);
    }
  });
});
