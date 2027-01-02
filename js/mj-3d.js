// 立体的麻将桌：真的有厚度的牌、灯光和影子。摆在哪由 mj-view 决定，这里只管画。
// 两个场景叠着画：T 是有透视的桌子（大屏幕），P 是正对屏幕的一层（自己的手牌；手机上所有的牌都在这层）。
import * as THREE from '../vendor/three-0.170.0.module.min.js';
import { atlas } from './mj-art.js';

const TALL = 4 / 3;
const DEEP = 0.62; // 牌的厚度，以牌宽为 1
const CAP = 170;
const LEAN = 0.27; // 手牌往后仰一点，看得见顶面
const LIE = 0.42; // P 层里躺着的牌，桌面往后倒多少
const V3 = THREE.Vector3;
const Q = THREE.Quaternion;
const X = new V3(1, 0, 0);
const Y = new V3(0, 1, 0);
const Z = new V3(0, 0, 1);
const turnBy = (axis, a) => new Q().setFromAxisAngle(axis, a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let gl = null;
let T = null;
let P = null;
let face = null;
let light = null;
let small = false;
let W = 0;
let H = 0;
let wide = false;
let raf = 0;
let quality = 2;
let onFail = () => {};
const tiles = new Map(); // k → 一张牌现在在哪、要去哪

// ---------- 纹理：都是现场画的 ----------
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
function texture(c, color = true, repeat = 0) {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
  return t;
}
function felt() {
  const c = canvas(512, 512);
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) {
    const a = Math.random() * 6.3;
    const l = 2 + Math.random() * 6;
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.15)';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  return c;
}
function wood(base, dark, rows = 1) {
  const c = canvas(1024, 256);
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 256);
  for (let r = 0; r < rows; r++) {
    const h = 256 / rows;
    g.save();
    g.beginPath();
    g.rect(0, r * h, 1024, h);
    g.clip();
    const off = Math.random() * 99;
    if (rows > 1) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,210,160'},${Math.random() * 0.12})`; g.fillRect(0, r * h, 1024, h); }
    for (let i = 0; i < 90; i++) {
      const y = r * h + Math.random() * h;
      g.strokeStyle = dark;
      g.globalAlpha = 0.05 + Math.random() * 0.16;
      g.lineWidth = 0.6 + Math.random() * 2.6;
      g.beginPath();
      for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x / 170 + off + i * 0.3) * 5 + Math.sin(x / 61 + i) * 1.6);
      g.stroke();
    }
    g.globalAlpha = rows > 1 ? 0.6 : 0;
    g.fillStyle = '#000';
    g.fillRect(0, r * h, 1024, 1.5);
    g.restore();
  }
  return c;
}

// ---------- 圆角的牌 ----------
/** 圆角盒子：每边 n 段做圆角，中间一大段是平的。 */
function rounded(w, h, d, r, n) {
  const N = n * 2 + 1;
  const g = new THREE.BoxGeometry(1, 1, 1, N, N, N);
  const p = g.attributes.position;
  const m = g.attributes.normal;
  const flat = 1 / N;
  const box = [w / 2 - r, h / 2 - r, d / 2 - r];
  const dir = new V3();
  for (let i = 0; i < p.count; i++) {
    const u = [p.getX(i) * 2, p.getY(i) * 2, p.getZ(i) * 2];
    const main = [0, 1, 2].find((q) => Math.abs([m.getX(i), m.getY(i), m.getZ(i)][q]) > 0.5);
    dir.set(...u.map((x, q) => Math.sign(x) * (q === main ? 1 : Math.tan((Math.max(0, Math.abs(x) - flat) / (1 - flat)) * (Math.PI / 4))))).normalize();
    const at = u.map((x, q) => Math.sign(x) * box[q]);
    p.setXYZ(i, at[0] + dir.x * r, at[1] + dir.y * r, at[2] + dir.z * r);
    m.setXYZ(i, dir.x, dir.y, dir.z);
  }
  g.computeBoundingSphere();
  return g;
}

// ---------- 一批牌一次画完 ----------
function tileSet(scene, count, shadows) {
  const geo = rounded(1, TALL, DEEP, 0.085, quality > 1 ? 4 : 3);
  const info = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  info.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('info', info);
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.34, metalness: 0, clearcoat: 0.4, clearcoatRoughness: 0.3, envMapIntensity: 0.5 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.atlas = { value: face };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 info; varying vec4 vInfo; varying vec3 vP; varying vec3 vN; varying vec3 vRight; varying vec3 vUp;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vInfo = info; vP = position; vN = normal;
      vRight = normalize((viewMatrix * modelMatrix * instanceMatrix * vec4(1., 0., 0., 0.)).xyz);
      vUp = normalize((viewMatrix * modelMatrix * instanceMatrix * vec4(0., 1., 0., 0.)).xyz);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D atlas; varying vec4 vInfo; varying vec3 vP; varying vec3 vN; varying vec3 vRight; varying vec3 vUp;
      vec2 cell(vec2 p) { p = clamp(p, .012, .988); float t = floor(vInfo.x + .5); return vec2((mod(t, 8.) + p.x) / 8., 1. - (floor(t / 8.) + 1. - p.y) / 6.); }
      float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 fp = vec2(vP.x + .5, vP.y / ${TALL.toFixed(5)} + .5);
      float front = smoothstep(.55, .9, vN.z) * step(-.5, vInfo.x);
      float isBack = 1. - smoothstep(-.012, .012, vP.z + ${(DEEP * 0.1).toFixed(4)});
      vec3 ivory = vec3(.905, .875, .79) * (.985 + .03 * grain(vP.xy * 90. + vP.z * 40.));
      vec3 green = vec3(.022, .235, .125) * (.94 + .12 * grain(vP.xy * 70. + vP.z * 33.));
      diffuseColor.rgb = mix(ivory, green, isBack);
      diffuseColor.rgb *= 1. - .35 * (1. - smoothstep(.0, .022, abs(vP.z + ${(DEEP * 0.1).toFixed(4)})));
      vec4 ink = texture2D(atlas, cell(fp), -.8);
      float inkA = min(1., ink.a * 1.5) * front;
      diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb / max(ink.a, .001) * .72, inkA);
      vec2 q = abs(vP.xy) - vec2(.5, ${(TALL / 2).toFixed(4)});
      float rim = smoothstep(-.115, -.075, max(q.x, q.y));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .82, .42), vInfo.w * front * (1. - inkA) * .75);
      diffuseColor.rgb *= vInfo.y;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec2 e = vec2(.012, .009);
        float gx = texture2D(atlas, cell(fp + vec2(e.x, 0.)), -.5).a - texture2D(atlas, cell(fp - vec2(e.x, 0.)), -.5).a;
        float gy = texture2D(atlas, cell(fp + vec2(0., e.y)), -.5).a - texture2D(atlas, cell(fp - vec2(0., e.y)), -.5).a;
        normal = normalize(normal + (gx * vRight + gy * vUp) * front * .55);
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .5, inkA);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., .5, .1) * vInfo.z * rim * step(.4, vN.z) * .9;');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  mesh.count = 0;
  scene.add(mesh);
  return { mesh, info };
}

// ---------- 搭台子 ----------
function buildTable(env) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0a0706');
  scene.environment = env;
  scene.environmentIntensity = 0.3;
  const cam = new THREE.PerspectiveCamera(20, 1, 30, 260);
  // 桌子上方吊一盏暖光灯，光圈到桌边就暗下去
  const lamp = new THREE.SpotLight('#ffe6c2', 1150, 0, 0.64, 0.9, 2);
  lamp.position.set(-3.5, 25, -4.5);
  lamp.target.position.set(0, 0, 0.6);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(quality > 1 ? 2048 : 1024, quality > 1 ? 2048 : 1024);
  lamp.shadow.camera.near = 14;
  lamp.shadow.camera.far = 36;
  lamp.shadow.radius = 5;
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.02;
  scene.add(lamp, lamp.target, new THREE.HemisphereLight('#dfeaf5', '#2a1c12', 0.3));

  const half = 10.35;
  const cloth = texture(felt(), false, 7);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2), new THREE.MeshStandardMaterial({ color: '#12564b', roughness: 0.96, bumpMap: cloth, bumpScale: 1.6, envMapIntensity: 0.25 }));
  top.rotation.x = -Math.PI / 2;
  top.receiveShadow = true;
  scene.add(top);
  // 桌边一圈软垫压条，再一圈木框
  const trim = new THREE.Mesh(new THREE.RingGeometry(half * 1.34, half * 1.352, 4, 1, Math.PI / 4), new THREE.MeshStandardMaterial({ color: '#cda95f', metalness: 0.75, roughness: 0.34 }));
  trim.rotation.x = -Math.PI / 2;
  trim.position.y = 0.012;
  scene.add(trim);
  const grain = texture(wood('#6a3b20', '#1e0d05'));
  const frame = new THREE.MeshPhysicalMaterial({ map: grain, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.25, envMapIntensity: 0.7 });
  const rail = rounded(half * 2 + 2.3, 1.25, 1.15, 0.28, 5);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(rail, frame);
    const a = (i * Math.PI) / 2;
    m.position.set(Math.sin(a) * (half + 0.55), -0.1, Math.cos(a) * (half + 0.55));
    m.rotation.y = a;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  const boards = texture(wood('#33221a', '#0d0705', 8), true, 5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshStandardMaterial({ map: boards, roughness: 0.8, envMapIntensity: 0.3 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -13;
  scene.add(floor);

  // 中间的机器：黑面板，字亮着
  const face = canvas(1024, 1024);
  const screen = texture(face);
  const box = new THREE.Group();
  const shell = new THREE.Mesh(rounded(5.9, 0.5, 5.9, 0.16, 5), new THREE.MeshPhysicalMaterial({ color: '#141a1b', roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.18, envMapIntensity: 0.8 }));
  shell.castShadow = shell.receiveShadow = true;
  shell.position.y = 0.02;
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), new THREE.MeshStandardMaterial({ map: screen, emissiveMap: screen, emissive: '#ffffff', emissiveIntensity: 0.75, roughness: 0.7, envMapIntensity: 0.15, transparent: true }));
  lcd.rotation.x = -Math.PI / 2;
  lcd.position.y = 0.276;
  lcd.receiveShadow = true;
  box.add(shell, lcd);
  scene.add(box);

  const pip = (n) => {
    const c = canvas(128, 128);
    const g = c.getContext('2d');
    g.fillStyle = '#f7f2e4';
    g.fillRect(0, 0, 128, 128);
    const at = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] }[n];
    for (const [x, y] of at) { g.fillStyle = n === 1 || n === 4 ? '#b51c26' : '#1a2442'; g.beginPath(); g.arc(64 + x * 32, 64 + y * 32, n === 1 ? 21 : 13, 0, 7); g.fill(); }
    return new THREE.MeshPhysicalMaterial({ map: texture(c), roughness: 0.3, clearcoat: 0.6, envMapIntensity: 0.6 });
  };
  // 立方体六个面的顺序：+x −x +y −y +z −z；对面加起来是七
  const sides = [3, 4, 1, 6, 2, 5].map(pip);
  const dice = [0, 1].map(() => {
    const g = new THREE.BoxGeometry(0.62, 0.62, 0.62);
    const m = new THREE.Mesh(g, sides);
    m.castShadow = true;
    m.visible = false;
    scene.add(m);
    return m;
  });
  return { scene, cam, lamp, face, screen, box, dice, roll: null, shown: '', half, set: tileSet(scene, 160 + CAP, true), fit: '' };
}
function buildLayer(env) {
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.5;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  cam.position.z = 2000;
  const sun = new THREE.DirectionalLight('#fff0d8', 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.6;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.42 }));
  ground.receiveShadow = true;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#ffffff', '#8d8a75', 1.25), ground);
  return { scene, cam, sun, ground, set: tileSet(scene, CAP, true) };
}

// ---------- 开关 ----------
/** 建好就返回 true；显卡不支持就返回 false，用平面的桌子。 */
export async function start(host, fail) {
  if (gl) return true;
  onFail = fail;
  const c = canvas(2, 2);
  c.id = 'mjgl';
  c.setAttribute('aria-hidden', 'true');
  quality = matchMedia('(pointer: coarse)').matches ? 1 : 2;
  const forced = new URLSearchParams(location.search).has('3d');
  gl = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !forced });
  try {
    gl.autoClear = false;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.toneMappingExposure = 1;
    small = quality < 2;
    face = texture(await atlas(small ? 1024 : 2048));
    face.premultiplyAlpha = true;
    const pm = new THREE.PMREMGenerator(gl);
    const room = studio();
    light = pm.fromScene(room, 0.03);
    room.traverse(wipe);
    pm.dispose();
    P = buildLayer(light.texture);
    P.sun.shadow.mapSize.setScalar(quality > 1 ? 2048 : 1024);
    const mine = gl;
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (gl === mine) fall(); });
    host.prepend(c);
    return true;
  } catch (e) { stop(); throw e; }
}
function wipe(o) {
  o.geometry?.dispose();
  o.shadow?.map?.dispose();
  for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture) scrap(v); m.dispose(); }
  if (o.isInstancedMesh) o.dispose();
}
function scrap(t) { t.dispose(); if (t.image?.getContext) t.image.width = t.image.height = 0; }
/** 全拆掉，显存和画布都还回去。 */
export function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
  const was = gl;
  gl = null;
  for (const s of [T, P]) s?.scene.traverse(wipe);
  if (face) scrap(face);
  light?.dispose();
  T = P = face = light = head = mid = null;
  W = H = 0;
  wide = false;
  slow = [];
  tiles.clear();
  if (!was) return;
  was.dispose();
  was.forceContextLoss();
  was.domElement.remove();
  was.domElement.width = was.domElement.height = 0;
}
function fall() { stop(); onFail(); }
/** 换了语言，牌角上的字母要重画。 */
export async function repaint() { if (!gl) return; const old = face.image; face.image = await atlas(small ? 1024 : 2048); face.needsUpdate = true; old.width = old.height = 0; if (T) T.shown = ''; ask(); }
/** 给反光用的小房间：几块灯。 */
function studio() {
  const s = new THREE.Scene();
  const add = (x, y, z, w, h, d, c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
  const room = new THREE.Mesh(new THREE.BoxGeometry(30, 20, 30), new THREE.MeshBasicMaterial({ color: '#5a5048', side: THREE.BackSide }));
  s.add(room);
  add(0, 9.5, 0, 9, 0.3, 9, '#fff1d6', 9);
  add(-13, 3, -6, 0.3, 9, 7, '#dbe9ff', 3.2);
  add(13, 4, 4, 0.3, 6, 5, '#ffd9a8', 2.2);
  add(0, 3, 14, 12, 5, 0.3, '#ffffff', 1.2);
  return s;
}
export const running = () => !!gl;
export function clear() { tiles.clear(); if (T) { T.shown = ''; T.roll = null; T.dice.forEach((d) => (d.visible = false)); T.fit = ''; } }

// ---------- 摆位置 ----------
const seen = new Set();
let walls = [];
export function begin(w, h, big) {
  if (big && !T) { T = buildTable(light.texture); W = 0; } // 手机用不着整张桌子，不建
  if (w !== W || h !== H) {
    W = w;
    H = h;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, quality ? 2 : 1));
    gl.setSize(W, H);
    const c = P.cam;
    Object.assign(c, { left: -W / 2, right: W / 2, top: H / 2, bottom: -H / 2 });
    c.updateProjectionMatrix();
    const s = Math.max(W, H);
    P.sun.position.set(-s * 0.22, s * 0.42, s * 1.1);
    Object.assign(P.sun.shadow.camera, { left: -W * 0.6, right: W * 0.6, top: H * 0.7, bottom: -H * 0.7, near: 1, far: s * 3 });
    P.sun.shadow.camera.updateProjectionMatrix();
    P.ground.scale.set(W * 1.4, H * 1.6, 1);
    P.ground.rotation.x = -LIE;
    if (T) T.fit = '';
  }
  wide = big;
  seen.clear();
  walls = [];
}
/** 把桌子放进 left–right、top–bottom 这块地方，居中。 */
export function fit(left, right, top, bottom) {
  const key = [W, H, left, right, top, bottom].map(Math.round).join();
  if (key === T.fit) return;
  T.fit = key;
  const c = T.cam;
  c.aspect = W / H;
  const a = 0.6; // 视线离正上方的角度
  c.position.set(0, Math.cos(a) * 72, Math.sin(a) * 72);
  c.lookAt(0, 0, 0);
  c.updateMatrixWorld();
  c.updateProjectionMatrix();
  const b = [9, 9, -9, -9];
  const e = T.half + 0.95;
  const v = new V3();
  // 靠自己这边的空地留给手牌，手牌就像摆在桌沿上
  for (const x of [-e, e]) for (const z of [-e, 8.9]) for (const y of [0.4, z < 0 ? 1.35 : 0.4]) {
    v.set(x, y, z).project(c);
    b[0] = Math.min(b[0], v.x); b[1] = Math.min(b[1], v.y); b[2] = Math.max(b[2], v.x); b[3] = Math.max(b[3], v.y);
  }
  const ww = ((right - left) / W) * 2;
  const hh = ((bottom - top) / H) * 2;
  const s = Math.min(ww / (b[2] - b[0]), hh / (b[3] - b[1]));
  const cx = (left + right) / W - 1;
  const cy = 1 - (top + bottom) / H;
  const m = new THREE.Matrix4().set(s, 0, 0, cx - (s * (b[0] + b[2])) / 2, 0, s, 0, cy - (s * (b[1] + b[3])) / 2, 0, 0, 1, 0, 0, 0, 0, 1);
  c.projectionMatrix.premultiply(m);
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
}
/** 桌上的点（单位是牌宽，y 朝自己）在屏幕上的位置。 */
export function screenOf(x, y, h = 0) {
  const v = new V3(x, h, y).project(T.cam);
  return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
}
function under(px, py, h) {
  const v = new V3((px / W) * 2 - 1, 1 - (py / H) * 2, 0.5).unproject(T.cam);
  const o = T.cam.position;
  const d = v.sub(o);
  const k = (h - o.y) / d.y;
  return new V3(o.x + d.x * k, h, o.z + d.z * k);
}
const FLAT = turnBy(X, -Math.PI / 2);
const has = (cls, w) => (' ' + cls + ' ').includes(' ' + w + ' ');
/** layer：'T' 用桌上的坐标，'P' 用屏幕坐标。 */
export function put(k, t, pose, turn, x, y, w, cls = '', layer = 'P', rot = 0, alpha = 1) {
  seen.add(k);
  let p;
  let q;
  let s = w;
  const yaw = turnBy(Y, (-turn * Math.PI) / 2 - (rot * Math.PI) / 180);
  const top = has(cls, 'top') ? 1 : 0;
  if (layer === 'T' && has(cls, 'px')) { const u = under(x, y, 0); x = u.x; y = u.z; s = w / ppu(u); }
  if (layer === 'T') {
    const d = DEEP * s;
    if (pose === 'up') { p = new V3(x, d * (0.5 + top) + (has(cls, 'high') ? 0.45 : 0), y); q = yaw.multiply(FLAT); }
    else if (pose === 'down') { p = new V3(x, d * (0.5 + top), y); q = yaw.multiply(turnBy(X, Math.PI / 2)); }
    else {
      const a = { back: Math.PI, left: Math.PI + Math.PI / 2, right: Math.PI / 2 }[pose];
      p = new V3(x, (TALL * s) / 2, y);
      q = turnBy(Y, pose === 'right' ? Math.PI / 2 : pose === 'left' ? -Math.PI / 2 : a);
    }
  } else {
    // 手牌站在往后倒的桌面上，其他的躺着
    const X0 = x - W / 2;
    const Y0 = H / 2 - y;
    const d = DEEP * s;
    if (pose === 'own') {
      p = new V3(X0, Y0, ground(Y0 - (TALL * s) / 2) + d);
      q = turnBy(X, LEAN);
    } else {
      const base = turnBy(X, -LIE);
      p = new V3(X0, (Y0 - Math.sin(LIE) * d) / Math.cos(LIE), d * (0.5 + top)).applyQuaternion(base);
      p.x = X0;
      q = base.multiply(turnBy(Z, (-turn * Math.PI) / 2 - (rot * Math.PI) / 180));
      if (pose === 'down') q.multiply(turnBy(Y, Math.PI));
    }
  }
  const look = [t, has(cls, 'dim') ? 0.42 : 1, has(cls, 'on') || has(cls, 'fresh') ? 1 : has(cls, 'new') ? 0.45 : has(cls, 'over') ? 0.25 : 0, has(cls, 'same') ? 1 : 0];
  let o = tiles.get(k);
  if (!o) {
    o = { layer, p: p.clone(), q: q.clone(), s, t0: 0, look, hide: alpha === 0 };
    tiles.set(k, o);
    const from = wide && layer === 'T' && !has(cls, 'px') ? head : null;
    if (from) { o.p.copy(from.p); o.q.copy(from.q); o.s = from.s; }
    else if (wide && layer === 'P' && head) { const c = cross(head, 'T'); o.p.copy(c.p); o.q.copy(c.q); o.s = c.s; }
    else if (!wide && layer === 'P' && mid && !has(cls, 'loose')) { o.p.copy(mid); o.s = s * 0.8; }
  } else if (o.layer !== layer) {
    const c = cross(o, o.layer);
    Object.assign(o, c, { layer, to: null });
  }
  o.hide = alpha === 0;
  o.look = look;
  if (!o.to || o.to.p.distanceToSquared(p) > 1e-5 * s * s || Math.abs(o.to.s - s) > 1e-3 * s || Math.abs(o.to.q.dot(q)) < 0.9999) {
    o.from = { p: o.p.clone(), q: o.q.clone(), s: o.s };
    o.to = { p, q, s };
    o.t0 = performance.now();
    const far = o.from.p.distanceTo(p) / s;
    o.lift = has(cls, 'loose') || has(cls, 'mine') ? 0 : Math.min(1.5, far * 0.12);
  }
}
const ground = (y) => -y * Math.tan(LIE); // P 层桌面在这个高度离人多近
let head = null; // 下一张要摸的牌在牌墙的什么地方
let mid = null;
export const middle = (x, y) => { mid = new V3(x - W / 2, H / 2 - y, ground(H / 2 - y) + 40); };
/** 桌上一个单位在屏幕上有多宽。 */
function ppu(p) { const a = p.clone().project(T.cam); const b = p.clone().add(X).project(T.cam); return (Math.abs(a.x - b.x) * W) / 2; }
/** 一张牌从一层搬到另一层，看上去要在同一个地方。 */
function cross(o, from) {
  if (from === 'T') {
    const s = screenOf(o.p.x, o.p.z, o.p.y);
    return { p: new V3(s.x - W / 2, H / 2 - s.y, ground(H / 2 - s.y) + 90), q: turnBy(X, -LIE), s: o.s * ppu(o.p) };
  }
  const p = under(o.p.x + W / 2, H / 2 - o.p.y, 1.6);
  return { p, q: turnBy(X, -0.6), s: o.s / ppu(p) };
}
/** 一墩牌：n 张，按桌上的坐标。 */
export function stack(x, y, side, n, s, next) {
  for (let i = 0; i < n; i++) walls.push([x, y, side, i, s]);
  if (next) {
    const d = DEEP * s;
    head = { p: new V3(x, d * (0.5 + Math.max(0, n - 1)), y), q: turnBy(Y, side ? Math.PI / 2 : 0).multiply(turnBy(X, Math.PI / 2)), s };
  }
}
export const noWall = () => { head = null; };

// ---------- 中间的机器 ----------
export function console3d({ show, left, winds, now, round, word, dice, rollKey }) {
  T.box.visible = show;
  const key = JSON.stringify([left, winds, now, round, word]);
  if (key !== T.shown) {
    T.shown = key;
    const g = T.face.getContext('2d');
    g.clearRect(0, 0, 1024, 1024);
    g.fillStyle = '#0b1112';
    g.beginPath();
    g.roundRect(8, 8, 1008, 1008, 60);
    g.fill();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const serif = "'Noto Serif SC', 'Songti SC', Georgia, serif";
    const sans = "'Noto Sans SC', 'PingFang SC', system-ui, sans-serif";
    winds.forEach((w, s) => {
      g.save();
      g.translate(512, 512);
      g.rotate((-s * Math.PI) / 2);
      const on = now === s;
      // 轮到谁，谁面前的灯条亮
      g.fillStyle = on ? '#ffb84a' : '#26383a';
      g.shadowColor = '#ff9a1f';
      g.shadowBlur = on ? 36 : 0;
      g.beginPath();
      g.roundRect(-250, 458, 500, 18, 9);
      g.fill();
      g.shadowBlur = on ? 24 : 0;
      g.fillStyle = on ? '#ffc766' : '#7f9b98';
      g.font = `900 104px ${serif}`;
      g.fillText(w, 0, 384);
      g.restore();
    });
    g.fillStyle = '#f5efdf';
    g.font = `900 200px ${serif}`;
    g.fillText(String(left), 512, 372);
    g.fillStyle = '#9fb8b3';
    g.font = `500 50px ${sans}`;
    g.fillText(word, 512, 492);
    if (round) g.fillText(round, 512, 246);
    T.screen.needsUpdate = true;
  }
  T.dice.forEach((d) => (d.visible = show && !!dice));
  if (dice && T.roll?.key !== rollKey) {
    const up = { 1: turnBy(X, 0), 6: turnBy(X, Math.PI), 2: turnBy(X, -Math.PI / 2), 5: turnBy(X, Math.PI / 2), 3: turnBy(Z, Math.PI / 2), 4: turnBy(Z, -Math.PI / 2) };
    T.roll = {
      key: rollKey, t0: performance.now(), done: false,
      list: dice.map((n, i) => ({ q: turnBy(Y, i ? 0.5 : -0.35).multiply(up[n]), axis: new V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), spin: 14 + Math.random() * 8, x: i ? 0.55 : -0.55, z: i ? 1.32 : 1.2 }))
    };
  }
}

// ---------- 画 ----------
export function end() {
  for (const k of tiles.keys()) if (!seen.has(k)) tiles.delete(k);
  ask();
}
let still = 0;
let slow = [];
function ask() { still = 0; if (!raf) raf = requestAnimationFrame(draw); }
const M = new THREE.Matrix4();
const S3 = new V3();
const lift = new V3();
function span() { const t = getComputedStyle(gl.domElement).getPropertyValue('--t'); return Math.max(1, parseFloat(t) * 1000 || 360); }
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let last = 0;
function draw(now) {
  raf = 0;
  if (!gl) return;
  const time = calm.matches ? 1 : span();
  let moving = false;
  const n = { T: 0, P: 0 };
  const add = (set, L, p, q, s, look) => {
    const i = n[L]++;
    if (i >= set.mesh.instanceMatrix.count) return;
    set.mesh.setMatrixAt(i, M.compose(p, q, S3.setScalar(s)));
    set.info.setXYZW(i, look[0], look[1], look[2], look[3]);
  };
  const sets = { T: T?.set, P: P.set };
  for (const o of tiles.values()) {
    if (o.to) {
      const a = clamp((performance.now() - o.t0) / time, 0, 1);
      const e = 1 - (1 - a) ** 3;
      o.p.lerpVectors(o.from.p, o.to.p, e);
      o.q.slerpQuaternions(o.from.q, o.to.q, e);
      o.s = o.from.s + (o.to.s - o.from.s) * e;
      if (a < 1) moving = true;
      if (o.lift && a < 1) { lift.set(0, 0, 0)[o.layer === 'T' ? 'y' : 'z'] = Math.sin(a * Math.PI) * o.lift * o.s; o.p.add(lift); }
    }
    if (!o.hide) add(sets[o.layer], o.layer, o.p, o.q, o.s, o.look);
  }
  if (wide) {
    const p = new V3();
    for (const [x, y, side, i, s] of walls) add(T.set, 'T', p.set(x, DEEP * s * (i + 0.5), y), turnBy(Y, side ? Math.PI / 2 : 0).multiply(turnBy(X, Math.PI / 2)), s * 0.985, [-1, 1, 0, 0]);
    if (T.roll && T.box.visible) {
      const a = calm.matches ? 1 : clamp((performance.now() - T.roll.t0) / 750, 0, 1);
      const left = (1 - a) ** 2;
      T.roll.list.forEach((r, i) => {
        const d = T.dice[i];
        d.position.set(r.x + left * (i ? 2.2 : -2.4), 0.276 + 0.31 + Math.abs(Math.sin(a * 9.4)) * 1.3 * left, r.z + left * 1.4);
        d.quaternion.copy(r.q).premultiply(turnBy(r.axis, left * r.spin));
      });
      if (a < 1) moving = true;
    }
  }
  for (const L of T ? ['T', 'P'] : ['P']) {
    const { mesh, info } = sets[L];
    mesh.count = Math.min(n[L], mesh.instanceMatrix.count);
    mesh.instanceMatrix.needsUpdate = true;
    info.needsUpdate = true;
  }
  gl.setClearColor(0x000000, 0);
  gl.clear();
  if (wide) { gl.render(T.scene, T.cam); gl.clearDepth(); }
  gl.render(P.scene, P.cam);
  gl.domElement.dataset.frames = Number(gl.domElement.dataset.frames || 0) + 1;
  // 机器吃不消就先降清晰度，还不行就换回平面的桌子
  if (moving && last && now - last < 400) { // 间隔更长多半是窗口被挡住了，不是机器慢
    slow.push(now - last);
    if (slow.length >= 24) {
      const mean = slow.reduce((a, b) => a + b, 0) / slow.length;
      slow = [];
      if (mean > 70 && !new URLSearchParams(location.search).has('3d')) {
        if (quality > 0) { quality = 0; gl.setPixelRatio(1); if (T) { T.lamp.shadow.mapSize.setScalar(1024); T.lamp.shadow.map?.dispose(); T.lamp.shadow.map = null; } } else return fall();
      }
    }
  }
  last = moving ? now : 0;
  if (moving || still++ < 1) raf = requestAnimationFrame(draw);
}
