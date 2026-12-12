import { Eldritch } from '../../src/lovecraft-ui.js';

// Small field-guide illustrations. The same item keeps its silhouette in a
// pocket, a recipe, a transfer, and the campfire's output.
const drawings = {
  fish: ['#a4cbb7', 'M9 32 Q29 9 46 26 L57 19 L54 33 L57 43 L45 38 Q26 51 9 32 Z',
    'M20 24 Q28 32 20 41 M28 31 Q35 28 43 31 M12 32 L16 32 M30 25 L35 21'],
  smoked: ['#dfa574', 'M8 36 Q25 16 46 27 L56 20 L54 34 L57 43 L45 39 Q24 51 8 36 Z',
    'M18 27 Q24 31 19 41 M28 29 L25 37 M35 28 L32 37 M40 29 L38 35 M23 21 Q19 17 25 12 M34 20 Q30 15 36 10'],
  timber: ['#c49a6b', 'M8 40 L38 14 Q46 10 50 18 L51 22 L20 49 Q10 51 8 40 Z M22 45 L49 22 Q57 18 58 28 L34 51 Q25 57 22 45 Z',
    'M10 38 Q19 35 21 45 M22 43 Q31 39 34 49 M19 34 L42 16 M32 36 L48 23'],
  pelt: ['#d5bf94', 'M13 13 L23 20 L31 15 L39 19 L50 12 L47 28 L54 37 L44 39 L45 50 L33 46 L23 53 L21 42 L10 40 L17 29 Z',
    'M25 24 L23 34 M31 23 L28 39 M37 24 L32 38 M42 27 L37 36'],
  cloak: ['#99bcae', 'M23 22 Q24 7 34 9 Q44 10 43 23 L54 49 Q34 58 10 48 Z',
    'M26 24 Q31 13 39 22 Q34 30 26 24 Z M26 29 L19 46 M38 29 L44 47 M29 28 L34 31 L39 27'],
  smoker: ['#c1a583', 'M14 27 L50 27 L47 51 L17 51 Z M12 25 L32 14 L52 25 Z',
    'M21 32 L43 32 M20 38 L44 38 M21 46 L43 46 M20 52 L18 57 M44 52 L46 57 M29 14 Q36 10 30 7'],
  water: ['#97d2dd', 'M32 7 C28 18 13 31 15 42 C18 61 48 58 50 40 C50 31 39 17 32 7 Z',
    'M22 34 Q17 44 28 49 M32 15 L36 22'],
  warmth: ['#efb477', 'M33 6 Q39 23 47 24 Q45 31 49 32 Q57 51 34 55 Q9 53 15 35 Q19 25 25 22 Q24 34 30 32 Q37 22 33 6 Z',
    'M32 33 Q26 42 30 48 Q40 50 42 40 M17 56 L49 54'],
};

export function registerCampIcons() {
  for (const [name, [color, silhouette, detail]] of Object.entries(drawings)) {
    Eldritch.registerIcon('camp-' + name, (g, w, h) => {
      g.save();
      g.scale(w / 64, h / 64);
      const wash = g.createLinearGradient(0, 0, 64, 64);
      wash.addColorStop(0, '#344744'); wash.addColorStop(1, '#101c20');
      g.fillStyle = wash; g.fillRect(0, 0, 64, 64);
      g.lineWidth = 2; g.lineJoin = 'round'; g.lineCap = 'round';
      const shape = new Path2D(silhouette);
      g.fillStyle = color; g.fill(shape);
      g.strokeStyle = '#101d20'; g.stroke(shape);
      g.stroke(new Path2D(detail));
      g.restore();
    });
  }
}
