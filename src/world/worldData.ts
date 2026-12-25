import raw from "./world.json";

/**
 * Where everything in the world stands. Written by blender/world.py, in the
 * page's coordinates (Y up), and bundled so the page can list every district
 * and project as text before, or without, any 3D.
 */
export type Vec3 = [number, number, number];

export interface Station {
  /** The project id in src/data/content.ts. */
  id: string;
  /** Centre of the station's pedestal, on top of the plate. */
  at: Vec3;
  /** Height of the tallest part of the station above the ground. */
  top: number;
  radius: number;
}

export interface District {
  key: string;
  title: string;
  /** Accent color as #rrggbb, one of the site's palette tokens. */
  accent: string;
  /** Centre of the plate on the ground. */
  at: Vec3;
  /** Edge length of the square plate. */
  size: number;
  /** Where the district's name is anchored on screen. */
  label: Vec3;
  stations: Station[];
}

/** A patch of ground: a box by its edges, or a circle. */
export type Footprint = { x0: number; x1: number; z0: number; z1: number } | { x: number; z: number; r: number };

export interface WorldData {
  camera: { direction: Vec3; target: Vec3; span: number };
  districts: District[];
  /** Ground the rover can drive on: the plates and the bridges. */
  walk: { x0: number; x1: number; z0: number; z1: number }[];
  /** What stands on that ground and cannot be driven through. */
  blocks: Footprint[];
  rover: {
    /** Where the rover waits when the page opens. */
    start: Vec3;
    /** Height of the rover's middle above the ground it stands on. */
    lift: number;
  };
}

export const WORLD = raw as unknown as WorldData;

export function districtOf(projectId: string): District | undefined {
  return WORLD.districts.find((d) => d.stations.some((s) => s.id === projectId));
}
