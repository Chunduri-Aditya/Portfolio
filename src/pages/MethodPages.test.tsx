import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { HERO } from "../data/content";
import { BUILD_METHOD, EVALS_LIED, HOW_I_WORK } from "../data/method";
import { SITE_PAGES } from "../lib/sitePages";

vi.mock("../world/worldScene", () => ({ startWorld: vi.fn(async () => ({ stop: vi.fn(), setSeen: vi.fn() })) }));
vi.mock("../world/support", () => ({ hasWebGL2: () => true }));

import { AppRoutes } from "../App";

function open(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe("how I work", () => {
  test("the page shows each habit with its record, its limit and a source a reader can open", () => {
    open("/how-i-work");

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("How I work");
    expect(screen.getByText(HERO.method)).toBeInTheDocument();
    const habits = screen.getAllByRole("listitem");
    expect(habits).toHaveLength(HOW_I_WORK.steps.length);
    HOW_I_WORK.steps.forEach((step, i) => {
      expect(within(habits[i]).getByRole("heading", { level: 2 })).toHaveTextContent(step.title);
      expect(habits[i]).toHaveTextContent(step.record);
      expect(habits[i]).toHaveTextContent(step.limit);
      expect(within(habits[i]).getByRole("link").getAttribute("href")).toMatch(
        /^https:\/\/github\.com\/Chunduri-Aditya\/agent-shield\/blob\/main\//,
      );
    });
  });

  test("every habit names the fact rows it rests on, and states a limit", () => {
    for (const step of HOW_I_WORK.steps) {
      expect(step.rows.length, step.title).toBeGreaterThan(0);
      for (const row of step.rows) expect(row).toMatch(/^[A-Z]{1,4}\d+$/);
      expect(step.limit.length, step.title).toBeGreaterThan(20);
    }
  });

  test("who built what stays off the site until the fact file allows the sentence", () => {
    // truth.md marks the sentence "Record only, never print". The owner lifts
    // that with a change he applies himself; only then does this flag turn.
    expect(BUILD_METHOD.cleared).toBe(false);
    open("/how-i-work");
    expect(document.body.textContent).not.toContain(BUILD_METHOD.sentence);
  });

  test("the page leads on to the five cases", () => {
    open("/how-i-work");

    expect(screen.getByRole("link", { name: /where my evals lied/i })).toHaveAttribute("href", "/evals-lied");
  });
});

describe("where my evals lied", () => {
  test("the page tells five cases, each with what was wrong, the rule taken from it and where it is recorded", () => {
    open("/evals-lied");

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Where my evals lied");
    const cases = screen.getAllByRole("listitem");
    expect(cases).toHaveLength(5);
    EVALS_LIED.cases.forEach((c, i) => {
      expect(within(cases[i]).getByRole("heading", { level: 2 })).toHaveTextContent(c.title);
      expect(cases[i]).toHaveTextContent(c.rule);
      expect(cases[i]).toHaveTextContent(c.where);
    });
  });

  test("no score from the write up is printed (truth.md PMT1)", () => {
    const text = JSON.stringify(EVALS_LIED);
    // A score is a decimal such as 0.800, or a count out of a total such as "4 of 5".
    expect(text).not.toMatch(/\d\.\d/);
    expect(text).not.toMatch(/\d+ of \d+/);
  });

  test("it is never called a blog post or an article, and it links the file itself", () => {
    open("/evals-lied");

    expect(document.body.textContent).not.toMatch(/blog|article/i);
    expect(screen.getByRole("link", { name: /full write up/i }).getAttribute("href")).toMatch(
      /agent-shield\/blob\/main\/docs\/posts\/where_my_evals_lied\.md$/,
    );
  });
});

describe("reaching the two pages", () => {
  test("the first screen links to both", () => {
    open("/");

    const identity = screen.getByRole("banner");
    expect(within(identity).getByRole("link", { name: HERO.method })).toHaveAttribute("href", "/how-i-work");
    expect(within(identity).getByRole("link", { name: /where my evals lied/i })).toHaveAttribute("href", "/evals-lied");
  });

  test("each page has an address the build emits a file for", () => {
    expect([...SITE_PAGES]).toEqual(expect.arrayContaining(["how-i-work", "evals-lied", "plain"]));
  });

  test("each page offers the way back to the world and to the list of all work", () => {
    for (const path of ["/how-i-work", "/evals-lied"]) {
      const view = open(path);
      const back = screen.getByRole("navigation", { name: /back/i });
      expect(within(back).getByRole("link", { name: /the world/i })).toHaveAttribute("href", "/");
      expect(within(back).getByRole("link", { name: /all work/i })).toHaveAttribute("href", "/plain#projects");
      view.unmount();
    }
  });
});
