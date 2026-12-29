import * as THREE from 'three';
import type { Track } from '../track/track';
import type { CarModel } from './carModel';
import { floodMap, MAX_BEAMS, sprayAmount, sprayVeil } from './lightRules';
import { beamOff, lit, REFLECTIONS, roadFill, roadMaterial, setBeam, setFloodlights, soakRoad } from './nightLight';
import { CIRCUIT_SCENERY } from './circuitScenery';
import type { QualityLevel } from './quality';
import { Spray, SprayVeil } from './spray';
import { CoverProbe, ROAD_COVERED, ROAD_SURFACE } from './trackModel';
import { FILL } from './vector';
import { cloudSky, Rain, skyHorizon } from './weather';

/**
 * What the night and the rain do to a session's picture, frame by frame:
 *
 *  - night: the headlights of the cars on track light the lines and the
 *    asphalt (src/render/nightLight.ts)
 *  - rain: the drops, the wet road that mirrors the sky and the cars, the
 *    spray behind each car and what it hides from whoever follows
 *
 * It reads only where the car models are, so it is the same thing while
 * driving and in a replay, and it stands still when the time does (dt = 0:
 * the pause, a frozen replay).
 */

/** a car that lights the road and lifts spray */
interface Lit {
  model: CarModel;
  /** rear axle behind the model's origin, and half the rear track (m) */
  back: number;
  half: number;
  /** where it was a frame ago (NaN = not yet seen) */
  x: number;
  z: number;
  /** is it under a tunnel roof: the road is dry there */
  cover: CoverProbe;
}

/** faster than any car: the model was moved, not driven (a restart, a replay looping, a camera cut) */
const JUMP = 140;
/** a wheel this far off the road lifts no water (m) */
const WHEEL_OFF = 0.01;
/** colour of the mist by day (the wet sky's) and at night (what headlights make of it) */
const MIST_NIGHT = new THREE.Color(0.55, 0.56, 0.6);
const MIST_DAY = new THREE.Color(0.74, 0.78, 0.82);

/**
 * At night every material in the scene answers the headlights (unless it
 * shines by itself, or is the black fill). Safe to call again: a material is
 * taken in once. The Atmosphere does it for what a session adds to the scene;
 * the entrance of a race (src/race/entrance.ts) for a track still being built.
 */
export function dressForNight(scene: THREE.Object3D, each?: (o: THREE.Object3D) => void): void {
  scene.traverse((o) => {
    each?.(o);
    if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
    const m = o.material as THREE.Material;
    if (Array.isArray(m) || m === FILL || m.userData.nl || (m as { fog?: boolean }).fog === false) return;
    const how = m.userData.light as { emissive?: boolean; floor?: number; gain?: number } | undefined;
    if (how?.emissive) return;
    if (m instanceof THREE.ShaderMaterial && !m.fragmentShader.includes('#include <fog_fragment>')) return;
    lit(m, { night: true, floor: how?.floor, gain: how?.gain });
  });
}

export class Atmosphere {
  readonly rain: Rain | null;
  private readonly spray: Spray | null;
  private readonly veil: SprayVeil | null;
  private readonly cars: Lit[] = [];
  private readonly reflections: THREE.Object3D[] = [];
  /** the asphalt under the open sky and the one under a roof: how each is drawn, and the flat grey it falls back to */
  private readonly roads: { mesh: THREE.Mesh; lit: THREE.Material | null; flat: THREE.Material }[] = [];
  private readonly rainCover: CoverProbe;
  private readonly beam = new Float32Array(6);
  private camX = NaN;
  private camZ = NaN;
  private windX = 0;
  private windZ = 0;
  private quality: QualityLevel | null = null;
  /** water on the road and rain in the air, 0..1: they change where the weather does (setWeather) */
  private soaked: number;
  private raining: number;
  /** the camera is high above the road: no plume between it and what it looks at */
  above = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly track: Track,
    readonly night: boolean,
    readonly wet: boolean,
    /** the daytime sky (a wet road mirrors it), null where it is black */
    private readonly sky: THREE.Mesh | null,
  ) {
    this.soaked = this.raining = wet ? 1 : 0;
    this.rainCover = new CoverProbe(track);
    // the circuit's floodlights, where it has them (the night races: src/render/circuitScenery.ts)
    // and the lamps of its tunnels, which light the road under them like a row of poles
    const poles: number[] = [];
    if (night) {
      poles.push(...((scene.getObjectByName(CIRCUIT_SCENERY)?.userData.floodlights as number[] | undefined) ?? []));
      const S = track.samples;
      if (track.data.tunnels?.length) for (let i = 0; i < S.length; i += 12) if (track.inTunnel(S[i].s)) poles.push(S[i].x, S[i].z);
    }
    setFloodlights(poles.length ? floodMap(poles) : null);
    this.rain = wet ? new Rain(night) : null;
    const mist = night ? MIST_NIGHT : sky ? MIST_DAY : MIST_DAY.clone().multiplyScalar(0.7);
    this.spray = wet ? new Spray(night, mist) : null;
    this.veil = wet ? new SprayVeil(night ? MIST_NIGHT.clone().multiplyScalar(0.45) : mist) : null;
    if (this.rain) scene.add(this.rain.object);
    if (this.spray) scene.add(this.spray.object, this.spray.mist);
    if (this.veil) scene.add(this.veil.object);

    // the asphalt under the open sky: the pool of the headlights, the mirror of the sky
    // (in a tunnel it is dry; at night the lamps of the tunnel light it)
    for (const [name, rained] of [[ROAD_SURFACE, wet], [ROAD_COVERED, false]] as const) {
      const mesh = scene.getObjectByName(name) as THREE.Mesh | undefined;
      if (!mesh) continue;
      const lit = roadMaterial({ night, wet: rained, sky: sky ? skyHorizon(wet) : undefined }), flat = roadFill({ night, wet: rained });
      mesh.material = lit ?? flat;
      // after everything solid: the stencil it writes then marks exactly where the road shows
      if (rained) mesh.renderOrder = 5;
      this.roads.push({ mesh, lit, flat });
    }
    this.adopt();
  }

  /**
   * The weather as it is now, all 0..1: the rain in the air, the water on the
   * road, the clouds over it. Only for a session built wet, which has what the
   * rain needs; dry, it looks as it would have been built dry.
   */
  setWeather(rain: number, soaked: number, clouds: number): void {
    if (!this.wet) return;
    this.raining = rain;
    this.rain!.strength = rain;
    if (this.sky) cloudSky(this.sky, clouds);
    const [open] = this.roads;
    if (open?.lit) {
      const sky = this.sky ? skyHorizon(false).lerp(skyHorizon(true), clouds) : undefined;
      soakRoad(open.lit as THREE.ShaderMaterial, soaked, { night: this.night, wet: true, sky });
    }
    if (open) open.flat = roadFill({ night: this.night, wet: soaked > 0.5 });
    this.soaked = soaked;
    this.mirror();
    if (this.quality) this.paintRoads(this.quality);
  }

  /** the reflections, as strong as the road is wet */
  private mirror(): void {
    const shown = (this.quality?.mirror ?? true) && this.soaked > 0.05;
    for (const o of this.reflections) {
      o.visible = shown;
      ((o as THREE.LineSegments).material as THREE.Material).opacity = this.soaked;
    }
  }

  private paintRoads(q: QualityLevel): void {
    for (const r of this.roads) r.mesh.material = (q.roadGlow && r.lit) || r.flat;
  }

  /** a car on track: it has headlights, and on a wet road a reflection and a plume */
  addCar(model: CarModel, back: number, half: number): void {
    if (this.wet) model.addReflection(this.night);
    this.cars.push({ model, back, half, x: NaN, z: NaN, cover: new CoverProbe(this.track) });
    this.adopt();
    if (this.quality) this.setQuality(this.quality);
  }

  /**
   * Take in what was added to the scene: at night every material answers the
   * headlights (unless it shines by itself, or is the black fill), and the
   * reflections are listed for the quality steps. Safe to call again.
   */
  adopt(): void {
    this.reflections.length = 0;
    const list = (o: THREE.Object3D): void => { if (o.name === REFLECTIONS) this.reflections.push(o); };
    if (this.night) dressForNight(this.scene, list);
    else this.scene.traverse(list);
  }

  /** shed what the quality step says (src/render/quality.ts) */
  setQuality(q: QualityLevel): void {
    this.quality = q;
    this.mirror();
    if (this.spray) { this.spray.density = q.spray; this.spray.mist.visible = q.spray >= 1; }
    this.paintRoads(q);
  }

  /**
   * Once per drawn frame, after the car models are placed. `dt` = the time
   * that passed in the scene (0 while it stands still); `forward` = it runs
   * forwards (a replay being rewound lifts no new spray).
   */
  frame(dt: number, forward = true): void {
    const cam = this.camera.position;
    if (this.night) {
      for (let k = 0; k < MAX_BEAMS; k++) {
        const c = this.cars[k];
        if (!c || !c.model.root.visible) { beamOff(k); continue; }
        const b = this.beam;
        c.model.beam(b);
        setBeam(k, b[0], b[1], b[2], b[3], b[4], b[5]);
      }
    }
    if (!this.wet) return;
    if (dt <= 0) {
      // time stands still, but the picture may be of another place (back from a replay, the other camera of a frozen one): the rain is there too
      if (cam.x !== this.camX || cam.z !== this.camZ) this.rainAt(0, cam);
      return;
    }

    let veil = 0;
    for (let k = 0; k < this.cars.length; k++) {
      const c = this.cars[k];
      const p = c.model.root.position;
      const vx = (p.x - c.x) / dt, vz = (p.z - c.z) / dt;
      const seen = c.x === c.x; // not NaN
      c.x = p.x; c.z = p.z;
      const speed = Math.hypot(vx, vz);
      if (!seen || speed > JUMP) { if (k === 0 && seen) this.spray!.clear(); continue; }
      if (!c.model.root.visible) continue;
      const h = c.model.root.rotation.y;
      const fx = Math.sin(h), fz = Math.cos(h);
      const y = c.model.groundY;
      const ax = p.x - fx * c.back, az = p.z - fz * c.back;
      const amount = c.cover.at(ax, y + 1, az) ? 0 : this.soaked * sprayAmount(speed, true);
      if (forward && k < 8) this.spray!.emit(k, ax, y, az, vx, vz, fz, -fx, c.half, amount, dt, c.model.gap(2) < WHEEL_OFF, c.model.gap(3) < WHEEL_OFF);
      // what the plume of the cars ahead hides (not the player's own: the camera that follows it is not in the race)
      if (k > 0 && !this.above) {
        const rx = cam.x - ax, rz = cam.z - az;
        veil = Math.max(veil, sprayVeil(-(rx * fx + rz * fz), rx * fz - rz * fx, amount));
      }
    }
    this.spray!.update(dt, this.camera);
    this.veil!.update(this.quality && this.quality.spray < 0.5 ? 0 : veil, dt);

    // the rain streams past at the viewer's own speed: the camera's, eased (a cut from one TV camera to the next is not a speed)
    let cvx = (cam.x - this.camX) / dt, cvz = (cam.z - this.camZ) / dt;
    if (!(this.camX === this.camX) || Math.hypot(cvx, cvz) > JUMP) { cvx = this.windX; cvz = this.windZ; }
    const ease = Math.min(1, dt * 6);
    this.windX += (cvx - this.windX) * ease;
    this.windZ += (cvz - this.windZ) * ease;
    this.rainAt(dt, cam);
  }

  /** the box of rain around the viewer, `dt` seconds later; none under a roof */
  private rainAt(dt: number, cam: THREE.Vector3): void {
    this.camX = cam.x; this.camZ = cam.z;
    const rain = this.rain!;
    rain.update(dt, cam, this.windX, this.windZ);
    rain.object.visible = this.raining > 0 && !this.rainCover.at(cam.x, cam.y, cam.z);
  }

  /**
   * The picture changes to another time and place (a replay begins or ends):
   * the spray in the air, the veil over the view and the wind of the viewer's
   * speed belong to the one that is left.
   */
  cut(): void {
    this.spray?.clear();
    this.veil?.clear();
    for (const c of this.cars) c.x = c.z = NaN;
    this.windX = this.windZ = 0;
  }
}
