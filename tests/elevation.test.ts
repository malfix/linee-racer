import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ELEVATION_HELP, ELEVATION_LABEL, ELEVATION_STYLES, isElevationStyle, showsHiddenRoad } from '../src/render/elevation';
import { DEFAULT_SETUP } from '../src/setup';
import { Track } from '../src/track/track';
import { CIRCUITS } from '../src/track/circuits';
import { buildTrackModel } from '../src/render/trackModel';

describe('elevation styles (ASSETTO → RILIEVO)', () => {
  it('every style has a label and a help text; the default is a valid style', () => {
    for (const s of ELEVATION_STYLES) {
      expect(ELEVATION_LABEL[s]).toBeTruthy();
      expect(ELEVATION_HELP[s]).toBeTruthy();
    }
    expect(isElevationStyle(DEFAULT_SETUP.elevation)).toBe(true);
    expect(isElevationStyle('bogus')).toBe(false);
    expect(isElevationStyle(null)).toBe(false);
  });

  it('the hidden-road pass is added only by the x-ray styles', () => {
    const track = new Track(CIRCUITS.find((c) => c.key === 'spielberg')!.data);
    const ghosts = (style: (typeof ELEVATION_STYLES)[number]) => {
      let n = 0;
      buildTrackModel(track, style).traverse((o) => {
        if (o instanceof THREE.LineSegments && o.renderOrder === 10) n++;
      });
      return n;
    };
    for (const s of ELEVATION_STYLES) expect(ghosts(s)).toBe(showsHiddenRoad(s) ? 1 : 0);
  });
});
