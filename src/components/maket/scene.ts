// Adegan three.js maket tiga galon. 1 satuan = 1 cm. Air mengalir dari kiri ke kanan.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { HOUSES, SPILL_CM, floodedIds, overflowFill } from "@/lib/maket.mjs";

export type CameraName = "wide" | "side" | "top";

export interface Label {
  id: string;
  text: string;
  at: THREE.Vector3;
}

const WATER = 0xd8360c;
const RED = 0xc62828;

// Saluran: setengah oval. Bibir potongan di y=22, dalam 18 cm, dasar di y=4.
const RIM = 22;
const DEPTH = 18;
const FLOOR = RIM - DEPTH;
const HALF_WIDTH = 13;
const X0 = -4;
const X_SHOULDER = 34;
const X_NECK = 45;
const X_END = 49;
const NECK_RADIUS = 2.4;

const PIPE_END = new THREE.Vector3(-0.5, 27, 0);
const BASIN = new THREE.Vector3(58, 0, 0);

/** Setengah lebar dan dasar penampang saluran pada posisi x. */
function section(x: number) {
  if (x <= X_SHOULDER) return { half: HALF_WIDTH, bottom: FLOOR };
  const t = Math.min(1, (x - X_SHOULDER) / (X_NECK - X_SHOULDER));
  const ease = 1 - Math.cos((t * Math.PI) / 2);
  return {
    half: HALF_WIDTH - (HALF_WIDTH - NECK_RADIUS) * ease,
    bottom: FLOOR + (SPILL_CM - 0.4) * ease,
  };
}

const XS = [...Array.from({ length: 20 }, (_, i) => X0 + ((X_SHOULDER - X0) * i) / 19), ...Array.from({ length: 16 }, (_, i) => X_SHOULDER + ((X_NECK - X_SHOULDER) * (i + 1)) / 16)];
const ARC = 28;

/** Plastik bening: pantulan lingkungan dan lapisan mengilap; opasitas rendah agar air terlihat. */
function plastic(color = 0xa9d4fb, base = 0.07, edge = 0.5) {
  return new THREE.MeshPhysicalMaterial({
    color,
    transparent: true,
    opacity: base + edge * 0.28,
    roughness: 0.04,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.4,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

const solid = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.02 });

function lathe(profile: [number, number][], material: THREE.Material) {
  return new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 96), material);
}

function ring(radius: number, y: number, material: THREE.Material, thickness = 0.35) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, thickness, 12, 96), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

function line(points: THREE.Vector3[], color: number, dashed = false) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = dashed ? new THREE.LineDashedMaterial({ color, dashSize: 1.2, gapSize: 1 }) : new THREE.LineBasicMaterial({ color });
  const result = new THREE.Line(geometry, material);
  if (dashed) result.computeLineDistances();
  return result;
}

function bar(from: THREE.Vector3, to: THREE.Vector3, radius: number, material: THREE.Material) {
  const length = from.distanceTo(to);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 20), material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return mesh;
}

/** Titik penampang saluran: sudut 0..PI dari dinding depan, lewat dasar, ke dinding belakang. */
function arcPoint(x: number, from: number, i: number, inset: number) {
  const { half, bottom } = section(x);
  const angle = from + ((Math.PI - 2 * from) * i) / ARC;
  return new THREE.Vector3(x, RIM - (RIM - bottom - inset) * Math.sin(angle), (half - inset) * Math.cos(angle));
}

function mesh(points: THREE.Vector3[], index: number[], material: THREE.Material) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

/** Kulit antara dua deret penampang. */
function loft(rows: THREE.Vector3[][], material: THREE.Material) {
  const width = rows[0].length;
  const index: number[] = [];
  for (let r = 0; r + 1 < rows.length; r++)
    for (let i = 0; i + 1 < width; i++) {
      const a = r * width + i;
      index.push(a, a + width, a + 1, a + 1, a + width, a + width + 1);
    }
  return mesh(rows.flat(), index, material);
}

function fan(points: THREE.Vector3[], material: THREE.Material) {
  const index: number[] = [];
  for (let i = 1; i + 1 < points.length; i++) index.push(0, i, i + 1);
  return mesh(points, index, material);
}

function channel() {
  const group = new THREE.Group();
  const skin = plastic();
  group.add(loft(XS.map((x) => Array.from({ length: ARC + 1 }, (_, i) => arcPoint(x, 0, i, 0))), skin));
  group.add(fan(Array.from({ length: ARC + 1 }, (_, i) => arcPoint(X0, 0, i, 0)), skin));
  // Bibir potongan dan rusuk galon.
  for (const side of [0, ARC]) group.add(line(XS.map((x) => arcPoint(x, 0, side, 0)), 0x4f8fc4));
  for (const x of [X0, 2, 8, 14, 20, 26, 32]) group.add(line(Array.from({ length: ARC + 1 }, (_, i) => arcPoint(x, 0, i, -0.05)), 0x8fb9d9));
  // Leher utuh dengan cincin biru; tutupnya dilepas dan menggantung.
  group.add(bar(new THREE.Vector3(X_NECK - 0.5, RIM, 0), new THREE.Vector3(X_END, RIM, 0), NECK_RADIUS, plastic(0x9fd0ff, 0.15, 0.6)));
  const collar = new THREE.Mesh(new THREE.TorusGeometry(NECK_RADIUS + 0.15, 0.45, 8, 32), solid(0x1a97dc));
  collar.rotation.y = Math.PI / 2;
  collar.position.set(X_NECK + 1.5, RIM, 0);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(NECK_RADIUS, NECK_RADIUS, 1.6, 24), solid(0x1a97dc));
  cap.position.set(X_END - 0.5, RIM + 6, -3);
  group.add(collar, cap, line([new THREE.Vector3(X_NECK + 1.5, RIM + 2.4, -0.5), new THREE.Vector3(X_END - 1.5, RIM + 5, -2), cap.position.clone()], 0x1a97dc));
  // Dudukan dari potongan galon.
  for (const x of [2, 26]) {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(3, FLOOR, 16), plastic(0xbfe0ff, 0.18, 0.4));
    stand.position.set(x, FLOOR / 2, 0);
    group.add(stand);
  }
  return group;
}

function reservoir() {
  const group = new THREE.Group();
  const skin = plastic();
  // Dasar: potongan atas galon, leher menghadap ke atas.
  const base = new THREE.Group();
  base.add(lathe([[13, 0], [13, 5], [11.5, 11], [7, 16], [2.8, 18], [2.6, 21]], skin));
  base.add(ring(13, 0.4, skin), ring(13, 5, skin), ring(2.8, 18.5, solid(0x1a97dc), 0.4));
  // Galon terbalik: leher di bawah.
  const bottle = new THREE.Group();
  bottle.position.y = 19;
  bottle.add(lathe([[2.4, 0], [2.4, 4], [5, 7], [11, 12.5], [14, 18], [14, 38], [13.4, 42], [0.1, 42]], skin));
  for (const y of [22, 27, 32, 37]) bottle.add(ring(14, y, skin));
  bottle.add(ring(2.6, 2.5, solid(0x1a97dc), 0.4));
  const label = new THREE.Mesh(new THREE.CylinderGeometry(14.1, 14.1, 6, 48, 1, true), new THREE.MeshLambertMaterial({ color: 0xf3f6f8, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
  label.position.y = 38;
  bottle.add(label);
  group.add(base, bottle);
  group.position.x = -24;
  return group;
}

/** Air galon tampungan: bentuknya mengikuti dinding sampai tinggi tertentu. */
function reservoirWater(material: THREE.Material, top: number) {
  const wall: [number, number][] = [[0.1, 0.3], [2.1, 0.3], [2.1, 4], [4.7, 7], [10.7, 12.5], [13.7, 18]];
  const profile: [number, number][] = [...wall.filter(([, y]) => y < top)];
  const radiusAt = (y: number) => {
    const i = wall.findIndex(([, wy]) => wy >= y);
    if (i <= 0) return 13.7;
    const [r0, y0] = wall[i - 1];
    const [r1, y1] = wall[i];
    return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0 || 1);
  };
  profile.push([radiusAt(top), top], [0.1, top]);
  const water = lathe(profile, material);
  water.position.set(-24, 19, 0);
  return water;
}

function textTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Papan duga putih di dekat dinding belakang saluran; 0 = air menutup dasar. */
function gauge() {
  const height = 18;
  const texture = textTexture(160, 960, (ctx) => {
    const px = (cm: number) => 940 - (cm / height) * 920;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 160, 960);
    ctx.fillStyle = "#0d2138";
    ctx.font = "bold 64px sans-serif";
    ctx.textBaseline = "middle";
    for (let cm = 0; cm <= 16; cm += 2) {
      ctx.fillRect(0, px(cm) - 4, 70, 8);
      ctx.fillText(String(cm), 82, Math.min(930, px(cm)));
    }
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4, height), new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.95 }));
  // Digambar sesudah air agar angkanya tetap terbaca.
  board.renderOrder = 2;
  // Skala tekstur: 0 cm di y=FLOOR.
  board.position.set(5, FLOOR + height / 2 - height * (20 / 960), -9.5);
  return board;
}

/** Letak undakan: berjejer ke samping, makin ke kanan makin tinggi. */
const PLOT_X = [0, 22, 44];
const PLOT_Z = -48;
const FLOOD_TOP = 2;

function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
}

/** Rumah dengan atap pelana, pintu, jendela di depan dan samping, serta cerobong. */
function house(body: THREE.Material) {
  const group = new THREE.Group();
  group.add(box(8, 5.2, 6.4, body, 0, 2.6, 0));
  const gable = new THREE.Shape([new THREE.Vector2(-4.8, 0), new THREE.Vector2(4.8, 0), new THREE.Vector2(0, 3.6)]);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 7.6, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2 }), solid(0x9c3b24));
  roof.position.set(0, 5.2, -3.8);
  group.add(roof, box(1, 2.4, 1, solid(0x6b4a3a), 2.4, 7.8, -1.5));
  const glass = new THREE.MeshStandardMaterial({ color: 0x1d4f86, roughness: 0.15, metalness: 0.3 });
  const frame = solid(0xffffff);
  group.add(box(2, 3.4, 0.25, solid(0x6b4a3a), -1.8, 1.7, 3.28), box(0.3, 0.3, 0.2, solid(0xf2ae00), -1.2, 1.7, 3.45));
  group.add(box(2.4, 2.2, 0.2, frame, 1.8, 2.8, 3.25), box(2, 1.8, 0.25, glass, 1.8, 2.8, 3.3));
  for (const side of [-1, 1]) group.add(box(0.2, 2.2, 2.4, frame, side * 4.05, 2.8, 0), box(0.25, 1.8, 2, glass, side * 4.1, 2.8, 0));
  return group;
}

function tree(x: number, y: number, z: number, size: number) {
  const group = new THREE.Group();
  const leaf = solid(0x3f8f3a);
  group.add(bar(new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + size * 1.6, z), size * 0.22, solid(0x6b4a3a)));
  for (const [dx, dy, dz, r] of [[0, 2.2, 0, 1.1], [0.6, 1.7, 0.4, 0.75], [-0.6, 1.8, -0.3, 0.8]]) {
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(size * r, 2), leaf);
    ball.position.set(x + dx * size, y + dy * size, z + dz * size);
    group.add(ball);
  }
  return group;
}

/** Tiga undakan tanah berumput seperti sawah berteras; rumah berdiri di atasnya, lantai sejajar papan duga. */
function houses() {
  const group = new THREE.Group();
  const board = new THREE.Group(); // tanah berundak
  const soil = solid(0x8a5a38);
  const strata = solid(0x70452a);
  const grass = solid(0x6aa84f);
  const bund = solid(0x8aa84a);
  const rice = solid(0x4f9a35);
  const paddy = new THREE.MeshStandardMaterial({ color: 0x7fb4a0, roughness: 0.12, metalness: 0.2 });
  const bodies = new Map<string, THREE.MeshStandardMaterial>();
  const items: THREE.Group[] = [];
  const sheets = new Map<string, THREE.Mesh>();
  const sheetMaterial = new THREE.MeshPhysicalMaterial({ color: WATER, transparent: true, opacity: 0.55, roughness: 0.08, clearcoat: 1, depthWrite: false });

  HOUSES.forEach((info, i) => {
    const x = PLOT_X[i];
    const top = FLOOR + info.floorCm;
    board.add(box(15, top - 0.8, 18, soil, x, (top - 0.8) / 2, PLOT_Z), box(15, 0.8, 18, grass, x, top - 0.4, PLOT_Z));
    // Pematang, petak sawah kecil di depan rumah, dan garis lapisan tanah di muka undakan.
    board.add(box(15, 0.6, 0.7, bund, x, top + 0.3, PLOT_Z + 8.65), box(0.7, 0.6, 18, bund, x - 7.15, top + 0.3, PLOT_Z));
    board.add(box(13, 0.15, 4.4, paddy, x, top + 0.05, PLOT_Z + 5.9));
    for (let y = 3; y < top - 1.5; y += 3.5) board.add(box(15.1, 0.35, 18.1, strata, x, y, PLOT_Z));
    for (let k = 0; k < 18; k++) {
      const stalk = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.1, 5), rice);
      stalk.position.set(x - 5.6 + (k % 9) * 1.4, top + 0.55, PLOT_Z + 4.9 + Math.floor(k / 9) * 2);
      board.add(stalk);
    }

    const body = solid(0xfdf6e8);
    bodies.set(info.id, body);
    const item = new THREE.Group();
    const home = house(body);
    home.position.set(x - 0.5, top, PLOT_Z - 2);
    item.add(home, tree(x + 5.6, top, PLOT_Z - 6, 1.6));
    item.add(line([new THREE.Vector3(5, top, -9.5), new THREE.Vector3(x, top, PLOT_Z + 9.2)], 0xc62828, true));
    items.push(item);

    const sheet = box(14.6, 1, 17.6, sheetMaterial, x, top, PLOT_Z);
    sheet.visible = false;
    sheets.set(info.id, sheet);
    group.add(item, sheet);
  });
  board.add(tree(-3, 0, PLOT_Z - 4, 2.4), tree(50, 0, PLOT_Z - 5, 2.8));
  group.add(board);
  return { group, board, items, bodies, sheets };
}

function basin() {
  const group = new THREE.Group();
  const skin = plastic(0xbfe0ff, 0.1, 0.55);
  group.add(lathe([[0.1, 1.5], [3, 2.5], [6, 0.2], [10.5, 0.6], [11, 3], [11, 14]], skin));
  group.add(ring(11, 3.5, skin), ring(11, 7, skin), ring(11, 14, plastic(0x6fb7ea, 0.6, 0.4)));
  group.position.copy(BASIN);
  return group;
}

/** HP di penyangga sebagai CCTV, menghadap papan rumah. */
function phone() {
  const group = new THREE.Group();
  const at = new THREE.Vector3(47, 42, 24);
  const target = new THREE.Vector3(23, 18, -48);
  const body = new THREE.Group();
  body.add(new THREE.Mesh(new THREE.BoxGeometry(10, 5, 0.8), solid(0x1b1f24)));
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.7, 20), solid(0x1a97dc));
  lens.position.set(-3.5, 1.3, 0.45);
  body.add(lens);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(9.3, 4.4),
    new THREE.MeshBasicMaterial({
      toneMapped: false,
      map: textTexture(372, 176, (ctx) => {
        const glow = ctx.createLinearGradient(0, 0, 372, 176);
        glow.addColorStop(0, "#1b6fb8");
        glow.addColorStop(0.55, "#0f3f73");
        glow.addColorStop(1, "#0a2747");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 372, 176);
        // Garis pantau tipis dan tanda rekam.
        ctx.strokeStyle = "rgba(190,230,255,0.55)";
        ctx.lineWidth = 4;
        ctx.strokeRect(70, 38, 232, 100);
        ctx.fillStyle = "#ff5a4a";
        ctx.beginPath();
        ctx.arc(34, 30, 9, 0, Math.PI * 2);
        ctx.fill();
        // Titik lensa depan di sudut layar.
        ctx.fillStyle = "#05080c";
        ctx.beginPath();
        ctx.arc(344, 24, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#7fd0ff";
        ctx.beginPath();
        ctx.arc(340, 20, 4, 0, Math.PI * 2);
        ctx.fill();
      }),
    }),
  );
  screen.position.z = -0.42;
  screen.rotation.y = Math.PI;
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(10.9, 5.9),
    new THREE.MeshBasicMaterial({ color: 0x6fc4ff, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  halo.position.z = -0.41;
  halo.rotation.y = Math.PI;
  body.add(halo, screen);
  screen.position.z = -0.43;
  body.position.copy(at);
  body.lookAt(target);
  const grey = solid(0x8a96a3);
  group.add(body, bar(new THREE.Vector3(47, 0, 24), new THREE.Vector3(47, 39.5, 24), 0.5, grey), bar(new THREE.Vector3(47, 0, 24), new THREE.Vector3(47, 0.8, 24), 4, grey));
  for (const point of [new THREE.Vector3(0, 17, -46), new THREE.Vector3(22, 20, -46), new THREE.Vector3(44, 25, -46)]) {
    group.add(line([at.clone(), point], 0x0b5aa8, true));
  }
  return group;
}

export const LABELS: Label[] = [
  { id: "reservoir", text: "Reservoir (inverted gallon)", at: new THREE.Vector3(-24, 65, 0) },
  { id: "pipe", text: "Outlet pipe", at: new THREE.Vector3(-10, 25, 6) },
  { id: "channel", text: "Channel (gallon cut lengthwise)", at: new THREE.Vector3(14, 0, 13) },
  { id: "basin", text: "Overflow basin", at: new THREE.Vector3(58, -3, 11) },
  { id: "phone", text: "Phone as CCTV", at: new THREE.Vector3(47, 48, 24) },
  { id: "gauge", text: "Water gauge (cm)", at: new THREE.Vector3(-6, 8, -9) },
  ...HOUSES.map((h, i) => ({ id: h.id, text: `House ${h.id}\n${h.who}`, at: new THREE.Vector3(PLOT_X[i] - 0.5, FLOOR + h.floorCm + 13.5, PLOT_Z - 2) })),
];

const VIEWS: Record<CameraName, { position: [number, number, number]; target: [number, number, number] }> = {
  wide: { position: [-8, 106, 160], target: [13, 20, -12] },
  side: { position: [13, 80, 200], target: [13, 22, -10] },
  top: { position: [13, 235, -4], target: [13, 0, -16] },
};

export function createScene(canvas: HTMLCanvasElement, { interactive, hd = false }: { interactive: boolean; hd?: boolean }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new THREE.Scene();
  scene.background = textTexture(8, 512, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, "#9fc7ea");
    sky.addColorStop(0.55, "#e6f2fb");
    sky.addColorStop(1, "#f7fbfe");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 8, 512);
  });
  const generator = new THREE.PMREMGenerator(renderer);
  scene.environment = generator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  generator.dispose();
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 5, 900);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8fa3b8, 0.7));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  sun.position.set(-60, 130, 90);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -90, right: 100, top: 100, bottom: -80, near: 20, far: 320 });
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(420, 96), new THREE.MeshStandardMaterial({ color: 0xb9cbdc, roughness: 0.55, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.2;
  floor.receiveShadow = true;
  scene.add(floor);

  const homes = houses();
  const parts = { gauge: gauge(), reservoir: reservoir(), channel: channel(), basin: basin(), phone: phone(), pipe: new THREE.Group() };
  scene.add(homes.group, ...Object.values(parts));

  // Pipa putih pendek dengan lem di sambungan dan tutup oranye.
  const pipeStart = new THREE.Vector3(-13.5, 33, 0);
  parts.pipe.add(bar(pipeStart, PIPE_END, 1.1, solid(0xf4f4f0)));
  for (const [dx, dy, dz, r] of [[0, 0, 0, 2], [0.8, 0.6, 1, 1.2], [0.6, -0.9, -0.8, 1.3], [1.4, -0.2, 0.2, 1.4]]) {
    const glue = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), solid(0xf7f5ea));
    glue.position.set(pipeStart.x + dx, pipeStart.y + dy, pipeStart.z + dz);
    parts.pipe.add(glue);
  }
  const along = PIPE_END.clone().sub(pipeStart).normalize();
  parts.pipe.add(bar(PIPE_END, PIPE_END.clone().addScaledVector(along, 2), 1.7, solid(0xf47c20)));

  const waterMaterial = new THREE.MeshPhysicalMaterial({ color: WATER, transparent: true, opacity: 0.8, roughness: 0.12, clearcoat: 1, envMapIntensity: 0.5, emissive: WATER, emissiveIntensity: 0.12, side: THREE.DoubleSide, depthWrite: false });
  const surfaceMaterial = new THREE.MeshPhysicalMaterial({ color: 0xee5a18, transparent: true, opacity: 0.72, roughness: 0.04, clearcoat: 1, envMapIntensity: 1, side: THREE.DoubleSide, depthWrite: false });

  const channelWater = new THREE.Group();
  const basinWater = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 1, 48), waterMaterial);
  let tankWater = reservoirWater(waterMaterial, 31);
  scene.add(channelWater, basinWater, tankWater);

  const dropGeometry = new THREE.SphereGeometry(0.55, 10, 8);
  const drops = Array.from({ length: 5 }, () => new THREE.Mesh(dropGeometry, solid(WATER)));
  scene.add(...drops);
  const stream = Array.from({ length: 22 }, () => new THREE.Mesh(dropGeometry, solid(WATER)));
  scene.add(...stream);

  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m === floor) return;
    m.castShadow = m.receiveShadow = !(m.material as THREE.Material).transparent;
  });

  const dispose = (object: THREE.Object3D) => object.traverse((o) => (o as THREE.Mesh).geometry?.dispose());

  let builtCm = -1;
  function fillChannel(cm: number) {
    if (Math.abs(cm - builtCm) < 0.04) return;
    builtCm = cm;
    dispose(channelWater);
    channelWater.clear();
    const y = FLOOR + cm;
    if (cm > 0.1) {
      const wet = XS.filter((x) => section(x).bottom + 0.25 < y);
      const rows = wet.map((x) => {
        const { bottom } = section(x);
        const from = Math.asin(Math.min(1, (RIM - y) / (RIM - bottom - 0.25)));
        return Array.from({ length: ARC + 1 }, (_, i) => arcPoint(x, from, i, 0.25));
      });
      if (rows.length > 1) {
        channelWater.add(loft(rows, waterMaterial));
        channelWater.add(loft(rows.map((r) => [r[0], r[ARC]]), surfaceMaterial));
        channelWater.add(fan(rows[0], waterMaterial), fan(rows[rows.length - 1], waterMaterial));
      }
    }
    // Galon tampungan berkurang saat saluran terisi.
    scene.remove(tankWater);
    dispose(tankWater);
    tankWater = reservoirWater(waterMaterial, 31 - cm * 0.7);
    scene.add(tankWater);
    const flooded = floodedIds(cm);
    for (const [id, material] of homes.bodies) material.color.setHex(flooded.includes(id) ? RED : 0xfdf6e8);
    for (const info of HOUSES) {
      const sheet = homes.sheets.get(info.id)!;
      const deep = Math.min(FLOOD_TOP, Math.max(0, cm - info.floorCm));
      sheet.visible = deep > 0.02;
      sheet.scale.y = Math.max(0.02, deep);
      sheet.position.y = FLOOR + info.floorCm + deep / 2 + 0.1;
    }
  }

  function update(cm: number, time: number, spillSeconds: number) {
    fillChannel(cm);
    const surface = Math.max(FLOOR + cm, FLOOR);
    drops.forEach((drop, i) => {
      const t = (time * 1.4 + i / drops.length) % 1;
      drop.position.set(PIPE_END.x + 2.2 + t * 1.2, PIPE_END.y - 1.2 - (PIPE_END.y - 1.2 - surface) * t * t, 0);
    });
    const spilling = cm > SPILL_CM + 0.05;
    const fill = overflowFill(spillSeconds);
    basinWater.visible = fill > 0.01;
    basinWater.scale.y = Math.max(0.01, fill * 9);
    basinWater.position.set(BASIN.x, 2 + (fill * 9) / 2, 0);
    const bottom = 2 + fill * 9;
    stream.forEach((bead, i) => {
      const t = (time * 1.1 + i / stream.length) % 1;
      bead.visible = spilling;
      bead.position.set(X_END + t * (BASIN.x - X_END - 3), RIM - NECK_RADIUS + 0.7 - (RIM - NECK_RADIUS + 0.7 - bottom) * t * t, 0);
    });
  }

  const controls = interactive ? new OrbitControls(camera, canvas) : null;
  if (controls) {
    controls.enableZoom = false;
    controls.enablePan = false;
  }

  function setView(name: CameraName) {
    const view = VIEWS[name];
    camera.position.set(...view.position);
    camera.lookAt(...view.target);
    controls?.target.set(...view.target);
    controls?.update();
  }
  setView("wide");

  /** Jatuh dari atas lalu diam: p 0..1. Belum mulai berarti tidak terlihat. */
  function drop(object: THREE.Object3D, p: number, from = 55) {
    object.visible = p > 0;
    const k = Math.min(1, Math.max(0, p));
    const eased = 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.03 * k;
    object.userData.baseY ??= object.position.y;
    object.position.y = object.userData.baseY + (1 - eased) * from;
  }

  /**
   * Satu bingkai film rakit (detik t). Mengembalikan label yang boleh tampil.
   * Urutan: dasar dan galon tampungan, pipa, saluran, penampung, papan rumah, HP; lalu kamera mengelilingi.
   */
  function film(t: number) {
    const p = (start: number, length = 1.1) => (t - start) / length;
    drop(parts.reservoir, p(0.6, 1.4));
    drop(parts.pipe, p(2.4, 0.8), 20);
    drop(parts.channel, p(3.4, 1.3));
    drop(parts.basin, p(5.0, 1));
    drop(homes.board, p(6.2, 0.9), 40);
    drop(parts.gauge, p(6.9, 0.7), 30);
    homes.items.forEach((item, i) => drop(item, p(7.5 + i * 0.55, 0.7), 30));
    drop(parts.phone, p(9.4, 1.1), 45);

    // Air: naik selama kamera berputar, lalu meluap.
    const cm = Math.min(17.5, Math.max(0, ((t - 11) / 6) * 17.5));
    const spill = Math.max(0, t - 16.6) * 6;
    update(cm, t, spill);
    tankWater.visible = t > 2.2;
    channelWater.visible = t > 10.9;
    for (const d of drops) d.visible = t > 10.9;

    // Kamera: sedikit mundur saat merakit, satu putaran penuh, lalu kembali ke depan.
    const smooth = (k: number) => k * k * (3 - 2 * k);
    const turn = smooth(Math.min(1, Math.max(0, (t - 10.8) / 7)));
    const settle = smooth(Math.min(1, Math.max(0, (t - 14) / 4)));
    const angle = -0.12 + turn * Math.PI * 2 + 0.24 * settle;
    const radius = 176 - 14 * smooth(Math.min(1, t / 10)) + 62 * Math.sin(turn * Math.PI);
    const height = 106 + 28 * Math.sin(turn * Math.PI) + 20 * settle;
    camera.position.set(13 + Math.sin(angle) * radius, height, Math.cos(angle) * radius);
    camera.lookAt(13, 19, -12);

    const orbiting = turn > 0.04 && turn < 0.96;
    const shown = new Set<string>();
    const add = (id: string, from: number) => t >= from && shown.add(id);
    add("reservoir", 2);
    add("channel", 4.7);
    add("basin", 6);
    add("phone", 10.5);
    if (!orbiting) {
      add("pipe", 3.2);
      add("gauge", 7.6);
      add("A", 8.2);
      add("B", 8.75);
      add("C", 9.3);
    }
    return { cm, shown };
  }

  return {
    film,
    update,
    setView,
    resize(width: number, height: number) {
      // Film dirender dua kali lipat lalu diperkecil agar tepinya halus.
      renderer.setPixelRatio(hd ? 2 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    /** Posisi label dalam persen ukuran kanvas. */
    project(at: THREE.Vector3) {
      const p = at.clone().project(camera);
      return { x: (p.x + 1) * 50, y: (1 - p.y) * 50, visible: p.z < 1 };
    },
    render: () => renderer.render(scene, camera),
    dispose() {
      controls?.dispose();
      dispose(scene);
      renderer.dispose();
    },
  };
}
