import { Button, COLORS, Eldritch, FONTS, METRICS, QuadNode, TextNode, UINode } from '../../src/lovecraft-ui.js';

import { printsReady, deskScene } from './illustration.js';

// The aliases match the lore and hotkeys already used by the games. A missing
// sheet produces a readable engraved initial through the pack's built-in fallback.
const iconIds = {
  book: 'ico-3649', shield: 'ico-0210', sword: 'ico-0513', blindinglight: 'ico-0489',
  arrows: 'ico-0707', leafs: 'ico-0307', deathkiss: 'ico-0394', fireball: 'ico-0017',
  fireball2: 'ico-0078',
};
let iconLoad;
export function loadGameIcons(selection, fallback = 'glyph') {
  const icons = selection.map(icon => typeof icon === 'string' ? { id: iconIds[icon], as: icon } : icon);
  iconLoad = Eldritch.loadIcons({ base: '../assets/game/icons', icons, fallback });
  return iconLoad;
}

// Frozen READY includes the frame presenting decoded artwork and fallback glyphs.
export async function settleGameArt(engine) {
  await Promise.all([iconLoad, printsReady()]);
  engine.requestRender();
  await new Promise(resolve => {
    const off = engine.ticker.add(() => { off(); resolve(); });
  });
}

// Preload both families before measuring any text. Tall display lettering is
// reserved for scene headings. Smaller inscriptions use a wider book face.
const fontReady = Promise.all(['16px "Instrument Serif"', '14px "DM Sans"']
  .map(s => document.fonts.load(s))).then(faces => faces.every(f => f.length > 0), () => false);

export async function initGame(options) {
  const ready = await Promise.race([fontReady, new Promise(resolve => setTimeout(() => resolve(false), 500))]);
  const fonts = ready ? { body: '"DM Sans", "Segoe UI", sans-serif' } : {};
  // Each game has its own opaque painting and a fully painted procedural fallback.
  Eldritch.init({ background: false, ...options, theme: { fonts } });
  const engine = Eldritch.engine;
  hideEmptyTaskbar(engine);
  return engine;
}

export function hideEmptyTaskbar(engine) {
  const bar = Eldritch.taskbar;
  if (!bar) return;
  bar.visible = false;
  engine.bus.on('postlayout', () => { bar.visible = bar.items.length > 0; });
}

export const displayFace = '"Instrument Serif", Georgia, serif';

// Keep a single boot path across the showcase pages. Paint into the same
// scene as the widgets, behind any windows and clear of hit testing.
export async function initShowcase(options, scene, dim, icons = []) {
  const engine = await initGame(options);
  if (scene) deskScene(engine, scene, dim);
  if (icons.length) await loadGameIcons(icons);
  if (new URLSearchParams(location.search).has('freeze')) await settleGameArt(engine);
  return engine;
}

export function caption(text) {
  return new TextNode(text, { font: FONTS.body, size: 13, weight: 'bold',
    color: COLORS.bone, shadow: METRICS.textShadow });
}

// The title identifies the place or activity. The rule marks its extent without
// adding a full window over the world or taking a pointer/focus target.
export function heading(text) {
  const node = new UINode({ name: 'scene-title' });
  const title = new TextNode(text, { font: displayFace, size: 35, color: COLORS.bone, shadow: METRICS.textShadow });
  const rule = new QuadNode({ color: COLORS.quest, opacity: 0.75 });
  const line = new QuadNode({ color: COLORS.bone, opacity: 0.35 });
  const width = Math.ceil(title.w);
  rule.setRect(0, title.h + 3, 28, 2);
  line.setRect(32, title.h + 4, Math.max(1, width - 32), 1);
  node.add(title, rule, line);
  node.setSize(width, title.h + 5);
  return node;
}

// A disclosure only changes presentation. The same live nodes own their data,
// grips, focus stops and clocks before and after each visit.
export function panelButton(label, surface, ...companions) {
  const engine = Eldritch.engine;
  const nodes = [surface, ...companions];
  const button = new Button(label, { minWidth: 96, toggle: true, onChange: show });
  let offEscape = null;
  function show(open) {
    offEscape?.();
    offEscape = null;
    if (open && surface.minimized) surface.restore();
    for (const n of nodes) n.visible = open;
    button.setChecked(open);
    if (open) {
      surface.bringToFront?.();
      offEscape = engine.focus.pushEscape(() => {
        show(false);
        engine.focus.set(button, 'key');
        return true;
      });
    } else if (nodes.some(n => n === engine.focusedNode || n.isAncestorOf(engine.focusedNode))) {
      engine.focus.set(button, engine.focus.source);
    }
  }
  surface.on('close', e => { if (e.target === surface) { e.preventDefault(); show(false); } });
  surface.on('minimize', () => show(false));
  surface.on('restore', () => { if (!button.checked) show(true); });
  button.on('dispose', () => offEscape?.());
  show(false);
  return button;
}
