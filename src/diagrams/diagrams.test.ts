import DIAGRAMS from "./diagrams.json";
import { PROJECTS } from "../data/content";

interface Part { key: string; label: string; x: number; y: number; side: string }
const all = DIAGRAMS as Record<string, { parts: Part[]; flow: string[][]; image: string }>;

describe("architecture pictures", () => {
  test("every featured project has one, and only featured projects do", () => {
    const featured = PROJECTS.projects.filter((p) => p.featured).map((p) => p.id).sort();
    expect(Object.keys(all).sort()).toEqual(featured);
  });

  test("every name is anchored inside its picture and every path joins two named parts", () => {
    for (const [id, d] of Object.entries(all)) {
      const keys = d.parts.map((p) => p.key);
      expect(new Set(keys).size, `${id} repeats a part`).toBe(keys.length);
      for (const p of d.parts) {
        expect(p.x, `${id}/${p.key}`).toBeGreaterThan(0);
        expect(p.x, `${id}/${p.key}`).toBeLessThan(1);
        expect(p.y, `${id}/${p.key}`).toBeGreaterThan(0);
        expect(p.y, `${id}/${p.key}`).toBeLessThan(1);
        expect(["left", "right", "above", "below"]).toContain(p.side);
      }
      for (const [from, to] of d.flow) {
        expect(keys, `${id} path from ${from}`).toContain(from);
        expect(keys, `${id} path to ${to}`).toContain(to);
      }
    }
  });
});
