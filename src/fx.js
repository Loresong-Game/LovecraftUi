// FX layer: abyssal background scene (fog, spores, monoliths), vignette overlay,
// and the volumetric orb shader.
// Accent meshes keep depth testing (self-occlusion) but must stay transparent:true
// so they interleave with UI quads by renderOrder (see layers.js z-slabs).

import * as THREE from 'three';
import { QuadNode, Accent3DNode } from './primitives.js';
import { seededRandom } from './texgen.js';
import { COLORS } from './theme.js';

// ---------------- background ambiance ----------------

function softCircleTexture(size, inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function monolithTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  const rng = seededRandom(313);
  ctx.clearRect(0, 0, 128, 256);
  ctx.fillStyle = 'rgba(6,10,9,0.9)';
  ctx.beginPath();
  ctx.moveTo(38, 256);
  ctx.lineTo(44, 40);
  ctx.lineTo(64, 12);
  ctx.lineTo(86, 44);
  ctx.lineTo(92, 256);
  ctx.closePath();
  ctx.fill();
  // faint rune lights up the face
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = `rgba(111,209,139,${0.12 + rng() * 0.2})`;
    ctx.fillRect(58 + (rng() - 0.5) * 18, 60 + i * 28 + rng() * 10, 3 + rng() * 4, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function initBackground(engine) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
  camera.position.set(0, 0, 30);
  scene.fog = new THREE.Fog(new THREE.Color(COLORS.abyss0), 20, 120);

  // gradient backdrop plane
  const bgTex = (() => {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#0d1826');
    g.addColorStop(0.45, '#0b1016');
    g.addColorStop(1, '#04060a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(400, 220), new THREE.MeshBasicMaterial({ map: bgTex, fog: false }));
  backdrop.position.z = -90;
  scene.add(backdrop);

  // monolith silhouettes at depth
  const monoTex = monolithTexture();
  const monoliths = [];
  const rng = seededRandom(929);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(14 + rng() * 10, 34 + rng() * 26),
      new THREE.MeshBasicMaterial({ map: monoTex, transparent: true, opacity: 0.5 + rng() * 0.4 })
    );
    m.position.set((rng() - 0.5) * 130, -26 + rng() * 16, -70 + i * 8);
    monoliths.push(m);
    scene.add(m);
  }

  // drifting fog planes
  const fogTex = softCircleTexture(256, 'rgba(38,66,54,0.16)', 'rgba(38,66,54,0)');
  const fogPlanes = [];
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(
      new THREE.PlaneGeometry(70 + rng() * 60, 30 + rng() * 22),
      new THREE.MeshBasicMaterial({ map: fogTex, transparent: true, opacity: 0.5, depthWrite: false })
    );
    f.position.set((rng() - 0.5) * 120, -18 + rng() * 30, -40 + i * 9);
    f.userData.speed = 0.4 + rng() * 0.8;
    f.userData.phase = rng() * Math.PI * 2;
    fogPlanes.push(f);
    scene.add(f);
  }

  // spore particles
  const N = 260;
  const pos = new Float32Array(N * 3);
  const seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rng() - 0.5) * 140;
    pos[i * 3 + 1] = (rng() - 0.5) * 70;
    pos[i * 3 + 2] = -60 + rng() * 70;
    seeds[i] = rng() * Math.PI * 2;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const pMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute float aSeed;
      uniform float uTime;
      varying float vA;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.35 + aSeed) * 2.2;
        p.x += cos(uTime * 0.22 + aSeed * 1.7) * 2.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.55 + 0.45 * sin(uTime * 0.9 + aSeed * 3.1);
        vA = tw * clamp(1.0 + mv.z / 90.0, 0.12, 1.0);
        gl_PointSize = (1.6 + 1.3 * sin(aSeed * 9.0)) * (140.0 / -mv.z);
      }`,
    fragmentShader: `
      varying float vA;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float m = smoothstep(0.5, 0.08, length(d));
        gl_FragColor = vec4(0.55, 0.95, 0.7, m * vA * 0.5);
      }`,
  });
  const points = new THREE.Points(pGeo, pMat);
  scene.add(points);

  engine.bgScene = scene;
  engine.bgCamera = camera;
  camera.aspect = engine.width / Math.max(1, engine.height);
  camera.updateProjectionMatrix();
  engine.onBackgroundFrame = (dt, t) => {
    pMat.uniforms.uTime.value = t;
    for (const f of fogPlanes) {
      f.position.x += f.userData.speed * dt;
      if (f.position.x > 90) f.position.x = -90;
      f.material.opacity = 0.35 + 0.2 * Math.sin(t * 0.3 + f.userData.phase);
    }
    camera.position.x = Math.sin(t * 0.05) * 1.6;
    camera.position.y = Math.cos(t * 0.04) * 1.0;
    camera.lookAt(0, 0, -40);
  };

  // These resources live outside the texture registry; free them at engine teardown.
  engine.addDisposer(() => {
    engine.onBackgroundFrame = null;
    engine.bgScene = null;
    engine.bgCamera = null;
    scene.traverse((obj) => {
      obj.geometry?.dispose?.();
      const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
      for (const m of mats) { m.map?.dispose?.(); m.dispose(); }
    });
  });
}

// ---------------- vignette ----------------

export function initVignette(engine) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 130, 256, 256, 365);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.72, 'rgba(2,5,4,0.18)');
  g.addColorStop(1, 'rgba(1,3,2,0.62)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const quad = new QuadNode({ texture: tex });
  quad.name = 'vignette';
  quad.onLayout = function () { this.setRect(0, 0, engine.width, engine.height); };
  engine.layers.vignette.add(quad);
  engine.addDisposer(() => tex.dispose()); // private texture, not registry-owned
  engine._vignette = quad; // SanityFX's runtime handle — the boot discards the return
  return quad;
}

// ---------------- orb (health/sanity globe) ----------------

// Both UI hosts share the same clipping, opacity and depth conventions. Their
// disposeSelf releases the orb, so the accent must leave its contents intact.
export function orbAccent(orb, r) {
  const accent = new Accent3DNode({ keepContent: true });
  accent.setSize(2 * r, 2 * r);
  accent.content.add(orb.mesh);
  orb.mesh.position.set(r, -r, 0);
  orb.mesh.scale.z = Math.min(.5, 36 / r);
  accent.material = orb.material;
  accent.applyOpacity = (opacity) => { orb.material.uniforms.uOpacity.value = opacity; };
  return accent;
}

export function makeOrbMesh(radiusPx, colorDeep, colorBright) {
  radiusPx = Number.isFinite(radiusPx) && radiusPx > 0 ? radiusPx : 1;
  const geo = new THREE.SphereGeometry(radiusPx, 64, 40);
  const bright = new THREE.Color(colorBright);
  // Each stream has its own phase, size and drift. Compute the paths once
  // per frame, reuse their vectors, and let the meniscus mask the rising air.
  const rand = seededRandom(bright.getHex());
  const streams = Array.from({ length: 22 }, (_, i) => ({
    x: (rand() - .5) * 1.52, phase: (i + rand()) / 22,
    rate: .13 + rand() * .13, drift: rand() * 6.28,
    radius: .022 + .059 * Math.pow(rand(), 1.55),
  }));
  const bubbles = streams.map(() => new THREE.Vector3());
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: true,
    clipping: true,
    uniforms: {
      uFill: { value: 0.75 },
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(colorDeep) },
      uBright: { value: bright },
      uRadius: { value: radiusPx },
      uOpacity: { value: 1 },
      uBubbles: { value: bubbles },
    },
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      uniform float uRadius;
      varying vec2 vDisc;
      void main() {
        vDisc = position.xy / uRadius;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      varying vec2 vDisc;
      uniform float uFill, uTime, uOpacity;
      uniform vec3 uDeep, uBright;
      uniform vec3 uBubbles[${bubbles.length}];

      float bloom(float x) { return exp(-x * x); }

      vec3 aerate(vec3 dye, vec2 p, float depth, float px) {
        for (int i = 0; i < ${bubbles.length}; i++) {
          vec3 b = uBubbles[i];
          vec2 q = p - b.xy;
          float r = b.z;
          if (r < .001 || max(abs(q.x), abs(q.y)) > r + px) continue;
          float dist = length(q);
          float mask = (1.0 - smoothstep(r - px, r + px, dist))
                     * smoothstep(0.0, r + px, depth) * smoothstep(0.0, px, r);
          float glint = bloom(length(q + vec2(.34, -.42) * r) / (.38 * r + .46 * px));
          float edge = smoothstep(.34 * r, r, dist);
          vec3 air = dye * .42 + uBright * (.14 + edge * .62) + vec3(1.0, .92, .81) * glint;
          dye = mix(dye, air, mask);
        }
        return dye;
      }

      void main() {
        #include <clipping_planes_fragment>
        // Orthographic view. A local normal keeps the highlights on the
        // glass as the gauge travels across the HUD or scrolls in a window.
        vec2 p = vDisc;
        float px = max(.001, fwidth(p.x));
        float radius = length(p);
        float z = sqrt(max(0.0, 1.0 - dot(p, p)));
        float light = dot(p, vec2(-.56, .83));
        float t = uTime + uBright.b * 4.0;
        float level = uFill * 2.0 - 1.0;
        float span = smoothstep(0.0, .25, 1.0 - abs(level));
        float swell = sin(p.x * 4.6 + t * 1.8) * .045
                    + sin(p.x * 9.5 - t * 2.3) * .021;
        float depth = level - p.y + span * (swell + .048 * (1.0 - z));
        float lip = (.035 + z * .055) * span;
        vec3 sky = vec3(.003, .009, .016) + uBright * .012
                 + vec3(.033, .072, .094) * max(0.0, p.y) * z;

        // The dye absorbs more light along the thick central chord. Two
        // gently crossing currents refract a pool of light near the base.
        float flow = sin(6.0 * p.x + sin(p.y * 7.0 + t) - t * .79);
        float caustic = sin(11.0 * p.y + 3.0 * flow + t * 1.3);
        float focus = bloom((p.y + .67 + .085 * flow) * 3.9) * z;
        vec3 jewel = uBright * uBright * mix(vec3(1.0), uBright, .45);
        vec3 dye = uDeep * (.54 + .36 * z)
                 + jewel * (.16 + .25 * (1.0 - z) + .05 * flow + .03 * caustic);
        dye += jewel * focus * (1.07 + caustic * .22);
        dye += uBright * (.23 + .12 * flow) * bloom((radius - .8) * 12.0) * max(0.0, -p.y);
        dye *= smoothstep(0.0, .42, z);
        dye = aerate(dye, p, depth - lip, px);

        // See both edges of the surface. The surface contracts at the poles
        // and disappears completely at the two endpoints of the value range.
        float crest = bloom((depth - lip) / (.014 + px * .6));
        float film = bloom(depth / (lip + px));
        dye += span * (uBright * (.42 * film + .72 * crest)
              + vec3(1.0, .83, .62) * crest * (.16 + .14 * flow));
        float wet = uFill <= 0.0 ? 0.0 : uFill >= 1.0 ? 1.0 : smoothstep(-px, px, depth + lip);
        vec3 color = mix(sky, dye, wet);

        // Glazed wall, warm reflection below, cool curved window above.
        color += vec3(.25, .53, .63) * bloom((radius - .92) * 31.0) * (.16 + .38 * abs(light));
        color += vec3(.75, .48, .26) * smoothstep(.52, .91, -light) * bloom((radius - .86) * 37.0);
        float arch = smoothstep(.42, .79, light);
        color += vec3(.5, .75, .92) * arch * bloom((radius - .74) * 8.5) * .48;
        color += vec3(.93, .98, 1.0) * smoothstep(.65, .78, light) * bloom((radius - .785) * 26.0);
        color += vec3(.98, .99, 1.0) * bloom(length(p - vec2(-.60, .35)) * 18.0);
        color += vec3(.44, .68, .88) * bloom(length(p - vec2(.73, .23)) * 15.0);
        gl_FragColor = vec4(color, uOpacity);
        #include <colorspace_fragment>
      }`,
  });
  function tick(t) {
    mat.uniforms.uTime.value = t;
    streams.forEach((s, i) => {
      const age = (s.phase + t * s.rate) % 1;
      const x = s.x + .065 * Math.sin(s.drift + age * 11) + .022 * Math.sin(23 * age + s.phase);
      const y = (age * 2 - 1) * Math.sqrt(.91 - x * x);
      bubbles[i].set(x, y, s.radius * Math.min(1, age * 8, (1 - age) * 12));
    });
  }
  tick(0);
  return {
    mesh: new THREE.Mesh(geo, mat),
    material: mat,
    setFill(v) { mat.uniforms.uFill.value = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0; },
    tick,
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
