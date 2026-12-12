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
  const title = add(line('', 20, COLORS.bone, { weight: 'bold' }), 14, 6);
  const timer = add(new BigTimer({ seconds: limit, size: 28, running: false, warnAt: 25, urgentAt: 10 }), 516, 4);
  const progress = add(new SegmentedBar({ max: 900, segments: 18, width: 596, height: 20 }), 14, 42);
  const energy = add(new ArcGauge({ radius: 49, max: 100, value: state.energy, label: 'ENERGY' }), 16, 80);
  const hullLabel = label('Hull', 142, 88);
  const hull = add(new SegmentedBar({ max: 6, segments: 6, width: 204, height: 22 }), 142, 114);
  const stars = add(new StarRating({ max: 3, value: 0, disabled: true }), 142, 151);
  label('Voyage rating', 226, 154);
  label('Metres left', 376, 88);
  label('Repairs', 510, 88);
  const stores = add(new ResourceBar({ chips: [
    { icon: 'book', value: 900, width: 118 }, { icon: 'leafs', value: 2, width: 94 },
  ], gap: 14 }), 376, 113);
  const next = label('', 376, 155);
  label('Sail trim', 14, 194);
  label('Clock speed', 376, 194);
  const pace = add(new SegmentedControl({ width: 335, value: state.pace, options: ['Drift', 'Cruise', 'Sprint'],
    onChange: v => { state.pace = v; refresh(); } }), 14, 218);
  const speed = add(SpeedControl({ width: 230 }), 376, 218);
  const guidance = add(line('', 15, COLORS.bone, { maxWidth: 598, multiline: true, lineHeight: 20 }), 14, 272);
  let acc = 0;
  const sail = add(new Button('Set sail', { minWidth: 152, onClick: () => {
    if (state.result) {
      Object.assign(state, freshVoyage(state.difficulty, state.level));
      acc = 0;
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
    refresh();
    save(state);
  } }), 184, 334);
  const warning = attachBadge(repair);
  const mode = label('', 380, 345);
  const forecast = () => 15 - state.elapsed % 15;
  const rating = () => state.hull >= 5 ? 3 : state.hull >= 3 ? 2 : 1;
  function refresh() {
    const ended = !!state.result;
    const leg = Math.min(3, Math.floor(state.distance / 300) + 1);
    title.setText(({ safe: 'Safe in harbor', late: 'The fog closed in', wreck: 'Hull breached' })[state.result] ??
      ['The narrows','Devil’s reef','Harbor lights'][leg - 1] + '    ·    Leg ' + leg + ' / 3');
    timer.setValue(Math.max(0, limit - state.elapsed));
    progress.setValue(state.distance, { animate: false });
    energy.setValue(state.energy, { animate: false });
    hull.setValue(state.hull, { animate: false });
    hullLabel.setText('Hull    ' + state.hull + ' / 6');
    stars.setValue(ended ? state.stars : rating());
    stores.chips[0].setValue(900 - state.distance);
    stores.chips[1].setValue(state.kits);
    next.setText(ended ? 'Log complete' : 'Squall in ' + forecast() + ' s');
    mode.setText(state.difficulty + '    ·    Route ' + state.level);
    sail.setText(ended ? 'Replay' : state.running ? 'Pause' : state.elapsed ? 'Resume' : 'Set sail');
    repair.setDisabled(ended || !state.kits || state.hull >= 6);
    warning.setCount(!ended && state.hull <= 3 && state.kits ? state.kits : 0);
    guidance.setText(ended ? state.distance + ' m in ' + state.elapsed + ' seconds. ' +
      (state.result === 'safe' ? 'Finish with five hull points for three stars.' : 'Drift through squalls and sprint on clear water.') :
      !state.running ? 'Reach 900 m before time runs out. Cruise uses 1 energy per second. Drift during squalls to save your hull and regain energy.' :
      forecast() <= 4 ? 'Squall approaching! Choose Drift before impact to avoid losing two hull points.' :
      state.energy < 6 ? 'Energy low. Drift to recover, then cruise or sprint.' :
      'Drift   5 m/s  +5 energy      ·      Cruise   12 m/s  −1      ·      Sprint   19 m/s  −6');
  }
  function step(dt) {
    if (!state.running || state.result || !speed.value) return;
    acc += dt * speed.value;
    while (acc >= 1 && !state.result) {
      acc--;
      if (state.energy < (state.pace === 'Sprint' ? 6 : 1)) pace.setValue('Drift', { silent: false });
      const [metres, change] = { Drift: [5, 5], Cruise: [12, -1], Sprint: [19, -6] }[state.pace];
      state.distance = Math.min(900, state.distance + metres);
      state.energy = Math.min(100, state.energy + change);
      state.elapsed++;
      if (state.elapsed % 15 === 0 && state.pace !== 'Drift') state.hull = Math.max(0, state.hull - 2);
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
  return Object.assign(view, { state, step, speed, pace, sail, repair, warning, timer, energy, stars, progress });
}
