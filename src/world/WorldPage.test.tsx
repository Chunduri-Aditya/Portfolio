import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { CONTACT, HERO, PROJECTS } from "../data/content";
import { hasCaseStudy } from "../lib/caseStudies";
import { WORLD } from "./worldData";

/**
 * jsdom cannot draw, so the two modules that touch the GPU are replaced: the
 * capability check, and the scene. Everything a visitor can read or press on
 * the world page is real here.
 */
const scene = vi.hoisted(() => ({
  showAll: vi.fn(),
  showDistrict: vi.fn(),
  showStation: vi.fn(),
  setHighlight: vi.fn(),
  point: vi.fn(),
  drive: vi.fn(),
  setSeen: vi.fn(),
  turn: vi.fn(),
  zoom: vi.fn(),
  stop: vi.fn(),
}));
const support = vi.hoisted(() => ({ webgl2: true }));

vi.mock("./worldScene", () => ({ startWorld: vi.fn(async () => scene) }));
vi.mock("./support", () => ({ hasWebGL2: () => support.webgl2 }));

import { AppRoutes } from "../App";
import { startWorld } from "./worldScene";

function open(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  support.webgl2 = true;
  vi.clearAllMocks();
  localStorage.clear();
});

/** What the scene would tell the page: the callbacks the page handed to it. */
async function sceneCallbacks() {
  await screen.findByRole("group", { name: /view/i });
  return vi.mocked(startWorld).mock.calls[0][2];
}

describe("the world page", () => {
  test("the first screen says who this is as real text, with one button", () => {
    open("/");

    const identity = screen.getByRole("banner");
    expect(within(identity).getByRole("heading", { level: 1 })).toHaveTextContent(HERO.name);
    expect(within(identity).getByText(HERO.roleLabel)).toBeInTheDocument();
    expect(within(identity).getByText(HERO.headline)).toBeInTheDocument();
    expect(within(identity).getAllByRole("button")).toHaveLength(1);
    expect(within(identity).getByRole("link", { name: /read it as one page/i })).toHaveAttribute("href", "/plain");
    expect(within(identity).getByRole("link", { name: /resume/i })).toBeInTheDocument();
  });

  test("every district and every project can be reached with the keyboard", () => {
    open("/");

    const list = screen.getByRole("navigation", { name: /districts and projects/i });
    for (const district of WORLD.districts) {
      expect(within(list).getByRole("button", { name: new RegExp(district.title, "i") })).toBeInTheDocument();
    }
    for (const project of PROJECTS.projects) {
      expect(within(list).getByRole("button", { name: new RegExp(`^${project.title}\\b`, "i") })).toBeInTheDocument();
    }
  });

  test("the drawing is hidden from screen readers", () => {
    const { container } = open("/");

    expect(container.querySelector("canvas")).toHaveAttribute("aria-hidden", "true");
  });

  test("choosing a project with a case study offers the case study", async () => {
    const project = PROJECTS.projects.find(hasCaseStudy)!;
    open("/");

    const list = screen.getByRole("navigation", { name: /districts and projects/i });
    await userEvent.click(within(list).getByRole("button", { name: new RegExp(`^${project.title}\\b`, "i") }));

    const panel = screen.getByRole("complementary", { name: project.title });
    expect(within(panel).getByText(project.hook)).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: /case study/i })).toHaveAttribute("href", `/work/${project.id}`);
  });

  test("choosing a project without a case study promises none", async () => {
    const project = PROJECTS.projects.find((p) => !hasCaseStudy(p))!;
    open("/");

    const list = screen.getByRole("navigation", { name: /districts and projects/i });
    await userEvent.click(within(list).getByRole("button", { name: new RegExp(`^${project.title}\\b`, "i") }));

    const panel = screen.getByRole("complementary", { name: project.title });
    expect(within(panel).queryByRole("link", { name: /case study/i })).toBeNull();
    expect(within(panel).getByRole("link", { name: /one page version/i })).toHaveAttribute("href", "/plain#projects");
  });

  test("choosing a district says in plain words what it is about and lists what is in it", async () => {
    const district = WORLD.districts[3];
    open("/");

    const list = screen.getByRole("navigation", { name: /districts and projects/i });
    await userEvent.click(within(list).getByRole("button", { name: new RegExp(district.title, "i") }));

    const panel = screen.getByRole("complementary", { name: district.title });
    // A sentence, not a label: long enough to explain something.
    expect(panel.querySelector("p:not(.eyebrow)")?.textContent?.length).toBeGreaterThan(40);
    for (const station of district.stations) {
      const project = PROJECTS.projects.find((p) => p.id === station.id)!;
      expect(within(panel).getByRole("button", { name: new RegExp(`^${project.title}`) })).toBeInTheDocument();
    }
  });

  test("no status badge is shown anywhere on the world page", async () => {
    open("/");
    const list = screen.getByRole("navigation", { name: /districts and projects/i });
    await userEvent.click(within(list).getByRole("button", { name: /^Freeze Gate/i }));

    expect(document.body.textContent).not.toMatch(/SHIPPED|PROTOTYPE|Shipped:|Prototype:/);
  });

  test("every building carries its project's name in the picture", () => {
    const { container } = open("/");

    const names = [...container.querySelectorAll("[data-name]")].map((el) => el.textContent);
    expect(names).toHaveLength(PROJECTS.projects.length);
    for (const project of PROJECTS.projects) expect(names).toContain(project.title);
  });

  test("ChatDB keeps its team note where it is listed", () => {
    open("/");

    const list = screen.getByRole("navigation", { name: /districts and projects/i });
    expect(within(list).getByRole("button", { name: /^ChatDB.*team of three/i })).toBeInTheDocument();
  });

  test("the first screen says what he does and how he works", () => {
    open("/");

    const identity = screen.getByRole("banner");
    expect(identity).toHaveTextContent("I have watched my own mind in meditation for more than eight years. I watch AI models the same way: find the pattern, then test whether it is really there.");
    expect(identity).toHaveTextContent(HERO.method);
  });

  test("a district's panel offers the way back to the whole world", async () => {
    const district = WORLD.districts[1];
    open("/");
    const list = screen.getByRole("navigation", { name: /districts and projects/i });
    await userEvent.click(within(list).getByRole("button", { name: new RegExp(district.title, "i") }));

    const panel = screen.getByRole("complementary", { name: district.title });
    await userEvent.click(within(panel).getByRole("button", { name: /back to the whole world/i }));

    expect(screen.queryByRole("complementary", { name: district.title })).toBeNull();
  });

  test("choosing a district sends the camera there", async () => {
    const district = WORLD.districts[2];
    open("/");

    const list = screen.getByRole("navigation", { name: /districts and projects/i });
    await userEvent.click(within(list).getByRole("button", { name: new RegExp(district.title, "i") }));

    expect(scene.showDistrict).toHaveBeenCalledWith(district.key);
  });
});

describe("the tour", () => {
  const featured = PROJECTS.projects.filter((p) => p.featured).map((p) => p.id);
  const order = [
    ...featured,
    ...WORLD.districts.flatMap((d) => d.stations.map((s) => s.id)).filter((id) => !featured.includes(id)),
  ];
  const titleOf = (id: string) => PROJECTS.projects.find((p) => p.id === id)!.title;

  test("the tour starts with the six featured projects", () => {
    expect(order.slice(0, 6).sort()).toEqual(
      ["agent-shield", "ai-health-journal", "metalearnml", "racket-vision", "taintgate", "twin"].sort(),
    );
  });

  test("the button starts a tour that visits every project once, featured first, then starts over", async () => {
    open("/");
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button"));

    for (let i = 0; i < order.length; i++) {
      const panel = screen.getByRole("complementary", { name: titleOf(order[i]) });
      expect(within(panel).getByText(`${i + 1} of ${order.length}`)).toBeInTheDocument();
      await userEvent.click(within(panel).getByRole("button", { name: /next project/i }));
    }

    expect(screen.getByRole("complementary", { name: titleOf(order[0]) })).toBeInTheDocument();
  });

  test("previous from the first project goes to the last", async () => {
    open("/");
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button"));

    const panel = screen.getByRole("complementary", { name: titleOf(order[0]) });
    await userEvent.click(within(panel).getByRole("button", { name: /previous project/i }));

    expect(screen.getByRole("complementary", { name: titleOf(order[order.length - 1]) })).toBeInTheDocument();
  });

  test("each stop sends the camera to that project", async () => {
    open("/");
    await userEvent.click(within(screen.getByRole("banner")).getByRole("button"));

    expect(scene.showStation).toHaveBeenLastCalledWith(order[0]);
  });
});

describe("the game", () => {
  const featured = PROJECTS.projects.filter((p) => p.featured).map((p) => p.id);
  const order = [
    ...featured,
    ...WORLD.districts.flatMap((d) => d.stations.map((s) => s.id)).filter((id) => !featured.includes(id)),
  ];
  const titleOf = (id: string) => PROJECTS.projects.find((p) => p.id === id)!.title;
  const list = () => screen.getByRole("navigation", { name: /districts and projects/i });
  const pick = (id: string) =>
    userEvent.click(within(list()).getByRole("button", { name: new RegExp(`^${titleOf(id)}\\b`, "i") }));
  /** Open a building from the list, then let the drone get there. */
  const visit = async (id: string) => {
    await pick(id);
    const scene = await sceneCallbacks();
    act(() => scene.onNear(id));
  };

  test("opening a building from the list does not count until the drone arrives", async () => {
    open("/");
    await pick(order[3]);
    expect(within(list()).getByText(`Seen 0 of ${order.length}`)).toBeInTheDocument();

    const scene = await sceneCallbacks();
    act(() => scene.onNear(order[3]));

    expect(within(list()).getByText(`Seen 1 of ${order.length}`)).toBeInTheDocument();
  });

  test("flying past a building without opening it does not count", async () => {
    open("/");
    const scene = await sceneCallbacks();

    act(() => scene.onNear(order[4]));

    expect(within(list()).getByText(`Seen 0 of ${order.length}`)).toBeInTheDocument();
  });

  test("arriving at an opened building marks it seen and moves the count", async () => {
    open("/");
    expect(within(list()).getByText(`Seen 0 of ${order.length}`)).toBeInTheDocument();

    await visit(order[3]);

    expect(within(list()).getByText(`Seen 1 of ${order.length}`)).toBeInTheDocument();
    expect(within(list()).getByRole("button", { name: new RegExp(`^${titleOf(order[3])}\\b.*seen`, "i") })).toBeInTheDocument();
  });

  test("opening the same building twice counts once", async () => {
    open("/");
    await visit(order[3]);
    await visit(order[3]);

    expect(within(list()).getByText(`Seen 1 of ${order.length}`)).toBeInTheDocument();
  });

  test("what was seen is remembered on the next visit", async () => {
    const first = open("/");
    await visit(order[0]);
    await visit(order[5]);
    first.unmount();

    open("/");

    expect(within(list()).getByText(`Seen 2 of ${order.length}`)).toBeInTheDocument();
  });

  test("seeing the last building ends in the ask: mail or resume", async () => {
    localStorage.setItem("portfolio.world.seen", JSON.stringify(order.slice(0, -1)));
    open("/");
    expect(screen.queryByRole("region", { name: /all .* seen/i })).toBeNull();

    await visit(order[order.length - 1]);

    const ask = screen.getByRole("region", { name: /all .* seen/i });
    expect(within(ask).getByRole("link", { name: /email/i })).toHaveAttribute("href", `mailto:${CONTACT.email}`);
    expect(within(ask).getByRole("link", { name: /resume/i })).toBeInTheDocument();
  });

  test("the visitor can start over", async () => {
    open("/");
    await visit(order[0]);

    await userEvent.click(within(list()).getByRole("button", { name: /start over/i }));

    expect(within(list()).getByText(`Seen 0 of ${order.length}`)).toBeInTheDocument();
  });

  test("beside a building, Enter opens it", async () => {
    open("/");
    const scene = await sceneCallbacks();

    act(() => scene.onNear(order[7]));
    expect(screen.getByRole("status")).toHaveTextContent(titleOf(order[7]));
    await userEvent.keyboard("{Enter}");

    expect(screen.getByRole("complementary", { name: titleOf(order[7]) })).toBeInTheDocument();
  });

  test("after a click in the list, flying on and pressing Enter opens the building the drone is over", async () => {
    // Found by a tester: the clicked list button kept the keyboard, so Enter
    // pressed it again and sent the drone back.
    const user = userEvent.setup();
    open("/");
    const scene = await sceneCallbacks();
    await user.click(within(list()).getByRole("button", { name: new RegExp(`^${titleOf(order[6])}\\b`, "i") }));

    await user.keyboard("{ArrowUp>}{/ArrowUp}");
    act(() => scene.onNear(order[9]));
    await user.keyboard("{Enter}");

    expect(screen.getByRole("complementary", { name: titleOf(order[9]) })).toBeInTheDocument();
  });

  test("the prompt over a building can be pressed, for a visitor with no Enter key", async () => {
    open("/");
    const scene = await sceneCallbacks();
    act(() => scene.onNear(order[4]));

    await userEvent.click(within(screen.getByRole("status")).getByRole("button", { name: new RegExp(titleOf(order[4])) }));

    expect(screen.getByRole("complementary", { name: titleOf(order[4]) })).toBeInTheDocument();
  });

  test("with all 18 seen, the ask can be closed and brought back", async () => {
    localStorage.setItem("portfolio.world.seen", JSON.stringify(order));
    open("/");
    expect(screen.queryByRole("region", { name: /all .* seen/i })).toBeNull();

    await userEvent.click(within(list()).getByRole("button", { name: /get in touch/i }));
    const ask = screen.getByRole("region", { name: /all .* seen/i });
    expect(within(ask).getByRole("link", { name: /email/i })).toBeInTheDocument();

    await userEvent.click(within(ask).getByRole("button", { name: /keep looking/i }));
    expect(within(list()).getByRole("button", { name: /get in touch/i })).toBeInTheDocument();
  });

  test("arrow keys and W A S D fly the drone, and letting go stops it", async () => {
    // One keyboard for the whole test, so a key held in one step is still held in the next.
    const user = userEvent.setup();
    open("/");
    await sceneCallbacks();

    await user.keyboard("{ArrowUp>}");
    expect(scene.drive).toHaveBeenLastCalledWith(0, 1);
    await user.keyboard("{/ArrowUp}");
    expect(scene.drive).toHaveBeenLastCalledWith(0, 0);

    await user.keyboard("{d>}");
    expect(scene.drive).toHaveBeenLastCalledWith(1, 0);
    await user.keyboard("{/d}");
    expect(scene.drive).toHaveBeenLastCalledWith(0, 0);
  });
});

describe("turning and zooming without a pointer", () => {
  test("there are buttons to turn the world either way and to zoom in and out", async () => {
    open("/");
    // The controls appear once the world is drawn.
    const controls = await screen.findByRole("group", { name: /view/i });

    await userEvent.click(within(controls).getByRole("button", { name: /turn left/i }));
    await userEvent.click(within(controls).getByRole("button", { name: /turn right/i }));
    expect(scene.turn).toHaveBeenCalledTimes(2);
    expect(scene.turn.mock.calls[0][0]).toBe(-scene.turn.mock.calls[1][0]);

    await userEvent.click(within(controls).getByRole("button", { name: /zoom in/i }));
    await userEvent.click(within(controls).getByRole("button", { name: /zoom out/i }));
    expect(scene.zoom).toHaveBeenCalledTimes(2);
  });
});

describe("routes", () => {
  test("without WebGL2 the visitor gets the plain site", () => {
    support.webgl2 = false;
    const { container } = open("/");

    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelector("#projects")).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(HERO.name);
  });

  test("today's site lives unchanged at /plain", () => {
    const { container } = open("/plain");

    expect(container.querySelector("#hero")).not.toBeNull();
    expect(container.querySelector("#projects")).not.toBeNull();
    expect(container.querySelector("#contact")).not.toBeNull();
    expect(screen.getByRole("button", { name: /View Engineering Work/i })).toBeInTheDocument();
  });
});
