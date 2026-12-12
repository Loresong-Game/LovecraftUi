import { Eldritch, ImageNode, UINode } from '../../src/lovecraft-ui.js';

// Use the same release as the module that requested the illustration.
export function illustrationURL(path) {
  const url = new URL('../../assets/' + path + '.webp', import.meta.url);
  const revision = new URL(import.meta.url).searchParams.get('v');
  if (revision) url.searchParams.set('v', revision);
  return url.href;
}

const plates = new Map();
export function loadPlate(name) {
  if (!plates.has(name)) {
    const img = new Image();
    img.src = illustrationURL('game/' + name);
    plates.set(name, img.decode().then(() => img, () => null));
  }
  return plates.get(name);
}

export function printsReady() {
  return Promise.all(plates.values());
}

// Replace the existing portrait in place so dialogue turns and unit frames
// keep their original texture handles and procedural first paint.
export function portraitPrint(engine, name, plate, centerX, centerY, span) {
  loadPlate(plate).then(image => {
    if (!image || engine !== Eldritch.engine) return;
    const side = Math.min(image.width, image.height) * span;
    const x = Math.max(0, Math.min(image.width - side, image.width * centerX - side / 2));
    const y = Math.max(0, Math.min(image.height - side, image.height * centerY - side / 2));
    engine.textures.make(name, 56, 56, (g, w, h) => {
      g.save();
      g.beginPath();
      g.arc(w / 2, h / 2, w / 2 - 1, 0, Math.PI * 2);
      g.clip();
      g.drawImage(image, x, y, side, side, 0, 0, w, h);
      g.restore();
    });
    engine.requestRender();
  });
}

// The prints share a three-column contact sheet. Keep the original registry
// names so a changing portrait still follows the unit's own state.
export async function partyPrints(engine, names) {
  const image = await loadPlate('company');
  if (!image || engine !== Eldritch.engine) return;
  names.forEach((name, i) => {
    if (!name) return;
    const side = image.width / 3;
    engine.textures.make('portrait.' + name, 56, 56, (g, w, h) => {
      g.save();
      g.beginPath();
      g.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
      g.clip();
      g.drawImage(image, i % 3 * side, Math.floor(i / 3) * side, side, side, 0, 0, w, h);
      g.restore();
    });
  });
  engine.requestRender();
}

export async function equipmentPrint(engine) {
  const image = await loadPlate('wardrobe');
  if (!image || engine !== Eldritch.engine) return;
  engine.textures.make('doll.character', 120, 200, (g, w, h) => {
    g.drawImage(image, 0, 0, w, h);
  });
  engine.requestRender();
}

// Attach the optional print to the same redraw path as the seeded scene.
export function scenePrint(owner, name) {
  const print = { image: null };
  loadPlate(name).then(image => {
    if (!image || owner.disposed) return;
    print.image = image;
    owner.invalidateLayout();
  });
  return print;
}

export function drawPrint(g, image, w, h, { pan = 0, zoom = 1, night = 0, dim = 0 } = {}) {
  const scale = Math.max(w / image.width, h / image.height) * zoom;
  const dw = image.width * scale, dh = image.height * scale;
  g.drawImage(image, (w - dw) * (0.5 + pan * 0.5), (h - dh) * 0.5, dw, dh);
  if (night > 0) {
    g.fillStyle = 'rgba(4,17,39,' + night + ')';
    g.fillRect(0, 0, w, h);
  }
  if (dim > 0) {
    g.fillStyle = 'rgba(9,22,24,' + dim + ')';
    g.fillRect(0, 0, w, h);
  }
  // Grade the world under the instruments, keeping the middle in daylight.
  const shade = g.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(4,12,15,.84)');
  shade.addColorStop(.24, 'rgba(6,15,18,.12)');
  shade.addColorStop(.55, 'rgba(6,15,18,.03)');
  shade.addColorStop(.84, 'rgba(5,13,16,.69)');
  shade.addColorStop(1, 'rgba(5,13,16,.95)');
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
}

// A chartmaker's work surface also serves as the fast first paint.
function drawDesk(g, w, h) {
  const wash = g.createRadialGradient(w * .54, h * .35, 4, w * .5, h * .5, w * .72);
  wash.addColorStop(0, '#354b45'); wash.addColorStop(.6, '#16282d'); wash.addColorStop(1, '#091317');
  g.fillStyle = wash; g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w * .72, h * .43);
  g.strokeStyle = 'rgba(196,184,132,.2)';
  const r = h * .32;
  for (const k of [.88, .92, 1]) {
    g.beginPath(); g.arc(0, 0, k * r, 0, Math.PI * 2); g.stroke();
  }
  for (let n = 0; n < 120; n++) {
    g.beginPath(); g.moveTo(0, r); g.lineTo(0, r * (n % 10 === 0 ? .88 : .97)); g.stroke();
    g.rotate(Math.PI / 60);
  }
  g.restore();
}

export function deskScene(engine, name, dim = .34) {
  const root = new UINode({ name: 'illustrated-desk' });
  const canvas = document.createElement('canvas');
  const art = new ImageNode({ canvas });
  const print = scenePrint(root, name);
  let lastImage;
  root.add(art);
  root.onLayout = () => {
    const w = Math.max(2, engine.width), h = Math.max(2, engine.height);
    if (canvas.width === w && canvas.height === h && lastImage === print.image) return;
    canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d');
    if (print.image) drawPrint(g, print.image, w, h, { dim });
    else drawDesk(g, w, h);
    art.setRect(0, 0, w, h);
    art.refresh();
    lastImage = print.image;
  };
  engine.layers.background.add(root);
  return root;
}

export function creaturePortrait(index, fallbackTexture) {
  const node = new ImageNode({ texture: fallbackTexture, fit: 'contain' });
  loadPlate(index === 3 ? 'salt-colossus' : 'bestiary').then(image => {
    if (!image || node.disposed) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const cell = index === 3 ? image.width : image.width / 3;
    const x = index === 3 ? 0 : index * cell;
    canvas.getContext('2d').drawImage(image, x, 0, cell, image.height, 0, 0, 320, 320);
    node.setSource(canvas);
  });
  return node;
}
