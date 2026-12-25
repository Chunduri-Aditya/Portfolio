import {
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  GreaterDepth,
  Group,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Raycaster,
  RingGeometry,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { District, Station, Vec3, WorldData } from "./worldData";

/**
 * Draws the world that blender/world.py built. Loaded on demand by WorldPage,
 * so three.js is never in the first bundle.
 *
 * Blender baked the light into the textures, so the scene has no lights: every
 * surface is its picture, shown as is. That is what keeps the page looking
 * like the Blender render, and it is why the world can be turned to any side
 * without a new render.
 *
 * The visitor flies a drone over it. It keeps itself clear of whatever is
 * under and ahead of it, low over open ground and up over a building, so
 * nothing is in its way but the edge of the world.
 *
 * Nothing here moves on its own. Every motion answers something the visitor
 * did: they hold a key and the drone flies, they pick a building and it goes
 * there and comes down over it, they drag and the world turns, they scroll and it zooms, they point
 * at a station and it lifts, they reach a district and its working part runs.
 * When they stop, the canvas is still and no frames are drawn.
 */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface WorldHandlers {
  /** The station under the pointer changed. */
  onHover(projectId: string | null): void;
  onPickStation(projectId: string): void;
  onPickDistrict(key: string): void;
  /** The drone is over this building, or left it. */
  onNear(projectId: string | null): void;
  /** Called after every drawn frame, so labels on the page can follow the camera. */
  onView(toScreen: (point: Vec3) => { x: number; y: number }, drone: Vec3): void;
}

export interface WorldOptions {
  url: string;
  /** Cut to the new state instead of animating toward it. */
  reduceMotion: boolean;
  /** Screen space the page's own panels cover, so the world is framed beside them. */
  insets(): Insets;
}

export interface WorldHandle {
  showAll(): void;
  showDistrict(key: string): void;
  /** Send the drone to this building, with the camera following it. */
  showStation(projectId: string): void;
  /** Steer the drone: steps right and up on the screen, each -1, 0 or 1. Zero stops it. */
  drive(right: number, up: number): void;
  /** Mark these buildings on the ground as already seen. */
  setSeen(projectIds: string[]): void;
  /** Ring the chosen station, or none. */
  setHighlight(projectId: string | null): void;
  /** A station pointed at from the page's list, as if the pointer were on it. */
  point(projectId: string | null): void;
  /** Turn the world about its upright axis, in radians. Positive turns it to the left. */
  turn(radians: number): void;
  /** Below 1 moves closer, above 1 moves away. */
  zoom(factor: number): void;
  stop(): void;
}

const GLIDE_MS = 900;
const CAMERA_DISTANCE = 120;
/** World units of height on screen while the camera follows the drone. */
const FOLLOW_VIEW = 16;
/** World units a second: under the visitor's hand, and the least when sent somewhere. */
const FLY_SPEED = 8.5;
const SEND_SPEED = 9;
/** A trip the drone is sent on takes no longer than this, however far. */
const SEND_SECONDS = 1.6;
/** How close to a building's middle, seen from above, counts as over it. */
const OVER = 1.6;
/** How far the drone keeps above whatever is under it: in flight, and once it has stopped. */
const CLEAR = 1.0;
const CLEAR_AT_REST = 0.55;
/** How far ahead it looks for something to rise over, in world units. */
const LOOK_AHEAD = [0.9, 1.8, 2.7, 3.6];
/** How far past the plates and bridges the drone may fly. */
const MARGIN = 0.8;
/** Top of the plates, where the drone's shadow lies. */
const GROUND = 0.56;
/** Radians a second that a rotor turns while the drone moves. */
const ROTOR_SPEED = 38;
/** How far the drone leans into its flight, in radians. */
const LEAN = 0.16;
/** The closest a visitor can zoom, in world units of height on screen. */
const CLOSEST_VIEW = 7;
/** Tallest thing in a district, for framing. */
const SKYLINE = 6;
/** Radians of turn per pixel dragged. */
const DRAG_TURN = 0.0055;
/** Pixels a pointer may move and still count as a click. */
const CLICK_SLOP = 5;
/** How far a pointed-at station rises, and how much brighter it gets. */
const LIFT = 0.3;
const GLOW = 0.2;

const UP = new Vector3(0, 1, 0);

interface View {
  /** A point on the line the camera looks along. */
  centre: Vector3;
  /** World units per CSS pixel. */
  scale: number;
}

type Focus = { kind: "all" } | { kind: "district"; key: string } | { kind: "drone" };

export async function startWorld(
  canvas: HTMLCanvasElement,
  data: WorldData,
  handlers: WorldHandlers,
  options: WorldOptions,
): Promise<WorldHandle> {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(options.url);

  const scene = new Scene();
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const stationObjects = new Map<string, { object: Object3D; restY: number; material: MeshBasicMaterial }>();
  const partObjects = new Map<string, Object3D>();
  gltf.scene.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const map = (mesh.material as MeshStandardMaterial).map;
    if (map) map.anisotropy = anisotropy;
    // Each object gets a material of its own, so one station can brighten alone.
    const material = new MeshBasicMaterial({ map });
    mesh.material = material;
    if (mesh.name.startsWith("station__")) {
      stationObjects.set(mesh.name.slice("station__".length), { object: mesh, restY: mesh.position.y, material });
    } else if (mesh.name.startsWith("part__")) {
      partObjects.set(mesh.name.slice("part__".length), mesh);
    }
  });
  scene.add(gltf.scene);

  // --- the drone ---------------------------------------------------------------

  // The drone may fly anywhere over the plates and bridges, and a little past
  // their edges. Not over the empty corners between the districts: out there
  // it would leave the world behind and the camera with it.
  const overWorld = (x: number, z: number) =>
    data.walk.some((r) => x >= r.x0 - MARGIN && x <= r.x1 + MARGIN && z >= r.z0 - MARGIN && z <= r.z1 + MARGIN);

  // Blender built it far off to the side, clear of shadows, nose along +X. Here
  // the body and its four rotors ride in one group that the page places, turns
  // and leans. The rotors keep their places around the body.
  const drone = new Group();
  const craft = new Group();
  drone.add(craft);
  const droneBody = gltf.scene.getObjectByName("drone");
  const rotors: Object3D[] = [];
  if (droneBody) {
    for (const name of ["a", "b", "c", "d"]) {
      const rotor = partObjects.get(`ground__rotor-${name}`);
      if (!rotor) continue;
      rotor.position.sub(droneBody.position);
      craft.add(rotor);
      rotors.push(rotor);
    }
    droneBody.position.set(0, 0, 0);
    craft.add(droneBody);
  }
  craft.scale.setScalar(1.3);

  // Behind a tall building the drone would vanish. Where something hides it,
  // its outline shows through in one flat colour. The outline is drawn after
  // the world and before the drone itself, and only where the world is nearer.
  const outline = new MeshBasicMaterial({ color: 0x8fa3b3, depthFunc: GreaterDepth, depthWrite: false });
  const solid: Mesh[] = [];
  craft.traverse((part) => {
    if ((part as Mesh).isMesh) solid.push(part as Mesh);
  });
  for (const part of solid) {
    part.renderOrder = 2;
    const ghost = new Mesh(part.geometry, outline);
    ghost.renderOrder = 1;
    part.add(ghost);
  }

  // The height of the world under a point, found by looking straight down at
  // what Blender built. The drone's own parts are no longer in that scene.
  const probe = new Raycaster();
  const straightDown = new Vector3(0, -1, 0);
  const heightAt = (x: number, z: number): number => {
    probe.set(new Vector3(x, 60, z), straightDown);
    const hit = probe.intersectObject(gltf.scene, true)[0];
    return hit ? hit.point.y : GROUND;
  };
  /** How high the drone should be at a point: clear of what is under it and, in flight, of what is ahead. */
  const clearHeight = (x: number, z: number, dirX: number, dirZ: number): number => {
    let top = heightAt(x, z);
    // All round, as far out as its rotors reach, so it never rests with one inside a wall.
    for (const [ox, oz] of [[0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85], [0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]]) {
      top = Math.max(top, heightAt(x + ox, z + oz));
    }
    if (dirX !== 0 || dirZ !== 0) {
      for (const ahead of LOOK_AHEAD) top = Math.max(top, heightAt(x + dirX * ahead, z + dirZ * ahead));
    }
    return top + (dirX !== 0 || dirZ !== 0 ? CLEAR : CLEAR_AT_REST) + data.drone.middle * 1.3;
  };
  drone.position.set(data.drone.start[0], 0, data.drone.start[2]);
  drone.position.y = clearHeight(drone.position.x, drone.position.z, 0, 0);
  scene.add(drone);
  // Its shadow lies on whatever is under it, and a thin line joins the two.
  // In a picture with no perspective that is what shows where the drone is.
  const droneShadow = new Mesh(
    new CircleGeometry(0.5, 32),
    new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }),
  );
  droneShadow.rotation.x = -Math.PI / 2;
  scene.add(droneShadow);
  const plumb = new Mesh(
    new CylinderGeometry(0.014, 0.014, 1, 8),
    new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false }),
  );
  scene.add(plumb);
  const placeShadow = () => {
    const under = heightAt(drone.position.x, drone.position.z);
    droneShadow.position.set(drone.position.x, under + 0.02, drone.position.z);
    const drop = Math.max(drone.position.y - under, 0.01);
    plumb.scale.y = drop;
    plumb.position.set(drone.position.x, under + drop / 2, drone.position.z);
  };
  placeShadow();
  let heading = Math.PI / 2;            // nose toward the back of the world, away from the viewer
  drone.rotation.y = heading;
  let lean = 0;
  /** The height it is heading for, and whether it was flying a frame ago. */
  let settlingTo: number | null = null;
  let wasFlying = false;
  /** Where the visitor is steering, on the screen: right and up. */
  const steer = { x: 0, y: 0 };
  /** Where the drone was sent, if anywhere. It flies there in a straight line. */
  let trip: { x: number; z: number } | null = null;
  let tripSpeed = SEND_SPEED;
  let beside: string | null = null;

  // --- camera: a fixed height above the ground, any side ----------------------

  const restDirection = new Vector3(...data.camera.direction).normalize();
  const toCamera = restDirection.clone();
  const right = new Vector3();
  const up = new Vector3();
  let azimuth = 0;
  let azimuthGoal = 0;
  const setBasis = () => {
    toCamera.copy(restDirection).applyAxisAngle(UP, azimuth);
    right.crossVectors(UP, toCamera).normalize();
    up.crossVectors(toCamera, right).normalize();
  };
  setBasis();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, CAMERA_DISTANCE * 2);

  // --- what the pointer can hit: one box per station, one slab per district ---

  const targets = new Group();
  targets.visible = false;
  scene.add(targets);
  const stations = new Map<string, { station: Station; district: District }>();
  for (const district of data.districts) {
    const slab = new Mesh(new BoxGeometry(district.size, 0.6, district.size));
    slab.position.set(district.at[0], 0.3, district.at[2]);
    slab.userData = { district: district.key };
    targets.add(slab);
    for (const station of district.stations) {
      stations.set(station.id, { station, district });
      const height = station.top - station.at[1] + 0.3;
      const box = new Mesh(new BoxGeometry(1.9, height, 1.9));
      box.position.set(station.at[0], station.at[1] + height / 2, station.at[2]);
      box.userData = { station: station.id };
      targets.add(box);
    }
  }
  targets.updateMatrixWorld(true);

  // Two rings on the ground: one under the pointer, one under the chosen station.
  const makeRing = (opacity: number) => {
    const ring = new Mesh(
      new RingGeometry(1.28, 1.4, 64),
      new MeshBasicMaterial({ transparent: true, opacity, side: DoubleSide, depthTest: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 2;
    ring.visible = false;
    scene.add(ring);
    return ring;
  };
  const hoverRing = makeRing(0.7);
  const chosenRing = makeRing(1);
  const placeRing = (ring: Mesh, projectId: string | null) => {
    const entry = projectId ? stations.get(projectId) : undefined;
    ring.visible = Boolean(entry);
    if (!entry) return;
    ring.position.set(entry.station.at[0], entry.station.at[1] + 0.09, entry.station.at[2]);
    (ring.material as MeshBasicMaterial).color.set(entry.district.accent);
  };

  // --- framing ---------------------------------------------------------------

  const size = () => ({ width: canvas.clientWidth || 1, height: canvas.clientHeight || 1 });

  /** How far the middle of the free area sits from the middle of the screen, in pixels. */
  const freeOffset = () => {
    const inset = options.insets();
    return { dx: (inset.left - inset.right) / 2, dy: (inset.top - inset.bottom) / 2 };
  };

  /** The view that fits `points` into the part of the screen the panels leave free. */
  const fit = (points: Vector3[], margin: number, fixedHeight?: number): View => {
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const p of points) {
      const u = p.dot(right);
      const v = p.dot(up);
      minU = Math.min(minU, u); maxU = Math.max(maxU, u);
      minV = Math.min(minV, v); maxV = Math.max(maxV, v);
    }
    const { width, height } = size();
    const inset = options.insets();
    const freeWidth = Math.max(width - inset.left - inset.right, 120);
    const freeHeight = Math.max(height - inset.top - inset.bottom, 120);
    const scale = fixedHeight
      ? fixedHeight / freeHeight
      : Math.max((maxU - minU) / freeWidth, (maxV - minV) / freeHeight) * margin;
    const { dx, dy } = freeOffset();
    // Centre of the content, moved so it lands in the middle of the free area.
    const centre = new Vector3()
      .addScaledVector(right, (minU + maxU) / 2 - dx * scale)
      .addScaledVector(up, (minV + maxV) / 2 + dy * scale);
    return { centre, scale };
  };

  const corners = (district: District) => {
    const h = district.size / 2;
    const [x, , z] = district.at;
    return [
      new Vector3(x - h, 0, z - h), new Vector3(x + h, 0, z - h),
      new Vector3(x - h, 0, z + h), new Vector3(x + h, 0, z + h),
      new Vector3(x, SKYLINE, z),
    ];
  };

  let focus: Focus = { kind: "all" };
  const droneDistrict = () => {
    const { x, z } = drone.position;
    for (const d of data.districts) {
      if (Math.abs(x - d.at[0]) <= d.size / 2 && Math.abs(z - d.at[2]) <= d.size / 2) return d.key;
    }
    return null;
  };
  /** The district the visitor is at: where they sent the camera, or where they flew. */
  const focusDistrict = () => {
    if (focus.kind === "district") return focus.key;
    if (focus.kind === "drone") return droneDistrict();
    return null;
  };

  const viewOf = (target: Focus): View => {
    if (target.kind === "district") {
      const district = data.districts.find((d) => d.key === target.key);
      if (district) return fit(corners(district), 1.25);
    }
    if (target.kind === "drone") return fit([drone.position.clone().setY(1)], 1, FOLLOW_VIEW);
    return fit(data.districts.flatMap(corners), 1.08);
  };

  let view = viewOf(focus);
  let glide: { from: View; to: View; start: number } | null = null;

  const apply = () => {
    const { width, height } = size();
    camera.left = (-width / 2) * view.scale;
    camera.right = (width / 2) * view.scale;
    camera.top = (height / 2) * view.scale;
    camera.bottom = (-height / 2) * view.scale;
    camera.position.copy(view.centre).addScaledVector(toCamera, CAMERA_DISTANCE);
    camera.up.copy(UP);
    camera.lookAt(view.centre);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };

  /** Turn about the upright line through whatever is in the middle of the free area. */
  const rotateBy = (radians: number) => {
    const { dx, dy } = freeOffset();
    const pivot = view.centre.clone().addScaledVector(right, dx * view.scale).addScaledVector(up, -dy * view.scale);
    pivot.addScaledVector(toCamera, -pivot.y / toCamera.y);       // down the view line to the ground
    azimuth += radians;
    setBasis();
    view = {
      centre: pivot.addScaledVector(right, -dx * view.scale).addScaledVector(up, dy * view.scale),
      scale: view.scale,
    };
  };

  /** Scale the view, keeping the point at (x, y) on screen where it is. */
  const zoomAt = (factor: number, x: number, y: number) => {
    const { width, height } = size();
    const farthest = viewOf({ kind: "all" }).scale * 1.25;
    const closest = CLOSEST_VIEW / height;
    const scale = Math.min(Math.max(view.scale * factor, closest), farthest);
    const keep = 1 - scale / view.scale;
    view = {
      centre: view.centre
        .clone()
        .addScaledVector(right, (x - width / 2) * view.scale * keep)
        .addScaledVector(up, -(y - height / 2) * view.scale * keep),
      scale,
    };
  };

  const projected = new Vector3();
  const toScreen = (point: Vec3) => {
    const { width, height } = size();
    projected.set(point[0], point[1], point[2]).project(camera);
    return { x: ((projected.x + 1) / 2) * width, y: ((1 - projected.y) / 2) * height };
  };

  // --- things that answer the visitor -----------------------------------------

  let hovered: string | null = null;      // under the pointer, in the picture
  let pointed: string | null = null;      // pointed at from the page's list
  let chosen: string | null = null;
  const lift = new Map<string, number>([...stationObjects.keys()].map((id) => [id, 0]));

  /** 0 to 1 values that follow a goal, one per working part. */
  const parts = { bar: 0, beacon: 0, record: 0 };
  let targetSpin = 0;                     // radians the proving ground target still has to turn
  let lastDistrict: string | null = null;
  const rest = new Map<string, { position: Vector3; scale: Vector3 }>(
    [...partObjects].map(([name, object]) => [name, { position: object.position.clone(), scale: object.scale.clone() }]),
  );
  const DECK = "ai-remixmate";
  const deckBusy = () => hovered === DECK || pointed === DECK || chosen === DECK;

  /** Move `current` toward `goal`. Returns the new value and whether it still has to move. */
  const approach = (current: number, goal: number, dt: number, speed: number): [number, boolean] => {
    if (options.reduceMotion) return [goal, false];
    const next = current + (goal - current) * (1 - Math.exp(-dt * speed));
    return Math.abs(goal - next) < 0.002 ? [goal, false] : [next, true];
  };

  /** A quiet ring that stays under every building the visitor has opened. */
  const seenRings = new Map<string, Mesh>();
  const markSeen = (ids: string[]) => {
    const wanted = new Set(ids);
    for (const [id, entry] of stations) {
      let ring = seenRings.get(id);
      if (!ring && wanted.has(id)) {
        ring = new Mesh(
          new RingGeometry(1.1, 1.16, 64),
          new MeshBasicMaterial({ color: entry.district.accent, transparent: true, opacity: 0.75, side: DoubleSide, depthTest: false }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.renderOrder = 1;
        ring.position.set(entry.station.at[0], entry.station.at[1] + 0.085, entry.station.at[2]);
        scene.add(ring);
        seenRings.set(id, ring);
      }
      if (ring) ring.visible = wanted.has(id);
    }
  };

  /** Turn the nose toward `goal` by the short way round. */
  const face = (goal: number, dt: number) => {
    let delta = (goal - heading) % (Math.PI * 2);
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    heading += options.reduceMotion ? delta : delta * (1 - Math.exp(-dt * 14));
    drone.rotation.y = heading;
  };

  /** Fly the drone: under the visitor's keys, or to where it was sent. */
  const flyDrone = (dt: number): boolean => {
    let flying = false;
    /** The way it is going, on the ground. */
    let goX = 0;
    let goZ = 0;

    if (steer.x !== 0 || steer.y !== 0) {
      trip = null;
      // "Up" on the screen is away from the viewer along the ground.
      const ahead = new Vector3(up.x, 0, up.z).normalize();
      const dir = new Vector3().addScaledVector(right, steer.x).addScaledVector(ahead, steer.y).setY(0).normalize();
      const step = FLY_SPEED * dt;
      // Each axis on its own, so it slides along the edge of the world and does not stick to it.
      if (overWorld(drone.position.x + dir.x * step, drone.position.z)) drone.position.x += dir.x * step;
      if (overWorld(drone.position.x, drone.position.z + dir.z * step)) drone.position.z += dir.z * step;
      face(Math.atan2(-dir.z, dir.x), dt);
      goX = dir.x;
      goZ = dir.z;
      flying = true;
    } else if (trip) {
      const dx = trip.x - drone.position.x;
      const dz = trip.z - drone.position.z;
      const distance = Math.hypot(dx, dz);
      const step = tripSpeed * dt;
      if (options.reduceMotion || distance <= step) {
        drone.position.x = trip.x;
        drone.position.z = trip.z;
        trip = null;
      } else {
        drone.position.x += (dx / distance) * step;
        drone.position.z += (dz / distance) * step;
        face(Math.atan2(-dz, dx), dt);
        goX = dx / distance;
        goZ = dz / distance;
      }
      flying = true;
    }

    if (flying) {
      // Which building is the drone over, if any?
      let nearest: string | null = null;
      let best = OVER;
      for (const [id, entry] of stations) {
        const d = Math.hypot(entry.station.at[0] - drone.position.x, entry.station.at[2] - drone.position.z);
        if (d < best) {
          best = d;
          nearest = id;
        }
      }
      if (nearest !== beside) {
        beside = nearest;
        handlers.onNear(beside);
      }
    }

    // It rises quickly over what is ahead and comes down gently behind it. Once
    // it has stopped, it settles just above whatever is under it. The height is
    // looked up only while something changes, so a still drone costs nothing.
    if (flying || settlingTo === null) settlingTo = clearHeight(drone.position.x, drone.position.z, goX, goZ);
    if (!flying && wasFlying) settlingTo = clearHeight(drone.position.x, drone.position.z, 0, 0);
    wasFlying = flying;
    let settling: boolean;
    [drone.position.y, settling] = approach(drone.position.y, settlingTo, dt, settlingTo > drone.position.y ? 14 : 4);
    let leaning: boolean;
    [lean, leaning] = approach(lean, flying ? 1 : 0, dt, 8);
    craft.rotation.z = -LEAN * lean;

    const moving = flying || settling || leaning;
    if (moving) placeShadow();
    if (moving && !options.reduceMotion) {
      for (const rotor of rotors) rotor.rotation.y += ROTOR_SPEED * dt;
    }
    return moving;
  };

  /** Advance everything that reacts. Returns true while something is still moving. */
  const react = (dt: number): boolean => {
    let moving = flyDrone(dt);
    let step: boolean;

    for (const [id, entry] of stationObjects) {
      const goal = id === hovered || id === pointed || id === chosen ? 1 : 0;
      let value = lift.get(id) ?? 0;
      [value, step] = approach(value, goal, dt, 12);
      moving ||= step;
      lift.set(id, value);
      entry.object.position.y = entry.restY + LIFT * value;
      entry.material.color.setScalar(1 + GLOW * value);
    }

    const at = focusDistrict();
    // The target turns once each time the visitor comes to the proving ground.
    if (at !== lastDistrict) {
      if (at === "proving-ground") targetSpin += Math.PI * 2;
      lastDistrict = at;
    }
    [parts.bar, step] = approach(parts.bar, at === "gatehouse" ? 1 : 0, dt, 5);
    moving ||= step;
    [parts.beacon, step] = approach(parts.beacon, at === "control-room" ? 1 : 0, dt, 5);
    moving ||= step;
    [parts.record, step] = approach(parts.record, at === "archive" ? 1 : 0, dt, 5);
    moving ||= step;

    const bar = partObjects.get("gatehouse__bar");
    if (bar) bar.position.y = rest.get("gatehouse__bar")!.position.y + 1.3 * parts.bar;
    const beacon = partObjects.get("control-room__beacon");
    if (beacon) beacon.scale.copy(rest.get("control-room__beacon")!.scale).multiplyScalar(1 + 1.1 * parts.beacon);
    const record = partObjects.get("archive__record");
    if (record) record.position.x = rest.get("archive__record")!.position.x + 0.5 * parts.record;

    const target = partObjects.get("proving-ground__target");
    if (target && targetSpin > 0) {
      const turn = options.reduceMotion ? targetSpin : Math.min(targetSpin, Math.max(targetSpin * 3, 0.6) * dt);
      target.rotateOnWorldAxis(UP, turn);
      targetSpin -= turn;
      moving ||= targetSpin > 0.0005;
      if (!moving && targetSpin <= 0.0005) targetSpin = 0;
    }

    // The deck's platters ride up with their station, and spin while it has the visitor's attention.
    const deckLift = LIFT * (lift.get(DECK) ?? 0);
    for (const name of ["studio__platter-a", "studio__platter-b"]) {
      const platter = partObjects.get(name);
      if (!platter) continue;
      platter.position.y = rest.get(name)!.position.y + deckLift;
      if (deckBusy() && !options.reduceMotion) {
        platter.rotateOnWorldAxis(UP, dt * 3.5);
        moving = true;
      }
    }
    return moving;
  };

  // --- drawing: only when something changed -----------------------------------

  let frame = 0;
  let stopped = false;
  let last = 0;

  const draw = (now: number) => {
    frame = 0;
    if (stopped) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
    last = now;
    let again = false;

    if (glide) {
      const t = Math.min((now - glide.start) / GLIDE_MS, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      view = {
        centre: glide.from.centre.clone().lerp(glide.to.centre, eased),
        scale: glide.from.scale + (glide.to.scale - glide.from.scale) * eased,
      };
      if (t >= 1) glide = null;
      else again = true;
    }

    if (azimuthGoal !== azimuth) {
      const [next, more] = approach(azimuth, azimuthGoal, dt, 9);
      rotateBy(next - azimuth);
      if (!more) azimuthGoal = azimuth;
      again ||= more;
    }

    again = react(dt) || again;

    // While the visitor is with the drone, the camera keeps the ground under it in the middle
    // of the free part of the screen. Only the place follows; the zoom is theirs.
    if (focus.kind === "drone" && !glide) {
      const want = fit([drone.position.clone().setY(1)], 1, view.scale * Math.max(size().height - options.insets().top - options.insets().bottom, 120));
      const gap = want.centre.clone().sub(view.centre);
      gap.addScaledVector(toCamera, -gap.dot(toCamera));          // distance along the view line means nothing
      if (gap.length() > 0.004) {
        view.centre.addScaledVector(gap, options.reduceMotion ? 1 : 1 - Math.exp(-dt * 7));
        again = true;
      }
    }

    apply();
    renderer.render(scene, camera);
    handlers.onView(toScreen, [drone.position.x, drone.position.y, drone.position.z]);
    if (again) request();
    else last = 0;
  };

  function request() {
    if (!frame && !stopped) frame = requestAnimationFrame(draw);
  }

  const go = (target: Focus) => {
    focus = target;
    const to = viewOf(target);
    if (options.reduceMotion) {
      view = to;
      glide = null;
    } else {
      glide = { from: view, to, start: performance.now() };
    }
    request();
  };

  const resize = () => {
    const { width, height } = size();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    // Keep looking at the same thing, reframed for the new shape, without a glide.
    view = viewOf(focus);
    glide = null;
    request();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();

  // --- pointer ---------------------------------------------------------------

  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const local = (event: { clientX: number; clientY: number }) => {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top, width: rect.width, height: rect.height };
  };
  const hit = (event: { clientX: number; clientY: number }) => {
    const p = local(event);
    ndc.set((p.x / p.width) * 2 - 1, 1 - (p.y / p.height) * 2);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(targets.children, false);
    const station = hits.find((h) => h.object.userData.station)?.object.userData.station as string | undefined;
    const district = hits[0]?.object.userData.district as string | undefined;
    return { station, district: station ? undefined : district };
  };

  const setHovered = (next: string | null) => {
    if (next === hovered) return;
    hovered = next;
    placeRing(hoverRing, hovered ?? pointed);
    handlers.onHover(hovered);
    request();
  };

  /** Pointers that are down, with where each was last seen. */
  const down = new Map<number, { x: number; y: number }>();
  let travelled = 0;
  let pinch = 0;

  const onDown = (event: PointerEvent) => {
    canvas.setPointerCapture(event.pointerId);
    down.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (down.size === 1) travelled = 0;
    pinch = 0;
  };

  const onMove = (event: PointerEvent) => {
    const before = down.get(event.pointerId);
    if (!before) {
      // Nothing pressed: this is a mouse looking around.
      const { station, district } = hit(event);
      canvas.style.cursor = station || district ? "pointer" : "grab";
      setHovered(station ?? null);
      return;
    }
    down.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (down.size === 2) {
      // Two fingers: the distance between them is the zoom.
      const [a, b] = [...down.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) {
        const middle = local({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
        glide = null;
        zoomAt(pinch / distance, middle.x, middle.y);
        request();
      }
      pinch = distance;
      travelled = CLICK_SLOP + 1;
      return;
    }

    const dx = event.clientX - before.x;
    travelled += Math.abs(dx) + Math.abs(event.clientY - before.y);
    if (travelled <= CLICK_SLOP) return;
    // Dragging: the world turns with the hand.
    canvas.style.cursor = "grabbing";
    setHovered(null);
    glide = null;
    rotateBy(-dx * DRAG_TURN);
    azimuthGoal = azimuth;
    request();
  };

  const onUp = (event: PointerEvent) => {
    const wasDown = down.delete(event.pointerId);
    pinch = 0;
    if (!wasDown || down.size > 0) return;
    canvas.style.cursor = "grab";
    if (travelled > CLICK_SLOP) return;
    const { station, district } = hit(event);
    if (station) handlers.onPickStation(station);
    else if (district) handlers.onPickDistrict(district);
  };

  const onCancel = (event: PointerEvent) => {
    down.delete(event.pointerId);
    pinch = 0;
  };

  const onLeave = () => {
    if (down.size === 0) setHovered(null);
  };

  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    const p = local(event);
    glide = null;
    zoomAt(Math.exp(event.deltaY * 0.0014), p.x, p.y);
    request();
  };

  canvas.style.cursor = "grab";
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  return {
    showAll: () => go({ kind: "all" }),
    showDistrict: (key) => go({ kind: "district", key }),
    showStation: (id) => {
      const entry = stations.get(id);
      if (!entry) return;
      trip = { x: entry.station.at[0], z: entry.station.at[2] };
      // A building in the far corner of its plate stands behind the landmark.
      // The world turns a quarter so that the visitor sees what they opened.
      const fromMiddle = new Vector3(trip.x - entry.district.at[0], 0, trip.z - entry.district.at[2]).normalize();
      const away = new Vector3(up.x, 0, up.z).normalize();
      if (fromMiddle.dot(away) > 0.7) azimuthGoal += Math.PI / 2;
      const length = Math.hypot(trip.x - drone.position.x, trip.z - drone.position.z);
      tripSpeed = Math.max(SEND_SPEED, length / SEND_SECONDS);
      if (focus.kind !== "drone") go({ kind: "drone" });
      else request();
    },
    drive: (x, y) => {
      steer.x = x;
      steer.y = y;
      if ((x !== 0 || y !== 0) && focus.kind !== "drone") go({ kind: "drone" });
      else request();
    },
    setSeen: (ids) => {
      markSeen(ids);
      request();
    },
    setHighlight: (id) => {
      chosen = id;
      placeRing(chosenRing, id);
      request();
    },
    point: (id) => {
      pointed = id;
      placeRing(hoverRing, hovered ?? pointed);
      request();
    },
    turn: (radians) => {
      glide = null;
      azimuthGoal += radians;
      request();
    },
    zoom: (factor) => {
      const { width, height } = size();
      const { dx, dy } = freeOffset();
      glide = null;
      zoomAt(factor, width / 2 + dx, height / 2 + dy);
      request();
    },
    stop: () => {
      stopped = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("wheel", onWheel);
      const maps = new Set<{ dispose(): void }>();
      scene.traverse((node) => {
        const mesh = node as Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        const material = mesh.material as MeshBasicMaterial;
        if (material.map) maps.add(material.map);
        material.dispose();
      });
      for (const map of maps) map.dispose();
      renderer.dispose();
    },
  };
}
