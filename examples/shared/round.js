// Small, self-contained scenes. The model stays on the example page, so the
// same actions can be driven by pointer, keyboard or the deterministic suite.
import { Button, COLORS, FONTS, METRICS, NineSliceNode, TextNode, UINode } from '../../src/lovecraft-ui.js';

const params = new URLSearchParams(location.search);
export const instrumented = ['assert', 'freeze', 'audit', 'torture', 'resize'].some(k => params.has(k));

export function clock(engine, update) {
  if (instrumented) return;
  const off = engine.ticker.add(dt => { if (!document.hidden) update(dt); });
  engine.addDisposer(off);
}

export function line(text, size = 14, color = COLORS.text, extra = {}) {
  return new TextNode(text, { font: FONTS.body, color, size, shadow: METRICS.textShadow, ...extra });
}

export function plate(engine, width, height, name = 'panel') {
  const panel = new UINode({ name });
  const frame = new NineSliceNode(engine.textures.frame('panel.dark'));
  panel.setSize(width, height);
  panel.add(frame);
  frame.setRect(0, 0, width, height);
  return panel;
}

// A permanent result remains readable after notifications leave the screen.
// Opening a fresh round is always a deliberate gesture.
export function objective(engine, width, restart) {
  const panel = plate(engine, width, 86, 'objective');
  const title = line('', 16, COLORS.accent, { weight: 'bold', maxWidth: width - 32 });
  const detail = line('', 14, COLORS.bone, { maxWidth: width - 32, multiline: true, lineHeight: 18 });
  const retry = new Button('Replay', { primary: true, minWidth: 104, onClick: () => {
    if (!retry.visible) return;
    retry.visible = false;
    restart();
  } });
  title.setPos(16, 10);
  detail.setPos(16, 35);
  retry.setPos(width - retry.w - 14, 34);
  retry.visible = false;
  panel.add(title, detail, retry);
  panel.set = (name, hint, done = false) => {
    if (retry.visible !== done) retry.visible = done;
    detail.setMaxWidth(width - 32 - (done ? retry.w + 10 : 0));
    title.setText(name);
    detail.setText(hint);
    title.setColor(done ? COLORS.quest : COLORS.accent);
  };
  panel.retry = retry;
  return panel;
}

export async function verifyPage(name, engine, test, settle) {
  const errors = window.__errs;
  if (!params.has('assert')) {
    if (params.has('freeze')) await settle(engine);
    document.title = errors.length ? name + ' BOOT FAIL ' + errors[0] : name + ' READY';
    return;
  }
  const failures = [];
  let count = 0;
  const ok = (label, value) => { count++; if (!value) failures.push(label); };
  try {
    await settle(engine);
    await test(ok);
  } catch (err) { failures.push(String(err)); }
  failures.push(...errors);
  window.__failures = failures;
  document.title = name + ' ASSERT ' + (failures.length ? 'FAIL ' + failures.join(' / ') : 'PASS ' + count + '/' + count);
}
