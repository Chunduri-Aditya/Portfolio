import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import CaseStudy from "./CaseStudy";
import { PROJECTS } from "../data/content";
import { hasCaseStudy } from "../lib/caseStudies";
import { HUE } from "../components/ProjectCard";

/**
 * Mounts the real route so the test exercises param parsing, not just the
 * component with a hand-fed prop.
 */
function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<div>home</div>} />
        <Route path="/work/:projectId" element={<CaseStudy />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("CaseStudy", () => {
  test("renders the project named in the URL", () => {
    renderAt("/work/agent-shield");

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Agent Shield");
  });

  test("renders the sections a hiring manager reads for", () => {
    renderAt("/work/agent-shield");

    for (const label of ["Evidence", "Architecture", "Tradeoffs", "Key engineering decisions"]) {
      expect(screen.getByRole("heading", { level: 2, name: label })).toBeInTheDocument();
    }
  });

  test("shows the hand-drawn architecture diagram, not just the flow summary", () => {
    const { container } = renderAt("/work/agent-shield");

    const pre = container.querySelector("pre");
    expect(pre).not.toBeNull();
    expect(pre?.textContent).toBe(
      PROJECTS.projects.find((p) => p.id === "agent-shield")?.architecture.diagram,
    );
  });

  test("an unknown project id redirects home instead of rendering an empty page", () => {
    renderAt("/work/not-a-real-project");

    expect(screen.getByText("home")).toBeInTheDocument();
  });

  test("private work offers request-access rather than a link that would 404", () => {
    renderAt("/work/racket-vision");

    const link = screen.getByRole("link", { name: /request access/i });
    expect(link.getAttribute("href")).toMatch(/^mailto:/);
    expect(screen.queryByRole("link", { name: /^GitHub$/ })).not.toBeInTheDocument();
  });

  test("work that is on no host offers a walkthrough, since there is no repository to open", () => {
    renderAt("/work/taintgate");

    const link = screen.getByRole("link", { name: /ask for a walkthrough/i });
    expect(link.getAttribute("href")).toMatch(/^mailto:.*Walkthrough/);
    expect(screen.queryByRole("link", { name: /request access/i })).not.toBeInTheDocument();
  });

  test("no status badge is printed on a case study", () => {
    renderAt("/work/taintgate");

    expect(document.body.textContent).not.toMatch(/SHIPPED|PROTOTYPE/);
  });

  test("a project without a case study redirects home rather than showing a stub", () => {
    // ChatDB is a known id, so the unknown-id guard above never fires on it.
    // Without its own check it would render 258 words under the same chrome the
    // 1,199-word flagships use.
    renderAt("/work/chatdb");

    expect(screen.getByText("home")).toBeInTheDocument();
  });

  test("a renamed id redirects to the renamed case study, not home", () => {
    // jarvis became taintgate. The old address is in sent applications, so it
    // has to land on the same page under its new name rather than on the home
    // page like an id that never existed. The route table above already has
    // /work/:projectId, so the Navigate lands on the same route with the new id.
    renderAt("/work/jarvis");

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("taintgate");
    expect(screen.queryByText("home")).toBeNull();
  });

  test("every project that claims a case study has one that renders", () => {
    for (const project of PROJECTS.projects.filter(hasCaseStudy)) {
      const { unmount } = renderAt(`/work/${project.id}`);
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(project.title);
      unmount();
    }
  });

  test("every discipline has an accent hue, so none falls back silently", () => {
    // The map held 9 entries against 11 disciplines, so two projects rendered in
    // the fallback colour and nothing said so.
    for (const project of PROJECTS.projects) {
      expect(HUE[project.discipline], `no hue for "${project.discipline}"`).toBeDefined();
    }
  });
});

describe("moving between case studies", () => {
  const withPage = PROJECTS.projects.filter(hasCaseStudy);

  test("a case study opens with the plain line before the technical paragraph", () => {
    const project = withPage[0];
    const { container } = renderAt(`/work/${project.id}`);

    const text = container.textContent ?? "";
    expect(text.indexOf(project.hook)).toBeGreaterThan(-1);
    expect(text.indexOf(project.hook)).toBeLessThan(text.indexOf(project.oneLiner));
  });

  test("each case study links to the one before and the one after, in list order", () => {
    const project = withPage[1];
    renderAt(`/work/${project.id}`);

    const more = screen.getByRole("navigation", { name: /more case studies/i });
    expect(within(more).getByRole("link", { name: new RegExp(withPage[0].title) })).toHaveAttribute("href", `/work/${withPage[0].id}`);
    expect(within(more).getByRole("link", { name: new RegExp(withPage[2].title) })).toHaveAttribute("href", `/work/${withPage[2].id}`);
  });

  test("the last case study leads back round to the first", () => {
    const last = withPage[withPage.length - 1];
    renderAt(`/work/${last.id}`);

    const more = screen.getByRole("navigation", { name: /more case studies/i });
    expect(within(more).getByRole("link", { name: new RegExp(`Next.*${withPage[0].title}`) })).toBeInTheDocument();
  });

  test("the way back offers the list of all work and the world", () => {
    renderAt(`/work/${withPage[0].id}`);

    const back = screen.getByRole("navigation", { name: /back/i });
    expect(within(back).getByRole("link", { name: /all work/i })).toHaveAttribute("href", "/plain#projects");
    expect(within(back).getByRole("link", { name: /the world/i })).toHaveAttribute("href", "/");
  });

  test("reading a case study counts the project as seen", () => {
    localStorage.clear();
    renderAt(`/work/${withPage[3].id}`);

    expect(JSON.parse(localStorage.getItem("portfolio.world.seen") ?? "[]")).toContain(withPage[3].id);
  });

  test("a featured case study shows its architecture as a picture with every part named", () => {
    renderAt("/work/taintgate");

    const picture = screen.getByRole("img", { name: /parts of taintgate/i });
    expect(picture.getAttribute("src")).toMatch(/diagrams\/taintgate\.webp$/);
    const names = within(screen.getByRole("figure")).getAllByRole("listitem").map((li) => li.textContent);
    expect(names).toEqual([
      "Tool result",
      "PostToolUse hook",
      "Agent Shield screener",
      "Clean: pass through",
      "Flagged: wrap, strong flag: taint",
      "PreToolUse gate",
    ]);
  });

  test("a case study without a rendered picture keeps its text diagram in the open", () => {
    const { container } = renderAt("/work/sourcewarden");

    expect(screen.queryByRole("figure")).toBeNull();
    expect(container.querySelector("details pre")).toBeNull();
    expect(container.querySelector("pre")).not.toBeNull();
  });
});
