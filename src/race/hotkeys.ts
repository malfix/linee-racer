import type { Hud } from '../hud';
import { Input, STICK_EXPONENT, setStickExponent } from '../input';
import { DIFFS, TYRES } from '../physics/car';
import { reapplyDriverTyres } from '../drivers';
import { arcadeTyres } from '../arcade';
import type { ChaseCamera } from '../render/chaseCamera';
import { IDEAL_LINE_LABEL, nextIdealLine } from '../render/idealLineRules';
import type { Aids } from './aids';
import type { SessionControl } from './sessionControl';
import type { Sound } from './sound';
import type { Stage } from './stage';
import type { RaceState, Say } from './state';
import type { World } from './world';

/** the keys of a driving frame (src/menu/controls.ts lists them for the player) */
export function createHotkeys(deps: {
  world: World;
  stage: Stage;
  state: RaceState;
  aids: Aids;
  control: SessionControl;
  sound: Sound;
  input: Input;
  hud: Hud;
  chase: ChaseCamera;
  say: Say;
  pause: () => void;
}): () => void {
  const { state, aids, control, input, hud, chase, say, pause } = deps;
  const { audio, music } = deps.sound;
  const { stage } = deps;
  const { car, driver, idealLine } = deps.world;
  const { aidAuto, tyreAt } = aids;

  let bloomOn = true;

  return function hotkeys(): void {
    if (input.consume('Escape')) pause();
    if (input.consume('KeyR')) control.resetToTrack();
    if (input.consume('KeyF')) { state.ghostVisible = !state.ghostVisible; say(`ghost ${state.ghostVisible ? 'on' : 'off'}`, 'key'); }
    if (input.consume('KeyN') && !state.championship && !state.daily && !state.lesson) control.nextTrack(); // a championship round is on its own circuit
    if (input.consume('KeyC')) say(`camera: ${chase.cycle()}`, 'key');
    if (input.consume('KeyT')) hud.toggleTelemetry();
    if (input.consume('KeyI')) {
      idealLine.mode = nextIdealLine(idealLine.mode);
      say(`traiettoria ideale: ${IDEAL_LINE_LABEL[idealLine.mode].toLowerCase()}`, 'key');
    }
    const stop = state.field?.player.service;
    // (always an answer: a key that does nothing teaches nothing)
    if (input.consume('KeyP') && state.field && !state.finish) {
      const { service, player } = state.field;
      if (!stop || !service) say('senza soste: vedi regole di gara', 'key');
      else if (stop.phase !== 'pista') { /* already in the lane */ }
      else if (!stop.wanted && !service.canStop(player)) say('troppo tardi per la sosta: si arriva al traguardo', 'key');
      else {
        stop.wanted = !stop.wanted;
        say(stop.wanted ? 'sosta chiesta: ai box alla fine del giro' : 'sosta annullata', 'key');
      }
    }
    if (input.consume('KeyB')) { bloomOn = !bloomOn; stage.setGlow(bloomOn); say(`glow ${bloomOn ? 'on' : 'off'}`, 'key'); }
    if (music && input.consume('KeyJ')) say(`musica: ${music.next()}`, 'key');
    if (input.consume('KeyM')) { const m = audio.toggleMute(); music?.setMuted(m); say(m ? 'audio muto' : 'audio on', 'key'); }
    if (input.consume('KeyE') && car.manual && !car.shiftUp()) say('marcia massima', 'key');
    if (input.consume('KeyQ') && car.manual && !car.shiftDown()) say(car.gear === 1 ? 'retro solo da fermo' : 'fuori giri: scalata rifiutata', 'key');
    if (input.consume('Digit1')) { aidAuto.tc = false; car.assists.tc = !car.assists.tc; say(`TC ${car.assists.tc ? 'on' : 'off'}`, 'key'); }
    if (input.consume('Digit2')) { aidAuto.abs = false; car.assists.abs = !car.assists.abs; say(`ABS ${car.assists.abs ? 'on' : 'off'}`, 'key'); }
    if (input.consume('KeyL')) {
      const next = DIFFS[(DIFFS.indexOf(car.p.diff) + 1) % DIFFS.length];
      car.setDiff(next);
      say(`differenziale ${next}`, 'key');
    }
    if (input.consume('KeyK')) {
      const curves = [1.0, 1.4, 1.8, 2.2];
      const next = curves[(curves.indexOf(STICK_EXPONENT) + 1) % curves.length];
      setStickExponent(next);
      say(`curva stick ${next.toFixed(1)}${next === 1 ? ' (lineare)' : ''}`, 'key');
    }
    if (input.consume('KeyG')) {
      // (where the weather turns there are the tyres for the rain too, after the others)
      const wets = stop && state.field!.weather ? 1 : 0;
      aids.tyreIndex = aids.tyreIndex + 1 >= TYRES.length + wets ? -1 : aids.tyreIndex + 1;
      if (stop && state.field!.service!.changes) {
        // tyres are changed at the box: this is the set for the next stop
        stop.next = aids.tyreIndex === TYRES.length ? stop.wets : tyreAt(aids.tyreIndex);
        say(`alla prossima sosta: gomme ${stop.next.name}`, 'key');
        return;
      }
      car.setTyres(tyreAt(aids.tyreIndex));
      reapplyDriverTyres(car, driver);
      if (car.drift) car.p = arcadeTyres(car.p);
      say(`gomme ${tyreAt(aids.tyreIndex).name}`, 'key');
    }
    if (input.consume('Digit3')) { aids.steerAssist = !aids.steerAssist; say(`sterzo assistito ${aids.steerAssist ? 'on' : 'off'}`, 'key'); }
  };
}
