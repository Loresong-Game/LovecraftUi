// One deterministic simulation for the instruments and the save menu.
import {
  ArcGauge, BigTimer, Button, COLORS, ResourceBar, SegmentedBar,
  SegmentedControl, SpeedControl, StarRating, UINode, attachBadge,
} from '../../src/lovecraft-ui.js';
import { line, instrumented } from './round.js';

export function freshVoyage(difficulty = 'Fair', level = 1) {
  return { difficulty, level, hull: 6, kits: 2, distance: 0, energy: 80, elapsed: 0,
    pace: 'Cruise', running: false, result: '', stars: 0 };
}

export function validVoyage(s) {
  return !!s && ['Fair', 'Merciful', 'Merciless'].includes(s.difficulty)
    && ['Drift', 'Cruise', 'Sprint'].includes(s.pace)
    && typeof s.running === 'boolean' && ['', 'safe', 'wreck', 'late'].includes(s.result)
    && [['level', 1, 12], ['hull', 0, 6], ['kits', 0, 2], ['distance', 0, 900],
      ['energy', 0, 100], ['elapsed', 0, 130], ['stars', 0, 3]]
      .every(([key, min, max]) => Number.isInteger(s[key]) && s[key] >= min && s[key] <= max);
}

export function crossing(engine, state, save = () => {}) {
  const view = new UINode({ name: 'crossing' });
  view.setSize(632, 386);
  const limit = { Fair: 100, Merciful: 120, Merciless: 88 }[state.difficulty] - state.level + 1;
  const add = (node, x, y) => { node.setPos(x, y); view.add(node); return node; };
  const label = (s, x, y) => add(line(s, 14, COLORS.accent), x, y);
  const title = add(line('', 19, COLORS.bone, { weight: 'bold' }), 14, 6);
  const timer = add(new BigTimer({ seconds: limit, size: 28, running: false, warnAt: 25, urgentAt: 10 }), 516, 4);
  const progress = add(new SegmentedBar({ max: 900, segments: 18, width: 596, height: 20 }), 14, 42);
  const energy = add(new ArcGauge({ radius: 49, max: 100, value: state.energy, label: 'ENERGY' }), 16, 80);
  const hullLabel = label('Hull', 142, 88);
  const hull = add(new SegmentedBar({ max: 6, segments: 6, width: 204, height: 22 }), 142, 114);
  const stars = add(new StarRating({ max: 3, value: 0, disabled: true }), 142, 151);
  label('Hull rating', 226, 154);
  label('Metres left', 376, 88);
  label('Repair kits', 510, 88);
  const stores = add(new ResourceBar({ chips: [
    { icon: 'book', value: 900, width: 118 }, { icon: 'leafs', value: 2, width: 94 },
  ], gap: 14 }), 376, 113);
  const next = label('', 376, 155);
  const velocity = label('', 14, 188);
  label('Time controls', 376, 188);
  const rates = { Drift: [5, 5], Cruise: [12, -1], Sprint: [19, -6] };
  for (const [i, [, change]] of Object.values(rates).entries()) {
    const n = add(line((change > 0 ? '+' : '−') + Math.abs(change) + ' energy/s', 13, COLORS.bone), 0, 247);
    n.setPos(14 + i * 111 + Math.round((111 - n.w) / 2), 247);
  }
  const pace = add(new SegmentedControl({ width: 335, value: state.pace, options: ['Drift', 'Cruise', 'Sprint'],
    onChange: v => { state.pace = v; refresh(); } }), 14, 211);
  const speed = add(SpeedControl({ width: 230, onChange: value => {
    if (state.result) return;
    state.running = value > 0;
    refresh();
    save(state);
  } }), 376, 211);
  const guidance = add(line('', 15, COLORS.bone, { maxWidth: 598, multiline: true, lineHeight: 20 }), 14, 272);
  let acc = 0, feedback = '', until = -1;
  function report(message) { feedback = message; until = state.elapsed + 4; }
  const sail = add(new Button('Set sail', { minWidth: 152, onClick: () => {
    if (state.result) {
      Object.assign(state, freshVoyage(state.difficulty, state.level));
      acc = 0;
      until = -1;
      speed.setValue(1);
      pace.setValue(state.pace);
    } else {
      state.running = !state.running;
      if (!speed.value) speed.setValue(1);
    }
    refresh();
    save(state);
  } }), 14, 334);
  const repair = add(new Button('Repair +2', { minWidth: 160, onClick: () => {
    if (state.result || state.hull === 6 || !state.kits) return;
    state.hull = Math.min(6, state.hull + 2);
    state.kits--;
    report('Hull repaired. You have ' + state.kits + (state.kits === 1 ? ' kit left.' : ' kits left.'));
    refresh();
    save(state);
  } }), 184, 334);
  const warning = attachBadge(repair);
  const mode = label('', 376, 345);
  const forecast = () => 15 - state.elapsed % 15;
  const rating = () => state.hull >= 5 ? 3 : state.hull >= 3 ? 2 : 1;
  function refresh() {
    const ended = !!state.result;
    const wave = forecast() <= 5;
    const drifting = state.pace === 'Drift';
    title.setText(({ safe: 'You reached the lighthouse!', late: 'Time ran out', wreck: 'Your boat sank' })[state.result] ??
      'Reach the lighthouse     ' + state.distance + ' / 900 m');
    velocity.setText('Boat speed    ' + rates[state.pace][0] + ' m/s');
    timer.setValue(Math.max(0, limit - state.elapsed));
    progress.setValue(state.distance, { animate: false });
    energy.setValue(state.energy, { animate: false });
    hull.setValue(state.hull, { animate: false });
    hullLabel.setText('Hull    ' + state.hull + ' / 6');
    stars.setValue(ended ? state.stars : rating());
    stores.chips[0].setValue(900 - state.distance);
    stores.chips[1].setValue(state.kits);
    next.setText(ended ? 'Voyage complete' : 'Next wave in ' + forecast() + ' s');
    next.setColor(wave && !ended ? COLORS.quest : COLORS.accent);
    mode.setText(ended ? 'Final rating   ' + state.stars + ' / 3' : state.running ? (wave ? drifting ? 'Protected from the wave' : 'Switch to Drift now!' : 'Sailing   ·   ' + state.pace) :
      state.elapsed ? 'Paused' : 'Route ' + state.level + '    ·    ' + state.difficulty);
    sail.setText(ended ? 'Replay' : state.running ? 'Pause' : state.elapsed ? 'Resume' : 'Set sail');
    sail.setPrimary(!state.running);
    repair.setDisabled(ended || !state.kits || state.hull >= 6);
    repair.setPrimary(state.hull <= 4 && !wave && state.running);
    pace.setDisabled(ended);
    speed.setDisabled(ended || !state.running && !state.elapsed);
    warning.setCount(!ended && state.hull <= 3 && state.kits ? state.kits : 0);
    guidance.setColor(!ended && wave && !drifting ? COLORS.quest : COLORS.bone);
    guidance.setText(ended ? state.distance + ' m in ' + state.elapsed + ' seconds. ' +
      (state.result === 'safe' ? 'Keep at least 5 hull points to earn three stars.' : state.result === 'late' ? 'Sprint between waves to go faster.' : 'Choose Drift before each wave to protect your hull.') :
      !state.running && !state.elapsed ? 'Set sail to start the clock. Switch to Drift before each wave to protect your boat.' :
      !state.running ? 'Resume when ready. Choose Drift before the next wave to avoid damage.' :
      wave ? drifting ? 'Hold Drift until the wave passes. Then switch to Cruise.' : 'Choose Drift before the wave hits or lose 2 hull points.' :
      state.elapsed < until ? feedback :
      drifting ? 'Drift restores energy. Switch to Cruise or Sprint to reach the lighthouse in time.' :
      state.energy < 10 ? 'Choose Drift to restore energy.' :
      'Sprint to go faster. Choose Drift before the next wave to avoid damage.');
  }
  function step(dt) {
    if (!state.running || state.result || !speed.value) return;
    acc += dt * speed.value;
    while (acc >= 1 && !state.result) {
      acc--;
      if (state.energy < (state.pace === 'Sprint' ? 6 : 1)) pace.setValue('Drift', { silent: false });
      const [metres, change] = rates[state.pace];
      state.distance = Math.min(900, state.distance + metres);
      state.energy = Math.min(100, state.energy + change);
      state.elapsed++;
      if (state.elapsed % 15 === 0) {
        if (state.pace === 'Drift') report('Wave avoided! Switch back to Cruise to make up time.');
        else {
          state.hull = Math.max(0, state.hull - 2);
          report('Wave hit! You lost 2 hull points. ' + (state.kits ? 'Repair your boat below.' : 'Drift through the next wave.'));
        }
      }
      state.result = !state.hull ? 'wreck' : state.distance >= 900 ? 'safe' : state.elapsed >= limit ? 'late' : '';
      if (state.result) {
        state.running = false;
        state.stars = state.result === 'safe' ? rating() : 0;
      }
      refresh();
      if (state.result || state.elapsed % 5 === 0) save(state);
    }
  }
  if (!instrumented) {
    const off = engine.ticker.add(dt => { if (!document.hidden && !view.paused && view.visibleInTree()) step(dt); });
    view.on('dispose', off);
  }
  refresh();
  return Object.assign(view, { state, step, speed, pace, guidance, velocity, sail, repair, warning, timer, energy, stars, progress });
}
