import { PROJECTS } from "../data/content";
import { WORLD } from "./worldData";

/**
 * The world is drawn by blender/world.py, which keeps its own list of
 * projects. This is the check that the two lists are the same list, so a
 * project added to the site cannot be missing from the world, and a station
 * cannot outlive its project.
 */
describe("world data", () => {
  const stationIds = WORLD.districts.flatMap((d) => d.stations.map((s) => s.id));

  test("every project has exactly one station", () => {
    const projectIds = PROJECTS.projects.map((p) => p.id);
    expect([...stationIds].sort()).toEqual([...projectIds].sort());
  });

  test("no station appears twice", () => {
    expect(new Set(stationIds).size).toBe(stationIds.length);
  });

  test("there are five districts, each with a name, a color and a place", () => {
    expect(WORLD.districts).toHaveLength(5);
    for (const district of WORLD.districts) {
      expect(district.title.length).toBeGreaterThan(3);
      expect(district.accent).toMatch(/^#[0-9a-f]{6}$/);
      expect(district.at).toHaveLength(3);
      expect(district.stations.length).toBeGreaterThanOrEqual(3);
    }
  });

  test("every station stands on its own district's plate", () => {
    for (const district of WORLD.districts) {
      for (const station of district.stations) {
        expect(Math.abs(station.at[0] - district.at[0])).toBeLessThan(district.size / 2);
        expect(Math.abs(station.at[2] - district.at[2])).toBeLessThan(district.size / 2);
      }
    }
  });

  test("the drone waits over the ground of the world", () => {
    const [x, , z] = WORLD.drone.start;
    expect(WORLD.walk.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)).toBe(true);
    expect(WORLD.drone.middle).toBeGreaterThan(0);
  });
});
