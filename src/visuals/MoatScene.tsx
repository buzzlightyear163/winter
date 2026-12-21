import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mix, themeColor } from "../lib/themes";
import { markImage } from "../lib/mark";
import { SHOT } from "../lib/preview";

// MOAT's hero scene, kept as the example of a narrative scene: a coin on an island, a ring of deep water around it,
// and bundlers walking off the bank into it. Colors come from the theme and the coin face is the project's mark.

const BANK = 3.3; // half-size of the outer bank
const WATER_OUT = 2.45; // half-size of the water's outer edge
const WATER_IN = 1.32; // half-size of the island footprint
const BANK_TOP = 0;
const WATER_Y = -0.28;

function hexRgb(hex: string) {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(" ");
}

function roundedRectShape(h: number, r: number, hole?: { h: number; r: number }) {
  const s = new THREE.Shape();
  const rr = (shape: THREE.Shape | THREE.Path, half: number, rad: number, ccw: boolean) => {
    const x0 = -half,
      x1 = half,
      y0 = -half,
      y1 = half;
    if (!ccw) {
      shape.moveTo(x0 + rad, y0);
      shape.lineTo(x1 - rad, y0);
      shape.quadraticCurveTo(x1, y0, x1, y0 + rad);
      shape.lineTo(x1, y1 - rad);
      shape.quadraticCurveTo(x1, y1, x1 - rad, y1);
      shape.lineTo(x0 + rad, y1);
      shape.quadraticCurveTo(x0, y1, x0, y1 - rad);
      shape.lineTo(x0, y0 + rad);
      shape.quadraticCurveTo(x0, y0, x0 + rad, y0);
    } else {
      shape.moveTo(x0 + rad, y0);
      shape.quadraticCurveTo(x0, y0, x0, y0 + rad);
      shape.lineTo(x0, y1 - rad);
      shape.quadraticCurveTo(x0, y1, x0 + rad, y1);
      shape.lineTo(x1 - rad, y1);
      shape.quadraticCurveTo(x1, y1, x1, y1 - rad);
      shape.lineTo(x1, y0 + rad);
      shape.quadraticCurveTo(x1, y0, x1 - rad, y0);
      shape.lineTo(x0 + rad, y0);
    }
  };
  rr(s, h, r, false);
  if (hole) {
    const p = new THREE.Path();
    rr(p, hole.h, hole.r, true);
    s.holes.push(p);
  }
  return s;
}

const waterVert = /* glsl */ `
  varying vec3 vPos;
  void main() {
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const waterFrag = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSplash[6];
  uniform vec3 uDeep;
  uniform vec3 uMid;
  uniform vec3 uLight;
  varying vec3 vPos;

  void main() {
    vec2 p = vPos.xz;
    float d = max(abs(p.x), abs(p.y));
    float span = ${WATER_OUT.toFixed(2)} - ${WATER_IN.toFixed(2)};
    float t = clamp((d - ${WATER_IN.toFixed(2)}) / span, 0.0, 1.0);
    float depth = sin(t * 3.14159);

    vec3 col = mix(uMid, uDeep, depth * 0.9);

    // swell rings travelling outward from the island
    float band = sin(d * 11.0 - uTime * 1.7);
    float bands = smoothstep(0.86, 1.0, band) * 0.55;
    // cross ripples
    float sh = sin(p.x * 5.3 + uTime * 1.1) * sin(p.y * 4.7 - uTime * 0.9);
    float caust = smoothstep(0.55, 1.0, sh) * 0.35;

    col = mix(col, uLight, bands * (0.35 + 0.65 * (1.0 - depth)) + caust * 0.45);

    // foam lines along both banks
    float foamIn = smoothstep(0.09, 0.0, d - ${WATER_IN.toFixed(2)});
    float foamOut = smoothstep(0.09, 0.0, ${WATER_OUT.toFixed(2)} - d);
    col = mix(col, vec3(0.86, 0.95, 1.0), (foamIn + foamOut) * 0.55);

    // splash rings where bundlers went under
    for (int i = 0; i < 6; i++) {
      vec3 s = uSplash[i];
      float age = uTime - s.z;
      if (age > 0.0 && age < 2.6) {
        float r = age * 1.15;
        float dd = length(p - s.xy) - r;
        float ring = exp(-dd * dd * 90.0) * exp(-age * 1.4);
        col = mix(col, vec3(1.0, 0.78, 0.86), ring * 0.65);
      }
    }

    gl_FragColor = vec4(col, 0.94);
    #include <colorspace_fragment>
  }
`;

type Bundler = {
  mesh: THREE.Mesh;
  from: THREE.Vector2;
  dir: THREE.Vector2;
  speed: number;
  phase: "wait" | "walk" | "fall" | "sink";
  t: number;
  vy: number;
  spin: THREE.Vector3;
  delay: number;
};

export type MoatHandle = { advance: (dt: number, draw?: boolean) => void; setZoom: (z: number) => void; dispose: () => void };

// Builds the moat scene in `el`. Normally it animates itself; with `controlled` it only moves when advance(dt) is called
// (used to film the launch video frame by frame).
export function mountMoat(el: HTMLElement, opts: { controlled?: boolean; zoom?: number } = {}): MoatHandle | null {
  const controlled = !!opts.controlled;
  {
    const reduce = !controlled && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const T = (n: string) => new THREE.Color(themeColor(n));
    const H = (n: string) => themeColor(n);
    const light = document.documentElement.dataset.mode === "light";

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: controlled });
    } catch {
      el.classList.add("no-webgl");
      return null;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
    const target = new THREE.Vector3(0, -0.2, 0);

    // light
    scene.add(
      new THREE.HemisphereLight(new THREE.Color(mix(H("--accent3"), H("--accent"), 0.3)), new THREE.Color(mix(H("--bg"), H("--brand2"), 0.2)), light ? 1.6 : 1.25),
    );
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(-5, 9, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -5;
    key.shadow.camera.right = 5;
    key.shadow.camera.top = 5;
    key.shadow.camera.bottom = -5;
    key.shadow.bias = -0.0015;
    key.shadow.radius = 4;
    scene.add(key);
    const rim = new THREE.DirectionalLight(new THREE.Color(mix(H("--accent"), H("--brand"), 0.4)), 2.2);
    rim.position.set(6, 3, -6);
    scene.add(rim);
    const under = new THREE.PointLight(T("--brand"), 6, 6, 1.6);
    under.position.set(0, -0.6, 0);
    scene.add(under);

    const world = new THREE.Group();
    scene.add(world);

    // outer bank with the moat cut out
    const bankShape = roundedRectShape(BANK, 0.55, { h: WATER_OUT, r: 0.42 });
    const bankGeo = new THREE.ExtrudeGeometry(bankShape, { depth: 0.9, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3, curveSegments: 10 });
    bankGeo.rotateX(-Math.PI / 2);
    bankGeo.translate(0, BANK_TOP - 0.9, 0);
    const bankMat = new THREE.MeshStandardMaterial({ color: T("--panel3"), roughness: 0.62, metalness: 0.15 });
    const bank = new THREE.Mesh(bankGeo, bankMat);
    bank.receiveShadow = true;
    world.add(bank);

    // bank top trim: a thin ice line around the water
    const trimShape = roundedRectShape(WATER_OUT + 0.07, 0.48, { h: WATER_OUT, r: 0.42 });
    const trimGeo = new THREE.ShapeGeometry(trimShape, 12);
    trimGeo.rotateX(-Math.PI / 2);
    trimGeo.translate(0, BANK_TOP + 0.065, 0);
    const trim = new THREE.Mesh(trimGeo, new THREE.MeshBasicMaterial({ color: T("--accent"), transparent: true, opacity: 0.55 }));
    world.add(trim);

    // moat floor
    const floorGeo = new THREE.ShapeGeometry(roundedRectShape(WATER_OUT, 0.42), 12);
    floorGeo.rotateX(-Math.PI / 2);
    floorGeo.translate(0, -0.85, 0);
    world.add(new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color(mix(H("--bg"), H("--brand2"), 0.18)), roughness: 1 })));

    // water
    const waterGeo = new THREE.ShapeGeometry(roundedRectShape(WATER_OUT, 0.42, { h: WATER_IN, r: 0.3 }), 16);
    waterGeo.rotateX(-Math.PI / 2);
    waterGeo.translate(0, WATER_Y, 0);
    const splashes = Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, -99));
    const waterMat = new THREE.ShaderMaterial({
      vertexShader: waterVert,
      fragmentShader: waterFrag,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uSplash: { value: splashes },
        uDeep: { value: new THREE.Color(mix(H("--brand2"), "#000000", 0.35)) },
        uMid: { value: T("--brand") },
        uLight: { value: T("--accent") },
      },
    });
    world.add(new THREE.Mesh(waterGeo, waterMat));

    // island
    const islandGeo = new RoundedBoxGeometry(WATER_IN * 2 - 0.08, 1.5, WATER_IN * 2 - 0.08, 5, 0.2);
    const islandMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(mix(H("--accent2"), H("--accent"), 0.4)),
      roughness: 0.3,
      metalness: 0.0,
      clearcoat: 1,
      clearcoatRoughness: 0.18,
      sheen: 0.4,
      sheenColor: T("--accent"),
    });
    const island = new THREE.Mesh(islandGeo, islandMat);
    island.position.y = -0.38;
    island.castShadow = true;
    island.receiveShadow = true;
    world.add(island);

    // the coin on the island
    const coin = new THREE.Group();
    const cv = document.createElement("canvas");
    cv.width = cv.height = 256;
    const g = cv.getContext("2d")!;
    const paintFace = (mark?: HTMLCanvasElement) => {
      const grd = g.createLinearGradient(0, 0, 256, 256);
      grd.addColorStop(0, H("--accent"));
      grd.addColorStop(0.6, H("--brand"));
      grd.addColorStop(1, H("--brand2"));
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 256);
      if (mark) g.drawImage(mark, 40, 40, 176, 176);
    };
    paintFace();
    const faceTex = new THREE.CanvasTexture(cv);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    faceTex.anisotropy = 4;
    markImage(256).then((m) => {
      paintFace(m);
      faceTex.needsUpdate = true;
      if (controlled || reduce) renderer.render(scene, camera);
    });
    const coinGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.16, 64);
    const edgeMat = new THREE.MeshPhysicalMaterial({ color: T("--accent"), roughness: 0.25, metalness: 0.35, clearcoat: 1 });
    const faceMat = new THREE.MeshPhysicalMaterial({ map: faceTex, roughness: 0.3, clearcoat: 1, emissive: T("--brand2"), emissiveIntensity: 0.2 });
    const coinMesh = new THREE.Mesh(coinGeo, [edgeMat, faceMat, faceMat]);
    coinMesh.castShadow = true;
    coin.add(coinMesh);
    coin.rotation.x = Math.PI / 2 - 0.12;
    coin.position.set(0, 0.98, 0);
    world.add(coin);

    // glow disc under the coin
    const glowCv = document.createElement("canvas");
    glowCv.width = glowCv.height = 128;
    const gg = glowCv.getContext("2d")!;
    const rg = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, `rgb(${hexRgb(H("--accent"))} / 0.9)`);
    rg.addColorStop(1, `rgb(${hexRgb(H("--accent"))} / 0)`);
    gg.fillStyle = rg;
    gg.fillRect(0, 0, 128, 128);
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.2),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowCv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }),
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.39;
    world.add(glow);

    // holders resting on the island
    const holderGeo = new RoundedBoxGeometry(0.2, 0.2, 0.2, 2, 0.04);
    const holderMat = new THREE.MeshStandardMaterial({ color: T("--accent3"), roughness: 0.35, emissive: T("--accent"), emissiveIntensity: 0.15 });
    const holders: THREE.Mesh[] = [];
    [
      [-0.8, -0.82],
      [0.82, -0.78],
      [-0.84, 0.8],
      [0.8, 0.84],
      [0.02, -0.92],
    ].forEach(([x, z], i) => {
      const m = new THREE.Mesh(holderGeo, holderMat);
      m.position.set(x, 0.47, z);
      m.rotation.y = i * 0.6;
      m.castShadow = true;
      world.add(m);
      holders.push(m);
    });

    // bundlers
    const bGeo = new RoundedBoxGeometry(0.22, 0.22, 0.22, 2, 0.04);
    const bMat = new THREE.MeshStandardMaterial({
      color: T("--down"),
      roughness: 0.4,
      emissive: new THREE.Color(mix(H("--down"), "#ff0000", 0.3)),
      emissiveIntensity: 0.25,
      transparent: true,
    });
    const bundlers: Bundler[] = [];
    let splashIdx = 0;
    const spawn = (b: Bundler, first = false) => {
      const side = Math.floor(Math.random() * 4);
      const along = (Math.random() * 2 - 1) * (BANK - 0.5);
      const edge = BANK - 0.25;
      const pos =
        side === 0
          ? new THREE.Vector2(along, -edge)
          : side === 1
            ? new THREE.Vector2(edge, along)
            : side === 2
              ? new THREE.Vector2(along, edge)
              : new THREE.Vector2(-edge, along);
      const dir = new THREE.Vector2(side === 1 ? -1 : side === 3 ? 1 : 0, side === 0 ? 1 : side === 2 ? -1 : 0);
      b.from = pos;
      b.dir = dir;
      b.speed = 0.32 + Math.random() * 0.22;
      b.phase = "wait";
      b.t = 0;
      b.delay = first ? Math.random() * 4 : 0.6 + Math.random() * 2.2;
      b.vy = 0;
      b.mesh.position.set(pos.x, BANK_TOP + 0.11, pos.y);
      b.mesh.rotation.set(0, Math.random() * Math.PI, 0);
      b.mesh.scale.setScalar(1);
      (b.mesh.material as THREE.MeshStandardMaterial).opacity = 1;
      b.mesh.visible = false;
    };
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(bGeo, bMat.clone());
      mesh.castShadow = true;
      world.add(mesh);
      const b: Bundler = { mesh, from: new THREE.Vector2(), dir: new THREE.Vector2(), speed: 0, phase: "wait", t: 0, vy: 0, spin: new THREE.Vector3(), delay: 0 };
      spawn(b, true);
      bundlers.push(b);
    }

    // sizing
    let zoom = opts.zoom ?? 1;
    const size = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const dist = (w / h < 0.9 ? 24 : 21) * zoom;
      camera.position.set(dist * 0.58, dist * 0.56, dist * 0.6);
      camera.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    const mouse = new THREE.Vector2();
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    };
    if (!controlled) window.addEventListener("pointermove", onMove);

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);

    const clock = new THREE.Timer();
    let raf = 0;
    let elapsed = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      clock.update();
      if (!visible || document.hidden) return;
      update(Math.min(clock.getDelta(), 0.05));
    };
    const update = (dt: number, draw = true) => {
      elapsed += dt;
      const t = elapsed;
      waterMat.uniforms.uTime.value = t;

      // gentle orbit + parallax
      world.rotation.y = Math.sin(t * 0.12) * 0.16 + mouse.x * 0.1 - 0.06;
      camera.lookAt(target.x, target.y - mouse.y * 0.15, target.z);

      coin.position.y = 1.0 + Math.sin(t * 1.3) * 0.07;
      coin.rotation.z = t * 0.55;
      holders.forEach((m, i) => (m.position.y = 0.47 + Math.max(0, Math.sin(t * 2.2 + i * 1.7)) * 0.04));

      for (const b of bundlers) {
        const m = b.mesh;
        if (b.phase === "wait") {
          b.delay -= dt;
          if (b.delay <= 0) {
            b.phase = "walk";
            m.visible = true;
          }
          continue;
        }
        if (b.phase === "walk") {
          b.t += dt;
          const p = b.from.clone().addScaledVector(b.dir, b.t * b.speed);
          m.position.x = p.x;
          m.position.z = p.y;
          m.position.y = BANK_TOP + 0.11 + Math.abs(Math.sin(b.t * 9)) * 0.06;
          m.rotation.y += dt * 0.6;
          const reach = Math.max(Math.abs(p.x), Math.abs(p.y));
          if (reach < WATER_OUT - 0.02) {
            b.phase = "fall";
            b.vy = 0.6;
            b.spin.set(Math.random() * 5 - 2.5, Math.random() * 3, Math.random() * 5 - 2.5);
          }
          continue;
        }
        if (b.phase === "fall") {
          b.vy -= 9 * dt;
          m.position.y += b.vy * dt;
          m.position.x += b.dir.x * b.speed * dt * 0.8;
          m.position.z += b.dir.y * b.speed * dt * 0.8;
          m.rotation.x += b.spin.x * dt;
          m.rotation.z += b.spin.z * dt;
          if (m.position.y <= WATER_Y) {
            b.phase = "sink";
            b.t = 0;
            // splash ring, in the same local space the water shader reads
            splashes[splashIdx % 6].set(m.position.x, m.position.z, t);
            splashIdx++;
          }
          continue;
        }
        if (b.phase === "sink") {
          b.t += dt;
          m.position.y -= dt * 0.35;
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.opacity = Math.max(0, 1 - b.t * 1.4);
          if (b.t > 0.8) spawn(b);
        }
      }
      if (draw) renderer.render(scene, camera);
    };

    if (controlled) {
      update(0);
    } else if (reduce) {
      waterMat.uniforms.uTime.value = 2;
      camera.lookAt(target);
      renderer.render(scene, camera);
    } else {
      frame();
    }

    const dispose = () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      renderer.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach((mm) => mm.dispose());
      });
      el.removeChild(renderer.domElement);
    };
    return {
      advance: (dt: number, draw = true) => update(dt, draw),
      setZoom: (z: number) => {
        zoom = z;
        size();
      },
      dispose,
    };
  }
}

export default function MoatScene({ className }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    // Screenshots (?shot=1) film one fixed frame with the bundlers mid-walk.
    const h = mountMoat(host.current, { controlled: SHOT });
    if (SHOT && h) for (let i = 0; i < 70; i++) h.advance(1 / 20, i === 69);
    return () => h?.dispose();
  }, []);
  return <div ref={host} className={className} />;
}
