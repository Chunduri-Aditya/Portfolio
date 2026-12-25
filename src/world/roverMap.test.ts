import { roverMap } from "./roverMap";
import { WORLD } from "./worldData";

/**
 * The map is checked on the world the site ships. If the Blender script ever
 * walls a building in, or leaves a district with no bridge, the rover could
 * not reach it and the game could not be finished. That fails here.
 */
describe("the rover's map", () => {
  const map = roverMap(WORLD);
  const [startX, , startZ] = WORLD.rover.start;

  test("the rover starts on open ground", () => {
    expect(map.open(startX, startZ)).toBe(true);
  });

  test("the rover cannot drive off the world or through a building", () => {
    expect(map.open(100, 100)).toBe(false);
    for (const station of WORLD.districts.flatMap((d) => d.stations)) {
      expect(map.open(station.at[0], station.at[2])).toBe(false);
    }
  });

  test("every building can be reached from the start, ending beside it", () => {
    for (const station of WORLD.districts.flatMap((d) => d.stations)) {
      const route = map.route(startX, startZ, station.at[0], station.at[2]);
      expect(route.length, `no way to ${station.id}`).toBeGreaterThan(0);
      const end = route[route.length - 1];
      expect(Math.hypot(end.x - station.at[0], end.z - station.at[2]), `stops too far from ${station.id}`).toBeLessThan(1.9);
      for (const point of route) expect(map.open(point.x, point.z)).toBe(true);
    }
  });

  test("every building can be reached from every other district", () => {
    const first = WORLD.districts.map((d) => d.stations[0]);
    for (const a of first) {
      const way = map.route(startX, startZ, a.at[0], a.at[2]);
      const from = way[way.length - 1];
      for (const b of first) {
        if (a === b) continue;
        expect(map.route(from.x, from.z, b.at[0], b.at[2]).length, `${a.id} to ${b.id}`).toBeGreaterThan(0);
      }
    }
  });
});
