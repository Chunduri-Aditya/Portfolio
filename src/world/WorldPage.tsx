import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { CONTACT, HERO, OUTSIDE_WORK, PROJECTS, type Project } from "../data/content";
import { hasCaseStudy } from "../lib/caseStudies";
import { Icon } from "../lib/iconMap";
import { readSeen, writeSeen } from "./seen";
import { WORLD, districtOf, type Vec3 } from "./worldData";
import type { WorldHandle } from "./worldScene";

const WORLD_URL = `${import.meta.env.BASE_URL}world/world.glb`;

const PROJECT_BY_ID = new Map(PROJECTS.projects.map((p) => [p.id, p]));
const STATION_BY_ID = new Map(WORLD.districts.flatMap((d) => d.stations).map((s) => [s.id, s]));

/**
 * The tour visits every project once: the six featured ones first, so a
 * visitor who stops early has seen the strongest work, then the rest district
 * by district.
 */
const FEATURED = PROJECTS.projects.filter((p) => p.featured).map((p) => p.id);
const TOUR = [
  ...FEATURED,
  ...WORLD.districts.flatMap((d) => d.stations.map((s) => s.id)).filter((id) => !FEATURED.includes(id)),
];
/** Which building's name wins a place when two would overlap: the featured six, then the rest. */
const NAME_ORDER = TOUR;

/**
 * What each district is about, for a reader who is not an engineer. The names
 * of the districts are an engineer's words; these lines are not.
 */
const DISTRICT_IN_PLAIN_WORDS: Record<string, string> = {
  "proving-ground": "Testing AI systems on purpose, to find where they fail before anyone depends on them.",
  gatehouse: "Guard rails for AI that can take actions: what it may touch, and what stops it.",
  "control-room": "Several AI helpers working on one job, with a person approving what matters.",
  archive: "Getting an AI to find the right note or past entry, and checking that it really did.",
  studio: "Software that watches video or listens to music and makes sense of it.",
};

/** Keys that fly the drone, as steps right and up on the screen. */
const DRIVE_KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, 1], s: [0, -1], a: [-1, 0], d: [1, 0],
};

/** One press of a turn button or key: an eighth of a full turn. */
const TURN_STEP = Math.PI / 4;
const ZOOM_STEP = 0.75;

const CONTROL =
  "flex h-9 w-9 items-center justify-center rounded-full text-base font-semibold text-text-dim hover:bg-white/[0.08] hover:text-text";

/** Solid, so nothing drawn in the world ever sits behind text. */
const PANEL = "rounded-3xl border border-white/[0.12] bg-ink-2 shadow-lift";

/**
 * The home page: the portfolio as a place.
 *
 * Five districts, one per field of work, and one station per project. The
 * picture is made in Blender (blender/world.py) and drawn by worldScene.ts.
 *
 * Two rules shape this page, both learned from a hero backdrop that failed:
 *
 * 1. Nothing drawn sits behind text. Name, role and the one button live in a
 *    solid panel, so a visitor in a hurry reads who this is in the first
 *    second, before the world has even loaded.
 * 2. Nothing moves on its own. The world turns when the visitor drags it,
 *    zooms when they scroll, and the camera goes somewhere only when they
 *    press a district or a project, in the picture or in the list. Every one
 *    of those also has a button or a key, so no pointer is needed.
 *
 * It plays like a small game of looking around. The visitor flies a drone with the
 * arrow keys or W A S D, pulls up beside a building and opens it, and the
 * count of buildings seen fills up to all of them, which ends in the one ask
 * this site has: write to me, or read the resume. Nobody has to play: a click
 * on a building or on the list sends the drone there and opens the building at
 * once, so the facts are never behind the game.
 *
 * The list on the right is the same world as text: every district and every
 * project is a real button, so the keyboard and a screen reader reach
 * everything the pointer can. The canvas itself is hidden from them.
 *
 * Every name, status and sentence here comes from src/data/content.ts. The
 * picture carries no text of its own.
 */
const WorldPage: React.FC = () => {
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const identity = useRef<HTMLElement>(null);
  const world = useRef<WorldHandle | null>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const tipRef = useRef<HTMLDivElement>(null);
  const hoveredRef = useRef<string | null>(null);
  /** The name over each building, by project id. */
  const names = useRef(new Map<string, HTMLElement>());
  const chosenRef = useRef<string | null>(null);
  const panelOpen = useRef(false);

  const [ready, setReady] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  /** The building the drone is over, when the visitor flew there. */
  const [near, setNear] = useState<string | null>(null);
  const [seen, setSeen] = useState<Set<string>>(() => readSeen(TOUR));
  /** The ask is shown once, when the last building is opened in this visit. */
  const [askOpen, setAskOpen] = useState(false);
  const held = useRef(new Set<string>());

  const chooseDistrict = useCallback((key: string) => {
    panelOpen.current = true;
    setChosen(null);
    setDistrict(key);
    world.current?.setHighlight(null);
    world.current?.showDistrict(key);
  }, []);

  const chooseProject = useCallback((id: string) => {
    panelOpen.current = true;
    setChosen(id);
    setDistrict(districtOf(id)?.key ?? null);
    world.current?.setHighlight(id);
    world.current?.showStation(id);
  }, []);

  const showAll = useCallback(() => {
    panelOpen.current = false;
    setChosen(null);
    setDistrict(null);
    world.current?.setHighlight(null);
    world.current?.showAll();
  }, []);

  const startOver = useCallback(() => {
    const none = new Set<string>();
    writeSeen(none);
    setSeen(none);
    setAskOpen(false);
  }, []);

  // A building counts as seen when its panel is open and the drone is over
  // it. A click in the list opens the panel at once and sends the drone, so
  // nobody waits to read, but the count moves only when the drone arrives.
  useEffect(() => {
    if (!chosen || near !== chosen) return;
    setSeen((before) => {
      if (before.has(chosen)) return before;
      const after = new Set(before).add(chosen);
      writeSeen(after);
      if (after.size === TOUR.length) setAskOpen(true);
      return after;
    });
  }, [chosen, near]);

  // The names in the picture give the open project's name the first place.
  useEffect(() => {
    chosenRef.current = chosen;
  }, [chosen]);

  // The scene marks seen buildings on the ground.
  useEffect(() => {
    if (ready) world.current?.setSeen([...seen]);
  }, [seen, ready]);

  /** One stop along the tour, forward or back, wrapping at both ends. */
  const step = useCallback(
    (by: number) => {
      const at = chosen ? TOUR.indexOf(chosen) : by > 0 ? -1 : 0;
      chooseProject(TOUR[(at + by + TOUR.length) % TOUR.length]);
    },
    [chosen, chooseProject],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const main = mainRef.current;
    if (!canvas || !main) return;
    let cancelled = false;

    // The panels cover the left and right on a wide screen, the top and bottom
    // on a narrow one. The scene frames the world in what is left. The left
    // side is only fully taken once a project's panel is open under the
    // identity panel; before that the world may use the space below it.
    const insets = () => {
      const wide = main.clientWidth >= 1024;
      if (!wide) {
        // On a phone the identity panel is on top and the list, or an open
        // panel, at the bottom. The world gets what lies between, measured, so
        // a longer first sentence cannot push the panel over the picture.
        const top = (identity.current?.offsetHeight ?? 220) + 20;
        const bottom = main.clientHeight * (panelOpen.current ? 0.48 : 0.26) + (panelOpen.current ? 16 : 72);
        return { top, right: 12, bottom, left: 12 };
      }
      // The identity panel is about 350 wide and 300 tall. The world is framed clear of it.
      return { top: panelOpen.current ? 32 : 90, right: 344, bottom: 64, left: panelOpen.current ? 460 : 400 };
    };

    const place = (toScreen: (p: Vec3) => { x: number; y: number }, droneAt: Vec3) => {
      const frame = main.getBoundingClientRect();
      /** What the page's own panels cover. No name goes under one. */
      const panels: { x0: number; y0: number; x1: number; y1: number }[] = [];
      for (const el of main.querySelectorAll<HTMLElement>("[data-covers]")) {
        const r = el.getBoundingClientRect();
        if (r.width > 0) panels.push({ x0: r.left - frame.left, y0: r.top - frame.top, x1: r.right - frame.left, y1: r.bottom - frame.top });
      }
      // No name lies on the drone either.
      const drone = toScreen(droneAt);
      const droneBox = { x0: drone.x - 34, y0: drone.y - 26, x1: drone.x + 34, y1: drone.y + 26 };
      const overlaps = (a: { x0: number; y0: number; x1: number; y1: number }, b: typeof a) =>
        a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
      const taken = [...panels, droneBox];

      // Every building carries its project's name: just above it, or just below
      // when that place is taken. Where neither is free, the less important
      // name is left out until the visitor zooms in or turns the world: the
      // open project first, then the six featured ones, then the rest. The
      // hovered building shows its tip instead. Building names are placed
      // before district names, which take what room is left.
      const order = chosenRef.current ? [chosenRef.current, ...NAME_ORDER.filter((id) => id !== chosenRef.current)] : NAME_ORDER;
      for (const id of order) {
        const el = names.current.get(id);
        const at = STATION_BY_ID.get(id);
        if (!el || !at) continue;
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        const above = toScreen([at.at[0], at.top + 0.55, at.at[2]]);
        const below = toScreen([at.at[0], at.at[1], at.at[2]]);
        const spots = [
          { x: above.x, y: above.y - h, box: { x0: above.x - w / 2 - 3, y0: above.y - h - 3, x1: above.x + w / 2 + 3, y1: above.y + 3 } },
          { x: below.x, y: below.y + 16, box: { x0: below.x - w / 2 - 3, y0: below.y + 13, x1: below.x + w / 2 + 3, y1: below.y + 19 + h } },
        ];
        // The open project's name gives way to nothing but the panels and the drone.
        const blockers = id === chosenRef.current ? [...panels, droneBox] : taken;
        const spot =
          id === hoveredRef.current
            ? undefined
            : spots.find(
                ({ box }) =>
                  box.x0 > 0 && box.y0 > 0 && box.x1 < frame.width && box.y1 < frame.height && !blockers.some((t) => overlaps(box, t)),
              );
        el.style.visibility = spot ? "visible" : "hidden";
        if (!spot) continue;
        el.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px) translate(-50%, 0)`;
        taken.push(spot.box);
      }

      // A district's name sits just outside the corner of its plate that
      // points away from the middle of the world, whichever corner that is
      // after a turn. There it lies over empty ground, never over a neighbour,
      // where it would read as the neighbour's name. The middle district has
      // no outer corner, so its name floats over its own landmark.
      const middle = toScreen([0, 0, 0]);
      for (const d of WORLD.districts) {
        const el = labels.current.get(d.key);
        if (!el) continue;
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        if (d.at[0] === 0 && d.at[2] === 0) {
          const top = toScreen([0, 5.4, 0]);
          const box = { x0: top.x - w / 2, y0: top.y - h, x1: top.x + w / 2, y1: top.y };
          const free = !taken.some((t) => overlaps(box, t));
          el.style.visibility = free ? "visible" : "hidden";
          el.style.transform = `translate(${Math.round(top.x)}px, ${Math.round(top.y)}px) translate(-50%, -100%)`;
          if (free) taken.push(box);
          continue;
        }
        const reach = d.size / 2;
        let outer = middle;
        let farthest = -1;
        for (const [sx, sz] of [[-reach, -reach], [reach, -reach], [reach, reach], [-reach, reach]]) {
          const corner = toScreen([d.at[0] + sx, 0, d.at[2] + sz]);
          const distance = Math.hypot(corner.x - middle.x, corner.y - middle.y);
          if (distance > farthest) {
            farthest = distance;
            outer = corner;
          }
        }
        const push = 20 / Math.max(farthest, 1);
        // Kept clear of the list on the right, so a name is never cut off under it.
        // Nudged clear of the list on the right when its corner is close to it.
        // A name that would have to move far from its district, or would lie
        // under a panel or on the drone, is left out until the view changes.
        const half = w / 2 + 8;
        const rightEdge = main.clientWidth - (main.clientWidth >= 1024 ? 344 : 0);
        const natural = outer.x + (outer.x - middle.x) * push;
        const x = Math.min(Math.max(natural, half), rightEdge - half);
        const y = outer.y + (outer.y - middle.y) * push;
        const box = { x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 };
        const free = Math.abs(x - natural) < 70 && !taken.some((t) => overlaps(box, t));
        el.style.visibility = free ? "visible" : "hidden";
        el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%)`;
        if (free) taken.push(box);
      }
      const tip = tipRef.current;
      const station = hoveredRef.current
        ? WORLD.districts.flatMap((d) => d.stations).find((s) => s.id === hoveredRef.current)
        : undefined;
      if (tip && station) {
        const { x, y } = toScreen([station.at[0], station.top + 0.4, station.at[2]]);
        tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
      }
    };

    void import("./worldScene")
      .then(({ startWorld }) =>
        startWorld(
          canvas,
          WORLD,
          {
            onHover: (id) => {
              hoveredRef.current = id;
              setHovered(id);
            },
            onPickStation: chooseProject,
            onPickDistrict: chooseDistrict,
            onNear: setNear,
            onView: place,
          },
          { url: WORLD_URL, reduceMotion: Boolean(reduce), insets },
        ),
      )
      .then((handle) => {
        if (cancelled) {
          handle.stop();
          return;
        }
        world.current = handle;
        setReady(true);
      })
      // The world could not be drawn. The plain site says everything it would have.
      .catch(() => {
        if (!cancelled) navigate("/plain", { replace: true });
      });

    return () => {
      cancelled = true;
      world.current?.stop();
      world.current = null;
    };
  }, [reduce, navigate, chooseProject, chooseDistrict]);

  useEffect(() => {
    const driveKey = (event: KeyboardEvent) => (event.key.length === 1 ? event.key.toLowerCase() : event.key);
    /** Tell the scene which way the held keys point: right and up on the screen. */
    const steer = () => {
      let x = 0;
      let y = 0;
      for (const key of held.current) {
        x += DRIVE_KEYS[key][0];
        y += DRIVE_KEYS[key][1];
      }
      world.current?.drive(Math.sign(x), Math.sign(y));
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = driveKey(event);
      if (key in DRIVE_KEYS) {
        // Taking the stick takes the keyboard off whatever button was last
        // pressed. Otherwise Enter over the next building would press that
        // button again and send the drone back.
        const focused = document.activeElement;
        if (focused instanceof HTMLElement && focused !== document.body && !focused.matches("input, textarea")) {
          if (focused.matches("button, a")) focused.blur();
        }
        held.current.add(key);
        steer();
        event.preventDefault();
        return;
      }
      // Enter and Space belong to whatever button has the focus. Only when
      // none has do they open the building the drone is over.
      const onControl = event.target instanceof HTMLElement && event.target.closest("button, a, input, textarea");
      switch (event.key) {
        case "Escape": showAll(); break;
        case "Enter": case " ":
          if (onControl || !near) return;
          chooseProject(near);
          break;
        case "q": case "Q": world.current?.turn(-TURN_STEP); break;
        case "e": case "E": world.current?.turn(TURN_STEP); break;
        case "+": case "=": world.current?.zoom(ZOOM_STEP); break;
        case "-": case "_": world.current?.zoom(1 / ZOOM_STEP); break;
        case "m": case "M": showAll(); break;
        case "n": case "N": step(1); break;
        case "p": case "P": step(-1); break;
        default: return;
      }
      event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (held.current.delete(driveKey(event))) steer();
    };
    // A key held while the window loses focus never sends its key up.
    const release = () => {
      if (held.current.size === 0) return;
      held.current.clear();
      steer();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", release);
    };
  }, [showAll, step, near, chooseProject]);

  const chosenProject = chosen ? PROJECT_BY_ID.get(chosen) : undefined;
  // The open building needs no tip: its panel is on screen, and the tip would lie on the drone.
  const hoveredProject = hovered && hovered !== chosen ? PROJECT_BY_ID.get(hovered) : undefined;
  const nearProject = near && near !== chosen ? PROJECT_BY_ID.get(near) : undefined;
  const districtInView = district ? WORLD.districts.find((d) => d.key === district) : undefined;

  const groups = useMemo(
    () =>
      WORLD.districts.map((d) => ({
        district: d,
        projects: d.stations.map((s) => PROJECT_BY_ID.get(s.id)).filter((p): p is Project => Boolean(p)),
      })),
    [],
  );

  return (
    <main ref={mainRef} className="relative h-[100dvh] w-full overflow-hidden bg-ink font-sans text-text antialiased">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full touch-none transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`}
      />

      {/* Names in the picture. Decoration for the eye: the list holds the real ones. */}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${ready ? "" : "invisible"}`}>
        {WORLD.districts.map((d) => (
          <div
            key={d.key}
            ref={(el) => {
              if (el) labels.current.set(d.key, el);
              else labels.current.delete(d.key);
            }}
            className="absolute left-0 top-0 hidden whitespace-nowrap rounded-full border border-white/[0.14] bg-ink-2 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-text-dim sm:block"
          >
            <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: d.accent }} />
            {d.title}
          </div>
        ))}
        {/* The project's name over each building. */}
        {TOUR.map((id) => {
          const project = PROJECT_BY_ID.get(id);
          return project ? (
            <div
              key={id}
              data-name={id}
              ref={(el) => {
                if (el) names.current.set(id, el);
                else names.current.delete(id);
              }}
              style={{ visibility: "hidden" }}
              className={`absolute left-0 top-0 hidden whitespace-nowrap rounded-md border bg-ink-2/90 px-1.5 py-0.5 text-[10.5px] font-semibold leading-tight sm:block ${chosen === id ? "border-white/40 text-text" : "border-white/[0.1] text-text-dim"}`}
            >
              {project.featured && <span className="mr-1 inline-block h-1 w-1 rounded-full bg-accent-gold align-middle" />}
              {project.title}
            </div>
          ) : null;
        })}
        <div
          ref={tipRef}
          className={`absolute left-0 top-0 rounded-2xl border border-white/[0.16] bg-ink-2 px-3 py-2 shadow-soft ${hoveredProject ? "" : "invisible"}`}
        >
          {hoveredProject && (
            <>
              <p className="whitespace-nowrap text-sm font-semibold text-text">{hoveredProject.title}</p>
              <p className="max-w-[16rem] text-[11px] leading-snug text-text-dim">{hoveredProject.subtitle}</p>
            </>
          )}
        </div>
      </div>

      {/* Who this is. Real text, readable before the world loads. */}
      <header
        ref={identity}
        data-covers
        className={`absolute left-3 right-3 top-3 z-10 p-4 lg:left-8 lg:right-auto lg:top-8 lg:w-[26rem] lg:p-7 ${PANEL}`}
      >
        <div className="mb-3 flex flex-wrap items-center gap-3">
          {/* Focus lands here after a route change so a screen reader starts at the
              name. That focus is not a Tab press, so it shows no ring; the inline
              style is needed because the global :focus-visible rule outranks a
              utility class. */}
          <h1
            data-route-heading
            tabIndex={-1}
            style={{ outline: "none" }}
            className="font-display text-sm uppercase tracking-[0.2em] text-text-dim"
          >
            {HERO.name}
          </h1>
          <span className="flex items-center gap-1.5 text-xs font-medium text-accent-viridian">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent-viridian" />
            {HERO.availability}
          </span>
        </div>
        <p className="font-display text-2xl leading-[1.05] text-text lg:text-[2.6rem]">{HERO.roleLabel}</p>
        <p className="mt-3 text-sm leading-relaxed text-text lg:mt-4 lg:text-base">{HERO.headline}</p>
        {/* How he works, in one line, and the way to the page that shows it. */}
        <Link
          to="/how-i-work"
          className="mt-2 block text-[13px] leading-relaxed text-text-dim underline decoration-white/20 underline-offset-4 hover:text-text"
        >
          {HERO.method}
        </Link>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 lg:mt-7">
          <button
            type="button"
            onClick={() => chooseProject(TOUR[0])}
            className="group flex items-center gap-2.5 rounded-full bg-accent-sapphire-deep px-5 py-2.5 text-sm font-bold text-white transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            Take the tour
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
              <Icon name="ArrowUpRight" size={13} />
            </span>
          </button>
          <a
            href={HERO.ctas.resume.href}
            target="_blank"
            rel="noreferrer"
            aria-label="View resume (PDF)"
            className="flex items-center gap-2 text-sm font-semibold text-text-dim underline decoration-white/25 underline-offset-4 hover:text-text"
          >
            <Icon name={HERO.ctas.resume.iconName} size={15} />
            {HERO.ctas.resume.label}
          </a>
          <Link
            to="/evals-lied"
            className="text-sm font-semibold text-text-dim underline decoration-white/25 underline-offset-4 hover:text-text"
          >
            Where my evals lied
          </Link>
          <Link
            to="/plain"
            className="text-sm font-semibold text-text-dim underline decoration-white/25 underline-offset-4 hover:text-text"
          >
            Read it as one page
          </Link>
        </div>
      </header>

      {/* The chosen project. */}
      {chosenProject && (
        <aside
          key={chosenProject.id}
          aria-label={chosenProject.title}
          data-covers
          className={`absolute bottom-3 left-3 right-3 z-20 max-h-[46dvh] overflow-y-auto p-5 lg:bottom-8 lg:left-8 lg:right-auto lg:w-[26rem] lg:p-6 ${PANEL}`}
        >
          {/* The tour sits at the top, so its arrows stay put from one project to the next. */}
          <div className="mb-3 flex items-center justify-between gap-3 border-b border-white/[0.1] pb-3">
            <p className="eyebrow" style={{ color: districtOf(chosenProject.id)?.accent }}>
              {districtOf(chosenProject.id)?.title}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => step(-1)} aria-label="Previous project" className={CONTROL}>
                <span aria-hidden="true">←</span>
              </button>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-dim">
                {TOUR.indexOf(chosenProject.id) + 1} of {TOUR.length}
              </p>
              <button type="button" onClick={() => step(1)} aria-label="Next project" className={CONTROL}>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
          <h2 className="font-display text-2xl leading-tight text-text">{chosenProject.title}</h2>
          <p className="mt-1 text-sm text-text-dim">{chosenProject.subtitle}</p>
          {chosenProject.note && (
            <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-text-dim">{chosenProject.note}</p>
          )}
          <p className="mt-3 text-sm leading-relaxed text-text">{chosenProject.hook}</p>
          {chosenProject.lens && <p className="mt-2 text-[13px] italic leading-relaxed text-text-dim">{chosenProject.lens}</p>}
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {chosenProject.tags.slice(0, 5).map((tag) => (
              <li key={tag} className="rounded-full border border-white/[0.12] px-2.5 py-0.5 text-[11px] text-text-dim">
                {tag}
              </li>
            ))}
          </ul>
          {/* The card's own result tiles, so the panel carries evidence and not only a description. */}
          {chosenProject.metrics.length > 0 && (
            <dl className="mt-4 grid gap-2">
              {chosenProject.metrics.slice(0, 3).map((m) => (
                <div key={m.label} className="rounded-xl border border-white/[0.1] px-3 py-2">
                  <dt className="text-[11px] text-text-dim">{m.label}</dt>
                  <dd className="font-mono text-sm text-text">{m.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            {hasCaseStudy(chosenProject) ? (
              <Link
                to={`/work/${chosenProject.id}`}
                className="rounded-full bg-accent-sapphire-deep px-5 py-2.5 text-sm font-bold text-white"
              >
                Read the case study
              </Link>
            ) : (
              <Link
                to="/plain#projects"
                className="text-sm font-semibold text-text-dim underline decoration-white/25 underline-offset-4 hover:text-text"
              >
                Find it on the one page version
              </Link>
            )}
            <button
              type="button"
              onClick={showAll}
              className="text-sm font-semibold text-text-dim underline decoration-white/25 underline-offset-4 hover:text-text"
            >
              Back to the whole world
            </button>
          </div>
        </aside>
      )}

      {/* A district on its own: what it is about in plain words, and what is in it. */}
      {districtInView && !chosenProject && (
        <aside
          aria-label={districtInView.title}
          data-covers
          className={`absolute bottom-3 left-3 right-3 z-20 max-h-[46dvh] overflow-y-auto p-5 lg:bottom-8 lg:left-8 lg:right-auto lg:w-[26rem] lg:p-6 ${PANEL}`}
        >
          <p className="eyebrow mb-2" style={{ color: districtInView.accent }}>
            District
          </p>
          <h2 className="font-display text-2xl leading-tight text-text">{districtInView.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-text">{DISTRICT_IN_PLAIN_WORDS[districtInView.key]}</p>
          <ul className="mt-4 flex flex-col gap-1">
            {districtInView.stations.map((s) => {
              const p = PROJECT_BY_ID.get(s.id);
              return p ? (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => chooseProject(p.id)}
                    className="w-full rounded-xl border border-white/[0.1] px-3 py-2 text-left hover:bg-white/[0.06]"
                  >
                    <span className="block text-sm font-semibold text-text">{p.title}</span>
                    <span className="block text-[12px] leading-snug text-text-dim">{p.hook}</span>
                  </button>
                </li>
              ) : null;
            })}
          </ul>
          <button
            type="button"
            onClick={showAll}
            className="mt-4 text-sm font-semibold text-text-dim underline decoration-white/25 underline-offset-4 hover:text-text"
          >
            Back to the whole world
          </button>
        </aside>
      )}

      {/* Turning and zooming for a keyboard, a switch, or a thumb. A drag and the wheel do the same. */}
      {ready && (
        <div
          role="group"
          data-covers
          aria-label="View"
          className={`absolute left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 px-2 py-1.5 max-lg:bottom-[calc(26dvh+1.25rem)] lg:bottom-8 ${PANEL} !rounded-full ${chosenProject || districtInView ? "max-lg:hidden" : ""}`}
        >
          <button type="button" onClick={() => world.current?.turn(-TURN_STEP)} aria-label="Turn left" className={CONTROL}>
            <span aria-hidden="true">↺</span>
          </button>
          <button type="button" onClick={() => world.current?.turn(TURN_STEP)} aria-label="Turn right" className={CONTROL}>
            <span aria-hidden="true">↻</span>
          </button>
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-white/[0.14]" />
          <button type="button" onClick={() => world.current?.zoom(ZOOM_STEP)} aria-label="Zoom in" className={CONTROL}>
            <span aria-hidden="true">+</span>
          </button>
          <button type="button" onClick={() => world.current?.zoom(1 / ZOOM_STEP)} aria-label="Zoom out" className={CONTROL}>
            <span aria-hidden="true">−</span>
          </button>
          <p className="hidden pl-2 pr-3 text-[11px] text-text-dim xl:block">
            Arrows or W A S D fly. Drag to turn. Scroll to zoom.
          </p>
        </div>
      )}

      {/* Beside a building: say so, and say how to open it. */}
      {nearProject && (
        <p
          role="status"
          data-covers
          className={`absolute left-1/2 z-10 -translate-x-1/2 px-4 py-2 text-sm text-text max-lg:bottom-[calc(26dvh+4.75rem)] lg:bottom-24 ${PANEL} !rounded-full`}
        >
          {/* A button, so a finger can do what the Enter key does. */}
          <button type="button" onClick={() => chooseProject(nearProject.id)} className="flex items-center">
            <kbd className="mr-2 rounded-md border border-white/[0.2] px-1.5 py-0.5 font-mono text-[11px] text-text-dim max-lg:hidden">Enter</kbd>
            Open {nearProject.title}
          </button>
        </p>
      )}

      {/* The end of the game is the one thing this site asks for. */}
      {askOpen && (
        <section
          aria-label={`All ${TOUR.length} seen`}
          data-covers
          className={`absolute left-1/2 top-8 z-30 w-[min(92vw,26rem)] -translate-x-1/2 p-6 ${PANEL}`}
        >
          <p className="eyebrow mb-2 text-accent-gold">All {TOUR.length} seen</p>
          <h2 className="font-display text-2xl leading-tight text-text">You have been through all of it.</h2>
          <p className="mt-2 text-sm leading-relaxed text-text">{HERO.method}</p>
          <p className="mt-2 text-sm leading-relaxed text-text-dim">{OUTSIDE_WORK}</p>
          <p className="mt-2 text-sm leading-relaxed text-text-dim">
            If you are hiring, or know someone who is, write to me.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <a
              href={`mailto:${CONTACT.email}`}
              className="rounded-full bg-accent-sapphire-deep px-5 py-2.5 text-sm font-bold text-white"
            >
              Email me
            </a>
            <a
              href={HERO.ctas.resume.href}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-semibold text-text-dim underline decoration-white/25 underline-offset-4 hover:text-text"
            >
              Resume
            </a>
            <button
              type="button"
              onClick={() => setAskOpen(false)}
              className="text-sm font-semibold text-text-dim underline decoration-white/25 underline-offset-4 hover:text-text"
            >
              Keep looking around
            </button>
          </div>
        </section>
      )}

      {/* The same world as a list. Everything the pointer can reach, the keyboard can. */}
      <nav
        aria-label="Districts and projects"
        data-covers
        className={`absolute bottom-3 left-3 right-3 z-10 max-h-[26dvh] overflow-y-auto p-4 lg:bottom-8 lg:left-auto lg:right-8 lg:top-8 lg:max-h-none lg:w-[19rem] lg:p-5 ${PANEL} ${chosenProject || districtInView ? "max-lg:hidden" : ""}`}
      >
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <p className="eyebrow">Seen {seen.size} of {TOUR.length}</p>
          {seen.size === TOUR.length && !askOpen && (
            <button
              type="button"
              onClick={() => setAskOpen(true)}
              className="text-[11px] font-semibold text-accent-gold underline decoration-white/25 underline-offset-4"
            >
              Get in touch
            </button>
          )}
          <span className="flex items-center gap-3">
            {seen.size > 0 && (
              <button
                type="button"
                onClick={startOver}
                className="text-[11px] font-semibold text-text-dim underline decoration-white/25 underline-offset-4 hover:text-text"
              >
                Start over
              </button>
            )}
            {(district || chosen) && (
              <button
                type="button"
                onClick={showAll}
                className="text-[11px] font-semibold text-text-dim underline decoration-white/25 underline-offset-4 hover:text-text"
              >
                Show all
              </button>
            )}
          </span>
        </div>
        <ul className="flex flex-col gap-3">
          {groups.map(({ district: d, projects }) => (
            <li key={d.key}>
              <button
                type="button"
                onClick={() => chooseDistrict(d.key)}
                aria-current={district === d.key ? "true" : undefined}
                className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[12px] font-semibold uppercase tracking-[0.12em] hover:bg-white/[0.06] ${district === d.key ? "bg-white/[0.06] text-text" : "text-text-dim"}`}
              >
                {/* The dot fills in when every building of the district has been seen. */}
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full border"
                  style={{
                    borderColor: d.accent,
                    background: projects.every((p) => seen.has(p.id)) ? d.accent : "transparent",
                  }}
                />
                {d.title}
              </button>
              <ul className="mt-0.5">
                {projects.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => chooseProject(p.id)}
                      onPointerEnter={() => world.current?.point(p.id)}
                      onPointerLeave={() => world.current?.point(null)}
                      onFocus={() => world.current?.point(p.id)}
                      onBlur={() => world.current?.point(null)}
                      aria-current={chosen === p.id ? "true" : undefined}
                      aria-label={`${p.title}${p.featured ? ", start here" : ""}${p.note ? `, ${p.note}` : ""}${seen.has(p.id) ? ", seen" : ""}`}
                      className={`flex w-full items-baseline justify-between gap-3 rounded-lg py-1 pl-2 pr-2 text-left text-sm hover:bg-white/[0.06] ${chosen === p.id || hovered === p.id ? "bg-white/[0.06] text-text" : "text-text"}`}
                    >
                      <span>
                        <span
                          aria-hidden="true"
                          className={`mr-1.5 inline-block w-3 text-[11px] ${seen.has(p.id) ? "" : "opacity-0"}`}
                          style={{ color: d.accent }}
                        >
                          ✓
                        </span>
                        {p.title}
                      </span>
                      {p.featured && (
                        <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 self-center rounded-full bg-accent-gold" />
                      )}
                      {p.note && (
                        <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] text-text-faint">
                          Team of three
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex items-center gap-2 border-t border-white/[0.1] pt-3 text-[11px] leading-relaxed text-text-dim">
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent-gold" />
          Start with these six. The tour does.
        </p>
      </nav>
    </main>
  );
};

export default WorldPage;
