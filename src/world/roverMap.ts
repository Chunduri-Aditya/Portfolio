import type { Footprint, WorldData } from "./worldData";

/**
 * Where the rover may drive, and how it gets from one place to another.
 *
 * The ground is the plates and the bridges. What stands on it (walls, columns,
 * pedestals) comes from blender/world.py, which notes the footprint of
 * everything that sticks up. The rover is a circle on that ground: a spot is
 * open when the whole circle is on ground and touches nothing.
 */
export interface RoverMap {
  /** Can the rover's middle be at this spot? */
  open(x: number, z: number): boolean;
  /** Points to drive through from one spot to another, ending beside the goal. Empty when there is no way. */
  route(fromX: number, fromZ: number, toX: number, toZ: number): { x: number; z: number }[];
}

/** Half the rover's width, with a little room. */
const ROVER = 0.36;
/** Size of a square of the grid the routes are searched on. */
const CELL = 0.25;

function inside(walk: WorldData["walk"], x: number, z: number): boolean {
  for (const r of walk) {
    if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return true;
  }
  return false;
}

function touches(block: Footprint, x: number, z: number): boolean {
  if ("r" in block) return Math.hypot(x - block.x, z - block.z) < block.r + ROVER;
  // Distance from the point to the box, zero when inside it.
  const dx = Math.max(block.x0 - x, 0, x - block.x1);
  const dz = Math.max(block.z0 - z, 0, z - block.z1);
  return Math.hypot(dx, dz) < ROVER;
}

export function roverMap(data: Pick<WorldData, "walk" | "blocks">): RoverMap {
  const open = (x: number, z: number): boolean => {
    // On ground on every side, which also holds across the join of a plate and a bridge.
    if (
      !inside(data.walk, x - ROVER, z) || !inside(data.walk, x + ROVER, z) ||
      !inside(data.walk, x, z - ROVER) || !inside(data.walk, x, z + ROVER)
    ) {
      return false;
    }
    for (const block of data.blocks) {
      if (touches(block, x, z)) return false;
    }
    return true;
  };

  // The grid: one flag per square, worked out once.
  const minX = Math.min(...data.walk.map((r) => r.x0));
  const maxX = Math.max(...data.walk.map((r) => r.x1));
  const minZ = Math.min(...data.walk.map((r) => r.z0));
  const maxZ = Math.max(...data.walk.map((r) => r.z1));
  const cols = Math.ceil((maxX - minX) / CELL) + 1;
  const rows = Math.ceil((maxZ - minZ) / CELL) + 1;
  const free = new Uint8Array(cols * rows);
  const xOf = (col: number) => minX + col * CELL;
  const zOf = (row: number) => minZ + row * CELL;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (open(xOf(col), zOf(row))) free[row * cols + col] = 1;
    }
  }
  const cellOf = (x: number, z: number) => ({
    col: Math.min(cols - 1, Math.max(0, Math.round((x - minX) / CELL))),
    row: Math.min(rows - 1, Math.max(0, Math.round((z - minZ) / CELL))),
  });

  /** The open square nearest to a spot, which may itself be inside a wall. */
  const nearestFree = (x: number, z: number): number => {
    const { col, row } = cellOf(x, z);
    let best = -1;
    let bestDistance = Infinity;
    const reach = Math.ceil(4 / CELL);
    for (let r = Math.max(0, row - reach); r <= Math.min(rows - 1, row + reach); r++) {
      for (let c = Math.max(0, col - reach); c <= Math.min(cols - 1, col + reach); c++) {
        if (!free[r * cols + c]) continue;
        const d = Math.hypot(xOf(c) - x, zOf(r) - z);
        if (d < bestDistance) {
          bestDistance = d;
          best = r * cols + c;
        }
      }
    }
    return best;
  };

  /** Is the straight line between two spots open all the way? */
  const clear = (ax: number, az: number, bx: number, bz: number): boolean => {
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL / 2));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (!open(ax + (bx - ax) * t, az + (bz - az) * t)) return false;
    }
    return true;
  };

  const route: RoverMap["route"] = (fromX, fromZ, toX, toZ) => {
    const start = nearestFree(fromX, fromZ);
    const goal = nearestFree(toX, toZ);
    if (start < 0 || goal < 0) return [];

    // A* over the grid, eight ways, never cutting a corner.
    const cost = new Float32Array(cols * rows).fill(Infinity);
    const came = new Int32Array(cols * rows).fill(-1);
    const done = new Uint8Array(cols * rows);
    const goalCol = goal % cols;
    const goalRow = Math.floor(goal / cols);
    const guess = (cell: number) => Math.hypot((cell % cols) - goalCol, Math.floor(cell / cols) - goalRow);
    const queue: number[] = [start];
    cost[start] = 0;
    while (queue.length > 0) {
      let at = 0;
      for (let i = 1; i < queue.length; i++) {
        if (cost[queue[i]] + guess(queue[i]) < cost[queue[at]] + guess(queue[at])) at = i;
      }
      const cell = queue.splice(at, 1)[0];
      if (cell === goal) break;
      if (done[cell]) continue;
      done[cell] = 1;
      const col = cell % cols;
      const row = Math.floor(cell / cols);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const c = col + dc;
          const r = row + dr;
          if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
          const next = r * cols + c;
          if (!free[next] || done[next]) continue;
          if (dr !== 0 && dc !== 0 && (!free[row * cols + c] || !free[r * cols + col])) continue;
          const through = cost[cell] + (dr !== 0 && dc !== 0 ? Math.SQRT2 : 1);
          if (through < cost[next]) {
            cost[next] = through;
            came[next] = cell;
            queue.push(next);
          }
        }
      }
    }
    if (goal !== start && came[goal] < 0) return [];

    const cells: number[] = [];
    for (let cell = goal; cell >= 0 && cell !== start; cell = came[cell]) cells.push(cell);
    const points = cells.reverse().map((cell) => ({ x: xOf(cell % cols), z: zOf(Math.floor(cell / cols)) }));

    // Straighten: from each point, skip ahead to the farthest one in plain sight.
    const straight: { x: number; z: number }[] = [];
    let from = { x: fromX, z: fromZ };
    let i = 0;
    while (i < points.length) {
      let far = i;
      for (let j = points.length - 1; j > i; j--) {
        if (clear(from.x, from.z, points[j].x, points[j].z)) {
          far = j;
          break;
        }
      }
      straight.push(points[far]);
      from = points[far];
      i = far + 1;
    }
    return straight;
  };

  return { open, route };
}
