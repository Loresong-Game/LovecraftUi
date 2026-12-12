// Procedural stonework painters: every frame/control texture LovecraftUI uses.
// All drawing happens once at init into 2x canvases via the TextureRegistry.
// Deterministic (seeded RNG) so the masonry is identical every load.

import { seededRandom } from './texgen.js';
import { COLORS, socketInsetRaw } from './theme.js';

export function shade(hex, amt) {
  // amt in [-1, 1]: negative darkens, positive lightens
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// Inlaid basalt and brass. All relief is drawn at the live registry density.
// Detail stays within fixed slices. Across stretching edges only the perpendicular
// gradient varies, so lips and hairlines stay sharp at every aspect ratio.
const tau = Math.PI * 2;
function ramp(g, h, colors) {
  const grad = g.createLinearGradient(0, 0, 0, h);
  colors.forEach((color, i) => grad.addColorStop(i / (colors.length - 1), color));
  return grad;
}
function metal(g, h) {
  return ramp(g, h, [COLORS.brass, COLORS.brassShadow, COLORS.brassShadow, COLORS.brass, COLORS.brassShadow]);
}

function path(g, coords) {
  g.beginPath();
  g.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) g.lineTo(coords[i], coords[i + 1]);
}
function line(g, color, width, ...points) {
  path(g, points);
  g.lineWidth = width;
  g.strokeStyle = color;
  g.stroke();
}
function lozenge(g, x, y, r, color, v = r) {
  path(g, [x, y - v, x + r, y, x, y + v, x - r, y]);
  g.fillStyle = color;
  g.fill();
}
function disc(g, x, y, r, color, width = 0) {
  g.beginPath();
  g.arc(x, y, r, 0, tau);
  if (width) {
    g.strokeStyle = color; g.lineWidth = width; g.stroke();
  } else {
    g.fillStyle = color; g.fill();
  }
}

function rim(g, w, h, inset, cut, color, width = 1) {
  const a = inset, b = w - a, c = h - a;
  path(g, [a + cut, a, b - cut, a, b, a + cut, b, c - cut,
    b - cut, c, a + cut, c, a, c - cut, a, a + cut]);
  g.closePath();
  if (width) {
    g.lineWidth = width; g.strokeStyle = color; g.stroke();
  } else {
    g.fillStyle = color; g.fill();
  }
}

function corners(g, w, h, draw) {
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate(i & 1 ? w : 0, i & 2 ? h : 0);
    g.scale(i & 1 ? -1 : 1, i & 2 ? -1 : 1);
    draw();
    g.restore();
  }
}

// A brass strap, engraved with the point of a compass.
function strap(g, length, ink) {
  line(g, ink, 1, length, 3.5, 6, 3.5, 3.5, 6, 3.5, length);
  path(g, [4, 4, length - 1, 4, 7, 5.5, 4, length - 1]);
  g.fillStyle = ink; g.fill();
  lozenge(g, 6, 6, 1.4, COLORS.voidBlack);
  lozenge(g, 6, 6, .75, COLORS.brassLight);
}

function panel(g, w, h) {
  rim(g, w, h, 0, 4, COLORS.panelFill, 0);
  rim(g, w, h, 1, 3, ramp(g, h, ['rgba(142,202,204,.065)', 'rgba(0,0,0,.13)']), 0);
  rim(g, w, h, .5, 4, ramp(g, h, [COLORS.stoneHi, COLORS.border, COLORS.borderLight]));
  rim(g, w, h, 1.5, 3, COLORS.panel);
  corners(g, w, h, () => line(g, COLORS.brass, 1, 6, 1.5, 4.5, 1.5, 1.5, 4.5, 1.5, 6));
}

function tablet(g, w, h) {
  rim(g, w, h, 0, 3, COLORS.abyss0, 0);
  rim(g, w, h, 1, 2, ramp(g, h, [COLORS.stoneMid, COLORS.abyss1, COLORS.stoneDark]), 0);
  rim(g, w, h, 3, 4, ramp(g, h, [COLORS.abyss2, COLORS.abyss1, COLORS.abyss1]), 0);
  rim(g, w, h, .5, 3, metal(g, h));
  rim(g, w, h, 4.5, 4, COLORS.divider);
  const rng = seededRandom(127);
  corners(g, w, h, () => {
    strap(g, 15, COLORS.brass);
    line(g, COLORS.brassShadow, 1, 16, 5.5, 11, 5.5, 5.5, 11, 5.5, 16);
    lozenge(g, 9.5, 9.5, 2, COLORS.brassLight);
    for (let i = 0; i < 28; i++) {
      g.fillStyle = i % 2 ? COLORS.accentFaint : COLORS.panel;
      g.fillRect(2 + rng() * 12, 1 + rng() * 3, .55, .55);
    }
  });
}

function lintel(g, w, h) {
  g.fillStyle = ramp(g, h, [COLORS.stoneMid, COLORS.stoneDark, COLORS.abyss2]);
  g.fillRect(0, 0, w, h);
  const light = g.createLinearGradient(0, 0, w, 0);
  light.addColorStop(0, COLORS.abyss2);
  light.addColorStop(.5, COLORS.mossDark);
  light.addColorStop(1, COLORS.abyss2);
  g.globalAlpha = .42; g.fillStyle = light; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
  line(g, COLORS.border, 1, 0, .5, w, .5);
  line(g, COLORS.brassShadow, 1, 0, h - 1.5, w, h - 1.5);
  line(g, COLORS.voidBlack, 1, 0, h - .5, w, h - .5);
  lozenge(g, 5, h * .5, 2, COLORS.brass, 5);
}

function control(glyph, hover) {
  return (g, w, h) => {
    const ink = hover ? (glyph === 'close' ? COLORS.negative : COLORS.accent) : COLORS.bone;
    if (hover) {
      rim(g, w, h, 2, 4, COLORS.panel, 0);
      rim(g, w, h, 2.5, 4, ink);
    }
    g.lineJoin = 'round';
    if (glyph === 'min') line(g, ink, 1.5, 9, 18, 19, 18);
    if (glyph === 'max') {
      g.strokeStyle = ink; g.lineWidth = 1.3; g.strokeRect(9.5, 9.5, 9, 9);
      line(g, ink, 1, 10, 11.5, 18, 11.5);
    }
    if (glyph === 'close') {
      line(g, ink, 1.6, 9, 9, 19, 19);
      line(g, ink, 1.6, 19, 9, 9, 19);
    }
  };
}

// A selected choice is a light enamel inlay. Its bezel stays fixed as the
// nine-slice center stretches, even on the narrow speed keys.
function selectedButton(g, w, h, state) {
  const down = state === 'selectedPressed', hover = state === 'selectedHover';
  const off = state === 'selectedDisabled';
  const enamel = off ? COLORS.stoneHi : COLORS.accent;
  const face = ramp(g, h, down ? [COLORS.verdigris, enamel, enamel]
    : [hover ? COLORS.textBright : shade(enamel, .45), hover ? shade(enamel, .35) : enamel, shade(enamel, -.18)]);
  rim(g, w, h, 0, 6, COLORS.voidBlack, 0);
  rim(g, w, h, 1.5, 5, enamel);
  rim(g, w, h, 3, 4, face, 0);
  line(g, down ? COLORS.moss : COLORS.textBright, 1, 8, 3.5, w - 8, 3.5);
  line(g, COLORS.moss, 1, 8, h - 3.5, w - 8, h - 3.5);
  corners(g, w, h, () => {
    path(g, [5, 10, 5, 7, 7, 5, 10, 5]);
    g.fillStyle = COLORS.mossDark;
    g.fill();
  });
}

function button(state) {
  return (g, w, h) => {
    if (state.startsWith('selected')) return selectedButton(g, w, h, state);
    const hover = state === 'hover', down = state === 'pressed', off = state === 'disabled';
    if (down) {
      rim(g, w, h, .5, 6, COLORS.voidBlack, 0);
      rim(g, w, h, 1.5, 5, ramp(g, h, [COLORS.brassShadow, COLORS.brass, COLORS.brassLight]));
      rim(g, w, h, 3, 4, ramp(g, h, [COLORS.abyss0, COLORS.mossDark, COLORS.moss]), 0);
      line(g, COLORS.accentBorder, 1, 8, h - 3.5, w - 8, h - 3.5);
      return;
    }
    const top = hover ? COLORS.verdigris : off ? COLORS.divider : COLORS.stoneMid;
    const face = off ? COLORS.abyss1 : hover ? COLORS.moss : COLORS.mossDark;
    const edge = off ? COLORS.border : hover ? COLORS.accent : metal(g, h);
    rim(g, w, h, .5, 6, COLORS.voidBlack, 0);
    rim(g, w, h, 1, 6, ramp(g, h, [top, face, COLORS.stoneDark]), 0);
    rim(g, w, h, 1.5, 5, edge);
    rim(g, w, h, 3.5, 4, off ? COLORS.panel : COLORS.accentFaint);
    if (off) return;
    corners(g, w, h, () => {
      const inlay = hover ? COLORS.brassLight : COLORS.brass;
      line(g, inlay, 1, 17, 3.5, 8, 3.5, 3.5, 8);
      line(g, COLORS.panelDeep, 1, 13, 5.5, 9, 5.5, 5.5, 9);
      lozenge(g, 8, 8, 1.5, inlay);
    });
    // Engraved light along the bevel and shadow beneath the lip.
    line(g, COLORS.accentBorder, 1, 9, 4.5, w - 9, 4.5);
    line(g, COLORS.panelDeep, 2, 9, h - 5, w - 9, h - 5);
  };
}
function field(state) {
  return (g, w, h) => {
    const edge = state === 'focus' ? COLORS.accent : state === 'hover' ? COLORS.brass : COLORS.borderLight;
    rim(g, w, h, 0, 4, ramp(g, h, [COLORS.voidBlack, COLORS.abyss1, COLORS.stoneDark]), 0);
    rim(g, w, h, .5, 4, edge);
    rim(g, w, h, 1.5, 3, COLORS.panelDeep);
    corners(g, w, h, () => line(g, edge, 1, 7, 2.5, 5, 2.5, 2.5, 5, 2.5, 7));
    if (state !== 'normal') line(g, edge, 1, 7, h - 2.5, w - 7, h - 2.5);
  };
}

function socket(state) {
  return (g, w, h) => {
    const hi = state === 'owned' || state === 'maxed', sealed = state === 'locked';
    const color = state === 'maxed' ? COLORS.talentGold : hi ? COLORS.accent
      : state === 'available' || state === 'slot' ? COLORS.brass : sealed ? COLORS.border : COLORS.borderLight;
    const d = socketInsetRaw(w);
    rim(g, w, h, 0, 6, COLORS.voidBlack, 0);
    rim(g, w, h, 1, 5, ramp(g, h, [hi ? color : COLORS.stoneLight, COLORS.stoneDark, COLORS.stoneMid]), 0);
    rim(g, w, h, 1.5, 5, color, hi ? 2 : 1);
    rim(g, w, h, d, 3, COLORS.abyss1, 0);
    rim(g, w, h, d, 3, COLORS.voidBlack, 1.5);
    if (hi) {
      g.shadowBlur = 6; g.shadowColor = color;
      rim(g, w, h, d, 2, color);
      g.shadowBlur = 0;
    }
    corners(g, w, h, () => {
      line(g, color, 1, 2, 8, 8, 2, 12, 2);
      lozenge(g, 4.5, 4.5, 1.6, hi ? COLORS.bone : color);
    });
    // Empty sockets show an incised four-point star.
    lozenge(g, w/2, h/2, 1, COLORS.divider, w/7);
    lozenge(g, w/2, h/2, w/7, COLORS.divider, 1);
  };
}
function highlight(g, w, h) {
  rim(g, w, h, 1, 6, COLORS.accentFaint, 0);
  g.shadowColor = COLORS.accent; g.shadowBlur = 5;
  rim(g, w, h, 2, 5, COLORS.accent, 2);
  g.shadowBlur = 0;
}

function jewel(g, x, y, r, lit) {
  lozenge(g, x, y, r, COLORS.voidBlack);
  lozenge(g, x, y, r - 1, metal(g, y * 2));
  lozenge(g, x, y, r - 2.5, COLORS.panelDeep);
  const k = r - 4;
  g.shadowColor = COLORS.accent; g.shadowBlur = lit ? 6 : 0;
  lozenge(g, x, y, k, lit ? COLORS.accent : COLORS.verdigris);
  g.shadowBlur = 0;
  path(g, [x, y - k, x, y, x - k, y]);
  g.fillStyle = lit ? COLORS.textBright : COLORS.accent; g.fill();
  path(g, [x, y + k, x, y, x + k, y]);
  g.fillStyle = COLORS.mossDark; g.fill();
}
function tickbox(state, radio) {
  return (g, w, h) => {
    const checked = state.startsWith('checked');
    const hover = state === 'hover' || state === 'checkedHover';
    const press = state === 'pressed' || state === 'checkedPressed';
    const edge = hover ? COLORS.textBright : checked || press ? COLORS.accent : COLORS.stoneHi;
    const fill = press ? COLORS.verdigris : hover ? COLORS.moss : COLORS.abyss0;
    const enamel = ramp(g, h, [hover ? COLORS.textBright : shade(COLORS.accent, .4),
      hover ? shade(COLORS.accent, .45) : COLORS.accent, press ? COLORS.moss : COLORS.verdigris]);
    if (radio) {
      disc(g, 10, 10, 10, COLORS.voidBlack);
      disc(g, 10, 10, 9.5, edge);
      disc(g, 10, 10, checked ? 7.5 : 8, checked ? COLORS.abyss0 : fill);
      if (checked) disc(g, 10, 10, press ? 4 : hover ? 6 : 5.5, enamel);
    } else {
      rim(g, w, h, 1, 4, COLORS.voidBlack, 0);
      rim(g, w, h, 2, 3, checked ? enamel : fill, 0);
      rim(g, w, h, 2.75, 3, edge, 1.5);
      if (checked) {
        g.lineJoin = 'round';
        g.lineCap = 'round';
        if (press) g.translate(0, 1);
        line(g, COLORS.inkParchment, 2.8, 6.5, 12, 10.5, 16, 17.5, 8);
      }
    }
  };
}

function ratingStar(state) {
  return (g, w, h) => {
    const empty = state === 'empty', preview = state === 'preview', disabled = state === 'disabled';
    const color = preview ? COLORS.accent : disabled ? COLORS.brass : COLORS.talentGold;
    const points = [];
    for (let i = 0; i < 10; i++) {
      const a = i * tau / 10, r = i % 2 ? 4.6 : 9.5;
      points.push(w / 2 + Math.sin(a) * r, h / 2 + .5 - Math.cos(a) * r);
    }
    path(g, points);
    g.closePath();
    g.lineJoin = 'round';
    g.fillStyle = empty ? COLORS.abyss1 : disabled ? color : ramp(g, h, [COLORS.textBright, color, shade(color, -.18)]);
    g.fill();
    g.lineWidth = empty ? 1.4 : 1;
    g.strokeStyle = empty ? COLORS.stoneHi : color;
    g.stroke();
  };
}

// Both orientations share the same grooves. Rotate a vertical thumb into its lane.
function scrollPainter(horizontal, state) {
  return (g, w, h) => {
    g.save();
    if (horizontal) { g.translate(w, 0); g.rotate(Math.PI / 2); [w,h] = [h,w]; }
    if (!state) {
      g.fillStyle = COLORS.abyss1; g.fillRect(0, 0, w, h);
      g.fillStyle = COLORS.divider; g.fillRect(w / 2 - 1, 0, 2, h);
    } else {
      const ink = state === 'hover' ? COLORS.accent : state === 'pressed' ? COLORS.brassLight : COLORS.stoneHi;
      g.fillStyle = ink; g.fillRect(3, 4, w - 6, h - 8);
      g.fillStyle = COLORS.panel; g.fillRect(4, 5, w - 8, h - 10);
      for (const y of [4, h - 4]) lozenge(g, w / 2, y, 3, ink, 4);
    }
    g.restore();
  };
}

function bezel(g, w, h) {
  const r = w / 2, map = w > 100;
  const d = map ? 12 : 4;
  const metalEdge = metal(g, h);
  g.translate(r, r);
  disc(g, 0, 0, r - d/2, COLORS.voidBlack, d);
  disc(g, 0, 0, r - d/2, metalEdge, d - 1.5);
  disc(g, 0, 0, r - d/2, COLORS.stoneDark, map ? 8 : 1);
  const count = map ? 96 : 16;
  for (let i = 0; i < count; i++) {
    g.rotate(tau / count);
    const major = i % (count / 4) === 0;
    if (major) {
      lozenge(g, 0, r - d/2, map ? 5 : 2, COLORS.brassLight, map ? 6 : 2);
      lozenge(g, 0, r - d/2, map ? 3 : 1, COLORS.moss, map ? 4 : 1);
    } else if (map) line(g, i % 4 ? COLORS.borderLight : COLORS.brass, 1, 0, r - 3, 0, r - (i % 4 ? 6 : 9));
  }
}

// Narrow engraved bezel around the glass. Its inner lip overlaps the
// projected sphere by one pixel at the standard 88px diameter.
function globeRing(g, w, h) {
  const r = w / 2;
  const lip = ramp(g, h, [COLORS.brassLight, COLORS.brassShadow, COLORS.brass, COLORS.brassShadow, COLORS.brassLight]);
  g.translate(r, r);
  disc(g, 0, 0, 45, COLORS.voidBlack, 6);
  disc(g, 0, 0, 46.5, lip, 1.5);
  disc(g, 0, 0, 43.5, lip, 1);
  for (let i = 0; i < 48; i++) {
    if (i % 12 === 0) {
      lozenge(g, 0, 44.5, 5, COLORS.voidBlack, 3.5);
      lozenge(g, 0, 44.5, 4, COLORS.brass, 3);
      lozenge(g, 0, 44.5, 2, COLORS.brassLight, 1.5);
    } else if (i % 6 === 0) disc(g, 0, 45, 1.4, COLORS.brassLight);
    else line(g, COLORS.brassShadow, 1, 0, 44, 0, 46);
    g.rotate(tau / 48);
  }
}

// ---------- registration entry ----------
export function generateCoreArt(reg) {
  reg.makeFrame('window.frame', 128, 128, 16, tablet);
  reg.makeFrame('window.header', 128, 28, { t: 0, r: 8, b: 0, l: 8 }, lintel);
  for (const kind of ['min', 'max', 'close']) {
    reg.make(`window.btn.${kind}`, 28, 28, control(kind, false));
    reg.make(`window.btn.${kind}.hover`, 28, 28, control(kind, true));
  }
  for (const s of ['normal', 'hover', 'pressed', 'disabled', 'selected', 'selectedHover', 'selectedPressed', 'selectedDisabled']) {
    reg.makeFrame(`button.${s}`, 128, 44, { t: 10, r: 20, b: 16, l: 20 }, button(s));
  }
  for (const s of ['normal', 'hover', 'focus']) reg.makeFrame(`field.${s}`, 96, 36, 8, field(s));
  reg.makeFrame('chip.frame', 96, 26, 6, field('normal'));
  reg.make('chip.plate', 26, 26, socket('slot'));
  for (const name of ['tooltip.frame', 'dropdown.frame']) reg.makeFrame(name, 64, 64, 8, (g, w, h) => {
    panel(g, w, h);
    rim(g, w, h, 1.5, 4, metal(g, h));
  });
  reg.makeFrame('panel.dark', 48, 48, 6, panel);
  reg.make('slot.frame', 48, 48, socket('slot'));
  reg.make('cpslot.frame', 44, 44, socket('cp'));
  reg.make('itemslot.frame', 44, 44, socket('item'));
  reg.make('slot.hover', 48, 48, highlight);
  reg.make('cpslot.hover', 44, 44, highlight);
  reg.make('slot.cooldown', 48, 48, (g, w, h) => {
    rim(g, w, h, 4, 4, COLORS.panelDeep, 0);
    disc(g, 24, 24, 16, COLORS.accentBorder, 1);
    disc(g, 24, 24, 14, COLORS.border, 1);
    lozenge(g, 24, 9, 3, COLORS.brass);
  });
  // Rarity is multiplied by the slot's live tint.
  reg.make('itemslot.rarity', 44, 44, (g, w, h) => {
    rim(g, w, h, 2, 4, COLORS.textWhite, 1.5);
    corners(g, w, h, () => lozenge(g, 4, 4, 2, COLORS.textWhite));
  });
  for (const s of ['locked', 'available', 'owned', 'maxed']) reg.make(`graphnode.${s}`, 56, 56, socket(s));
  reg.make('graphnode.hover', 56, 56, highlight);
  reg.make('graphnode.highlight', 56, 56, (g, w, h) => {
    g.shadowColor = COLORS.accentGlow; g.shadowBlur = 6;
    rim(g, w, h, 1, 6, COLORS.accent, 2);
  });

  for (const s of ['normal', 'hover', 'pressed', 'checked', 'checkedHover', 'checkedPressed']) {
    reg.make(`toggle.${s}`, 24, 24, tickbox(s, false));
    reg.make(`radio.${s}`, 20, 20, tickbox(s, true));
  }
  for (const s of ['empty', 'filled', 'preview', 'disabled']) reg.make(`star.${s}`, 22, 22, ratingStar(s));
  reg.makeFrame('slider.track', 128, 20, { t: 0, r: 16, b: 0, l: 16 }, (g, w) => {
    line(g, COLORS.border, 6, 10, 10, w - 10, 10);
    line(g, COLORS.voidBlack, 4, 10, 10, w - 10, 10);
    for (const x of [9, w - 9]) lozenge(g, x, 10, 4, COLORS.brass);
  });
  reg.make('scrollbar.track', 14, 64, scrollPainter(false));
  reg.make('scrollbar.trackH', 64, 14, scrollPainter(true));
  for (const s of ['normal', 'hover', 'pressed']) {
    reg.make(`slider.thumb.${s}`, 24, 24, (g) => jewel(g, 12, 12, s === 'pressed' ? 9 : 12, s !== 'normal'));
    reg.makeFrame(`scrollbar.thumb.${s}`, 12, 40, { t: 8, r: 3, b: 8, l: 3 }, scrollPainter(false, s));
    reg.makeFrame(`scrollbar.thumbH.${s}`, 40, 12, { t: 3, r: 8, b: 3, l: 8 }, scrollPainter(true, s));
  }

  // Resize grips: a knurled stone corner wedge, 24px (STYLE §7 floor), baked
  // once per corner via mirrored transforms. Drawn for the bottom-right; ridges
  // gather into the corner like a worn thumb-rest.
  const gripPainter = (fx, fy) => (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(fx < 0 ? w : 0, fy < 0 ? h : 0);
    ctx.scale(fx, fy);
    for (let i = 0; i < 3; i++) {
      const o = 7 + i * 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(w - 3, h - o - 1); ctx.lineTo(w - o - 1, h - 3); ctx.stroke();
      ctx.strokeStyle = COLORS.stoneHi;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(w - 3, h - o); ctx.lineTo(w - o, h - 3); ctx.stroke();
    }
    ctx.restore();
  };
  reg.make('grip.br', 24, 24, gripPainter(1, 1));
  reg.make('grip.bl', 24, 24, gripPainter(-1, 1));
  reg.make('grip.tr', 24, 24, gripPainter(1, -1));
  reg.make('grip.tl', 24, 24, gripPainter(-1, -1));

  const lip = { t: 4, r: 6, b: 4, l: 6 };
  reg.makeFrame('progress.bg', 96, 32, lip, (g, w, h) => {
    rim(g, w, h, 0, 4, COLORS.abyss0, 0);
    rim(g, w, h, 2, 2, COLORS.abyss2, 0);
  });
  reg.makeFrame('progress.frame', 96, 32, lip, (g, w, h) => {
    rim(g, w, h, .5, 4, metal(g, h));
    rim(g, w, h, 2.5, 1, COLORS.divider);
  });
  reg.make('progress.fill', 128, 24, (g, w, h) => {
    g.fillStyle = ramp(g, h, [COLORS.accent, COLORS.verdigris, COLORS.moss, COLORS.mossDark]);
    g.fillRect(0, 0, w, h);
    const wash = g.createLinearGradient(0, 0, w, 0);
    wash.addColorStop(0, COLORS.panel);
    wash.addColorStop(.88, 'transparent');
    wash.addColorStop(1, COLORS.accentGlow);
    g.fillStyle = wash; g.fillRect(0, 0, w, h);
    line(g, COLORS.accent, 1, w - .5, 0, w - .5, h);
  });
  reg.make('taskbar.bg', 8, 50, (g, w, h) => {
    g.fillStyle = ramp(g, h, [COLORS.stoneDark, COLORS.abyss1]);
    g.fillRect(0, 0, w, h);
    line(g, COLORS.brassShadow, 1, 0, .5, w, .5);
  });
  reg.makeFrame('taskbar.item', 64, 34, 8, field('normal'));
  reg.makeFrame('taskbar.item.hover', 64, 34, 8, field('focus'));
  reg.makeFrame('table.header', 96, 36, { t: 0, r: 8, b: 0, l: 8 }, lintel);
  for (const s of ['row', 'rowAlt', 'rowHover']) {
    reg.make(`table.${s}`, 128, 32, (g, w, h) => {
      g.fillStyle = s === 'rowHover' ? COLORS.moss : s === 'rowAlt' ? COLORS.stoneDark : COLORS.abyss1;
      g.fillRect(0, 0, w, h);
      line(g, COLORS.dividerDark, 1, 0, h - .5, w, h - .5);
    });
  }
  reg.make('select.arrow', 16, 16, (g) => {
    line(g, COLORS.bone, 1.7, 2, 5, 8, 11, 14, 5);
    lozenge(g, 8, 5, 1.8, COLORS.brass);
  });

  // Coachmark arrows: select.arrow's family, one wedge per pointing
  // direction — the callout aims them at the spotlit rect.
  const tutArrows = {
    up: [[3, 12], [13, 12], [8, 3]],
    down: [[3, 4], [13, 4], [8, 13]],
    left: [[12, 3], [12, 13], [3, 8]],
    right: [[4, 3], [4, 13], [13, 8]],
  };
  for (const [dir, pts] of Object.entries(tutArrows)) {
    reg.make(`tut.arrow.${dir}`, 16, 16, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = COLORS.accent;
      ctx.shadowColor = COLORS.accentGlow; ctx.shadowBlur = 3;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
    });
  }

  reg.make('unitframe.bg', 250, 90, tablet);
  reg.make('avatar.ring', 62, 62, bezel);
  reg.make('globe.ring', 96, 96, globeRing);
  reg.make('level.badge', 26, 26, (g, w, h) => {
    disc(g, 13, 13, 12, COLORS.abyss1);
    disc(g, 13, 13, 11, metal(g, h), 1.5);
    disc(g, 13, 13, 9, COLORS.divider, 1);
  });
  reg.make('minimap.frame', 200, 200, bezel);
  reg.make('minimap.btn', 28, 28, panel);
  reg.make('minimap.zone', 160, 26, panel);

  // Cursors
  reg.makeCursor('claw', 26, 28, 2, 2, (ctx) => {
    // bone-pale pointer with a claw hook
    ctx.fillStyle = '#0a0d0b';
    ctx.strokeStyle = '#0a0d0b';
    ctx.lineWidth = 3; ctx.lineJoin = 'round';
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(2, 2); ctx.lineTo(2, 20); ctx.lineTo(7.5, 15.5);
      ctx.quadraticCurveTo(9, 20, 12, 23);
      ctx.quadraticCurveTo(11, 17.5, 12.5, 15);
      ctx.lineTo(18, 15);
      ctx.closePath();
    };
    path(); ctx.stroke();
    ctx.fillStyle = COLORS.bone;
    path(); ctx.fill();
    ctx.fillStyle = COLORS.accent;
    ctx.beginPath(); ctx.arc(5.4, 6.6, 1.2, 0, Math.PI * 2); ctx.fill();
  });

  // keyboard/gamepad focus ring: verdigris double line, hollow center
  reg.makeFrame('focus.ring', 24, 24, 7, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.shadowColor = COLORS.accentGlow;
    ctx.shadowBlur = 4;
    roundRect(ctx, 2, 2, w - 4, h - 4, 6); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = COLORS.accentFaint;
    ctx.lineWidth = 1;
    roundRect(ctx, 4.5, 4.5, w - 9, h - 9, 4.5); ctx.stroke();
  });
}

// rounded-rect path helper (no fill/stroke)
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
