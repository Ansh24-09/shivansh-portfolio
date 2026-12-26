import {
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  Color,
  DirectionalLight,
  Fog,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  WebGLRenderer,
} from "three";
import { onMotion } from "./motion-input";

const BG = "#150c0e";
// Short answers are dark, long ones are hot.
const RAMP = ["#4a1a1c", "#8f2a27", "#e04a30", "#ff7d4f", "#ffd3b5"].map((c) => new Color(c));

function ramp(t: number, out: Color) {
  const f = Math.min(0.9999, Math.max(0, t)) * (RAMP.length - 1);
  const i = Math.floor(f);
  return out.copy(RAMP[i]).lerp(RAMP[i + 1], f - i);
}

/** Small seeded generator, so the field looks the same on every visit. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The hero: rows of queued requests. Left of the visitor's position each row is
 * sorted shortest first, right of it the row is still in arrival order.
 * Returns a cleanup function. Throws if WebGL is unavailable.
 */
export function mountField(host: HTMLElement, still: boolean) {
  const small = host.clientWidth < 720;
  const cols = small ? 26 : 54;
  const rows = small ? 16 : 20;
  const gap = 0.5;
  const maxH = small ? 2.7 : 4.6;

  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.setClearColor(BG);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
  host.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.fog = new Fog(BG, 13, 27);
  const camera = new PerspectiveCamera(38, 1, 0.1, 60);

  const box = new BoxGeometry(0.37, 1, 0.37);
  box.translate(0, 0.5, 0);
  // Fade every bar into the floor.
  const pos = box.getAttribute("position");
  const shade = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) shade.fill(pos.getY(i) > 0.5 ? 1 : 0.1, i * 3, i * 3 + 3);
  box.setAttribute("color", new BufferAttribute(shade, 3));

  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
  const mesh = new InstancedMesh(box, material, cols * rows);
  mesh.frustumCulled = false;
  scene.add(mesh);

  scene.add(new AmbientLight("#ffd9c8", 1.1));
  const sun = new DirectionalLight("#fff1e6", 2.1);
  sun.position.set(-6, 9, 5);
  scene.add(sun);
  const lamp = new PointLight("#ff9a6b", 60, 9, 1.8);
  scene.add(lamp);

  // Each row: random answer lengths (many short, few long) and the same lengths sorted.
  const rand = seeded(24);
  const arrival: number[] = [];
  const sorted: number[] = [];
  for (let r = 0; r < rows; r++) {
    const row = Array.from({ length: cols }, () => 0.05 + 0.95 * Math.pow(rand(), 2.1));
    arrival.push(...row);
    sorted.push(...row.sort((a, b) => a - b));
  }
  const height = Float32Array.from(arrival);
  const speed = new Float32Array(cols * rows);

  const m = new Matrix4();
  const c = new Color();
  const width = (cols - 1) * gap;
  const depth = (rows - 1) * gap;
  let distance = 9;

  function draw(px: number, py: number, dt: number, time: number) {
    const lampX = (px - 0.5) * width;
    const lampZ = (py - 0.6) * depth * 1.4;
    lamp.position.set(lampX, 3.2, lampZ);
    // Go a little past both ends so a visitor can fully sort or fully unsort.
    const front = px * 1.3 - 0.15;
    for (let r = 0; r < rows; r++) {
      const wobble = 0.035 * Math.sin(r * 0.9 + time * 0.9);
      const z = r * gap - depth / 2;
      for (let i = 0; i < cols; i++) {
        const n = r * cols + i;
        const t = Math.min(1, Math.max(0, (front + wobble - i / cols) / 0.09 + 0.5));
        const x = i * gap - width / 2;
        const d2 = (x - lampX) ** 2 + (z - lampZ) ** 2;
        const lift = still ? 0 : 0.16 * Math.exp(-d2 / 1.6);
        const goal = arrival[n] + (sorted[n] - arrival[n]) * t + lift;
        if (still) height[n] = goal;
        else {
          // A light spring, so bars overshoot a touch as they settle.
          speed[n] += ((goal - height[n]) * 90 - speed[n] * 13) * dt;
          height[n] += speed[n] * dt;
        }
        const h = Math.max(0.02, height[n]);
        // Keep the side behind the words low enough to read over.
        const reach = small ? 1 : 0.2 + 0.8 * Math.min(1, (i / cols) * 1.35) ** 1.5;
        m.makeScale(1, h * maxH * reach, 1).setPosition(x, 0, z);
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n, ramp(h, c));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    camera.position.set((px - 0.5) * 2.2, 7.4 - (py - 0.5) * 1.4, distance + 4.5);
    camera.lookAt(0, small ? 4.1 : 3.7, 0);
    renderer.render(scene, camera);
  }

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    distance = w / h < 0.8 ? 10.5 : 8.6;
    camera.updateProjectionMatrix();
    if (still) draw(0.5, 0.6, 0, 0);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  let off: (() => void) | undefined;
  let time = 0;
  const io = new IntersectionObserver(([e]) => {
    off?.();
    off = undefined;
    if (e.isIntersecting && !still)
      off = onMotion((s, dt) => {
        time += dt;
        draw(s.x, s.y, dt, time);
      });
  });
  io.observe(host);

  return () => {
    off?.();
    io.disconnect();
    ro.disconnect();
    box.dispose();
    material.dispose();
    mesh.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
