import {
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  Color,
  DirectionalLight,
  Fog,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearSRGBColorSpace,
  Matrix4,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { flight, journey, seat } from "./flight";
import { onMotion } from "./motion-input";

const BG = "#150c0e";
const EMBER = new Color("#ff6b45");
const COOL = new Color("#8cc3d1");
/** Width of an unscaled bar. */
const BOX = 0.37;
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

type Stop = {
  /** Page position of the ground the bars stand on. */
  floor: number;
  /** Page position of the canvas's top edge that puts this stop where it belongs. */
  top: number;
  /** Page position of the top of the space set aside for the bars. */
  ceiling: number;
};
type Chart = Stop & { x: Float32Array; z: Float32Array; h: Float32Array; w: Float32Array; mine: Uint8Array };

/** How much of a bar shows while it passes behind text. Low enough to keep the text readable. */
const DIM = 0.2;

/**
 * One set of bars for the whole page. On the opening screen they are rows of
 * queued requests: left of the visitor's position each row is sorted shortest
 * first, right of it the row is still in arrival order. Further down they fly to
 * each [data-stage] element and stand as its chart.
 *
 * The canvas stays fixed to the window. Every bar carries its own vertical shift,
 * so it scrolls with whatever part of the page it belongs to.
 * With `still` there is no flight: the bars simply stand at every stop in view.
 * Returns a cleanup function. Throws if WebGL is unavailable.
 */
export function mountField(host: HTMLElement, still: boolean) {
  const small = host.clientWidth < 720;
  const cols = small ? 26 : 54;
  const rows = small ? 16 : 20;
  const total = cols * rows;
  const gap = 0.5;
  const maxH = small ? 2.7 : 4.6;

  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setClearColor(BG, 0);
  renderer.autoClear = false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
  host.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.fog = new Fog(BG, 13, 27);
  const camera = new PerspectiveCamera(38, 1, 0.1, 60);

  const box = new BoxGeometry(BOX, 1, BOX);
  box.translate(0, 0.5, 0);
  // Fade every bar into the floor.
  const pos = box.getAttribute("position");
  const shade = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) shade.fill(pos.getY(i) > 0.5 ? 1 : 0.1, i * 3, i * 3 + 3);
  box.setAttribute("color", new BufferAttribute(shade, 3));
  const shift = new InstancedBufferAttribute(new Float32Array(total), 1);
  box.setAttribute("shift", shift);

  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
  // Bars are bright above zone.x and below zone.y (pixels from the canvas's top), and dim between.
  const zone = { value: new Vector2() };
  const frame = { value: new Vector2(1, 1) }; // canvas height in pixels, pixel ratio
  material.onBeforeCompile = (shader) => {
    shader.uniforms.zone = zone;
    shader.uniforms.frame = frame;
    shader.uniforms.ground = { value: new Color().setStyle(BG, LinearSRGBColorSpace) };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec2 zone;\nuniform vec2 frame;\nuniform vec3 ground;")
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        float down = frame.x - gl_FragCoord.y / frame.y;
        float lit = max(1.0 - smoothstep(zone.x, zone.x + 40.0, down), smoothstep(zone.y - 30.0, zone.y, down));
        gl_FragColor.rgb = mix(ground, gl_FragColor.rgb, mix(${DIM.toFixed(2)}, 1.0, lit));`,
      );
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float shift;")
      .replace("#include <project_vertex>", "#include <project_vertex>\ngl_Position.y += shift * gl_Position.w;");
  };
  const mesh = new InstancedMesh(box, material, total);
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
  const speed = new Float32Array(total);
  const order = Float32Array.from({ length: total }, () => rand());

  const m = new Matrix4();
  const c = new Color();
  const c2 = new Color();
  const width = (cols - 1) * gap;
  const depth = (rows - 1) * gap;
  let distance = 9;

  const heroEl = document.querySelector<HTMLElement>("[data-hero]");
  const stages = [...document.querySelectorAll<HTMLElement>("[data-stage]")];
  let hero: Stop = { floor: 0, top: 0, ceiling: 0 };
  let charts: Chart[] = [];
  let floors: number[] = [0];

  function aim(sx: number, sy: number) {
    camera.position.set(sx * 2.2, 7.4 - sy * 1.4, distance + 4.5);
    camera.lookAt(0, small ? 4.1 : 3.7, 0);
    camera.updateMatrixWorld();
  }

  /** Work out where every bar stands in every chart. Runs only when the page's layout changes. */
  function measure() {
    const W = host.clientWidth;
    const H = host.clientHeight;
    const scroll = window.scrollY;
    const heroH = heroEl?.offsetHeight ?? H;
    hero = { floor: heroH, top: heroH - H, ceiling: -Infinity };

    aim(0, 0.1);
    const v = new Vector3();
    const screenY = (y: number, z: number) => ((1 - v.set(0, y, z).project(camera).y) / 2) * H;
    const perPx = 2 / W / v.set(1, 0, 0).project(camera).x;

    charts = stages.map((el) => {
      const box = el.getBoundingClientRect();
      const groups = [...el.children].map((g) => {
        const b = g.getBoundingClientRect();
        const { value, mine } = (g as HTMLElement).dataset;
        return {
          x: (b.left + b.width / 2 - W / 2) * perPx,
          w: Math.min(200, b.width * 0.62) * perPx,
          value: Number(value),
          mine: mine === "true",
        };
      });
      const deep = Math.min(1.3, groups[0].w);
      const base = screenY(0, deep / 2);
      // The height, in scene units, that fills the stage.
      let lo = 0;
      let hi = 12;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (base - screenY(mid, -deep / 2) < box.height) lo = mid;
        else hi = mid;
      }
      const floor = box.bottom + scroll;
      const chart: Chart = {
        floor,
        top: floor - base,
        ceiling: box.top + scroll,
        x: new Float32Array(total),
        z: new Float32Array(total),
        h: new Float32Array(total),
        w: new Float32Array(total),
        mine: new Uint8Array(total),
      };
      for (let r = 0; r < rows; r++)
        for (let i = 0; i < cols; i++) {
          const n = r * cols + i;
          // Count down the columns, so bars on the left join the groups on the left.
          const s = seat(i * rows + r, total, groups.length);
          const g = groups[s.group];
          const across = Math.max(1, Math.round(Math.sqrt((s.size * g.w) / deep)));
          const back = Math.max(1, Math.floor(s.size / across));
          // The few left over double up with the first ones.
          const k = s.index % (across * back);
          const cell = Math.min(g.w / across, deep / back);
          chart.x[n] = g.x + ((k % across) - (across - 1) / 2) * (g.w / across);
          chart.z[n] = (Math.floor(k / across) - (back - 1) / 2) * (deep / back);
          chart.w[n] = (cell * 0.9) / BOX;
          chart.h[n] = g.value * lo;
          chart.mine[n] = g.mine ? 1 : 0;
        }
      return chart;
    });
    floors = [hero.floor, ...charts.map((s) => s.floor)];
  }

  let at = -1;
  let parked = false;

  function draw(px: number, py: number, dt: number, time: number) {
    const H = host.clientHeight;
    const scroll = window.scrollY;
    if (still) {
      renderer.clear();
      [hero, ...charts].forEach((s, k) => {
        if (s.floor > scroll - 40 && s.ceiling < scroll + H) place(k, px, py, dt, time);
      });
      return;
    }
    const goalAt = journey(scroll, H, floors);
    at = at < 0 || Math.abs(goalAt - at) < 0.0005 ? goalAt : at + (goalAt - at) * (1 - Math.exp(-dt * 9));

    // Nothing left on screen below the last chart: clear once, then rest.
    const past = at === floors.length - 1 && scroll > floors[floors.length - 1] + 40;
    if (past && parked) return;
    parked = past;
    renderer.clear();
    place(at, px, py, dt, time);
  }

  /** Stand the bars at a point along the stops, and render them. */
  function place(at: number, px: number, py: number, dt: number, time: number) {
    const H = host.clientHeight;
    const scroll = window.scrollY;
    const leg = Math.min(Math.floor(at), Math.max(0, charts.length - 1));
    const t = at - leg;
    const from = leg === 0 ? null : charts[leg - 1];
    const to = charts[leg] as Chart | undefined;
    const a: Stop = from ?? hero;
    zone.value.set(a.floor - scroll + (from ? 8 : -40), to ? to.ceiling - scroll : 1e6);

    const lampX = (px - 0.5) * width;
    const lampZ = (py - 0.6) * depth * 1.4;
    lamp.position.set(lampX, 3.2, lampZ);
    // Bars are packed tighter in a chart, so the lamp needs far less there.
    lamp.intensity = 60 - 48 * Math.min(1, at);
    // Go a little past both ends so a visitor can fully sort or fully unsort.
    const front = px * 1.3 - 0.15;
    for (let r = 0; r < rows; r++) {
      const wobble = 0.035 * Math.sin(r * 0.9 + time * 0.9);
      const rowZ = r * gap - depth / 2;
      for (let i = 0; i < cols; i++) {
        const n = r * cols + i;
        const u = to ? flight(t, order[n]) : 0;

        let x: number, y: number, z: number, w: number;
        if (from) {
          x = from.x[n];
          y = from.h[n];
          z = from.z[n];
          w = from.w[n];
          c.copy(from.mine[n] ? EMBER : COOL);
        } else {
          const sort = Math.min(1, Math.max(0, (front + wobble - i / cols) / 0.09 + 0.5));
          x = i * gap - width / 2;
          z = rowZ;
          w = 1;
          const d2 = (x - lampX) ** 2 + (z - lampZ) ** 2;
          const lift = still ? 0 : 0.16 * Math.exp(-d2 / 1.6);
          const goal = arrival[n] + (sorted[n] - arrival[n]) * sort + lift;
          if (still) height[n] = goal;
          else {
            // A light spring, so bars overshoot a touch as they settle.
            speed[n] += ((goal - height[n]) * 90 - speed[n] * 13) * dt;
            height[n] += speed[n] * dt;
          }
          const h = Math.max(0.02, height[n]);
          // Keep the side behind the words low enough to read over.
          const reach = small ? 1 : 0.2 + 0.8 * Math.min(1, (i / cols) * 1.35) ** 1.5;
          y = h * maxH * reach;
          ramp(h, c);
        }

        let top = a.top;
        if (to && u > 0) {
          x += (to.x[n] - x) * u;
          z += (to.z[n] - z) * u;
          w += (to.w[n] - w) * u;
          // Short while travelling, full height on arrival.
          y = (y + (to.h[n] - y) * u) * (1 - 0.75 * Math.sin(Math.PI * u));
          top += (to.top - top) * u;
          c.lerp(c2.copy(to.mine[n] ? EMBER : COOL), u);
        }
        m.makeScale(w, Math.max(0.01, y), w).setPosition(x, 0, z);
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n, c);
        shift.array[n] = ((scroll - top) * 2) / H;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    shift.needsUpdate = true;
    // Lean less over a chart, so its bars stay above their labels.
    const lean = 1 - 0.6 * Math.min(1, at);
    aim((px - 0.5) * lean, 0.1 + (py - 0.6) * lean);
    renderer.render(scene, camera);
  }

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    frame.value.set(h, renderer.getPixelRatio());
    camera.aspect = w / h;
    distance = w / h < 0.8 ? 10.5 : 8.6;
    camera.updateProjectionMatrix();
    relayout();
  };
  const relayout = () => {
    measure();
    parked = false;
    if (still) draw(0.5, 0.6, 0, 0);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  // Demos and fonts can change the page's length and move the stages.
  const page = new ResizeObserver(relayout);
  page.observe(document.body);
  resize();

  let time = 0;
  const onScroll = () => draw(0.5, 0.6, 0, 0);
  let off: () => void;
  if (still) {
    window.addEventListener("scroll", onScroll, { passive: true });
    off = () => window.removeEventListener("scroll", onScroll);
  } else
    off = onMotion((s, dt) => {
      time += dt;
      draw(s.x, s.y, dt, time);
    });

  return () => {
    off();
    page.disconnect();
    ro.disconnect();
    box.dispose();
    material.dispose();
    mesh.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
