import React from "react";
import DIAGRAMS from "../diagrams/diagrams.json";

interface Part {
  key: string;
  label: string;
  /** Where the name is anchored, as fractions of the picture's width and height. */
  x: number;
  y: number;
  /** On which side of the anchor the name sits, so it lies over empty ground. */
  side: string;
}

interface Diagram {
  image: string;
  width: number;
  height: number;
  parts: Part[];
  flow: string[][];
}

const ALL = DIAGRAMS as Record<string, Diagram>;

/** Whether a project has a rendered architecture picture. */
export function hasArchitectureStill(projectId: string): boolean {
  return projectId in ALL;
}

/** How a name hangs off its anchor, per side. */
const HANG: Record<string, string> = {
  right: "translate(0, -50%)",
  left: "translate(-100%, -50%)",
  above: "translate(-50%, -100%)",
  below: "translate(-50%, 0)",
};

/**
 * A project's architecture as a picture rendered in Blender (blender/diagrams.py),
 * with the names of its parts as page text laid over the picture's empty ground.
 *
 * The picture holds no text, so a name can be corrected here without a new
 * render, stays sharp at any size, and can be read by a screen reader. Both the
 * picture and the positions come from one script run, so they cannot drift.
 * Nothing moves, and no name sits on top of an object.
 *
 * On a narrow screen the names would be too small to read, so each part gets a
 * number on the picture and the names follow as a list.
 */
const ArchitectureStill: React.FC<{ projectId: string; title: string }> = ({ projectId, title }) => {
  const diagram = ALL[projectId];
  if (!diagram) return null;

  return (
    <figure className="mt-4 lg:-mx-16">
      <div
        className="relative overflow-hidden rounded-2xl border border-white/[0.08]"
        style={{ containerType: "inline-size" }}
      >
        <img
          src={`${import.meta.env.BASE_URL}${diagram.image}`}
          width={diagram.width}
          height={diagram.height}
          loading="lazy"
          alt={`The parts of ${title} and the path between them, named in the list that follows.`}
          className="block h-auto w-full"
        />
        {diagram.parts.map((part, i) => (
          <span
            key={part.key}
            aria-hidden="true"
            className="absolute whitespace-nowrap"
            style={{ left: `${part.x * 100}%`, top: `${part.y * 100}%`, transform: HANG[part.side] ?? HANG.right }}
          >
            <span className="hidden font-mono font-semibold text-text sm:inline" style={{ fontSize: "clamp(10px, 1.5cqw, 15px)" }}>
              {part.label}
            </span>
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink-2 font-mono text-[10px] font-bold text-text ring-1 ring-white/30 sm:hidden">
              {i + 1}
            </span>
          </span>
        ))}
      </div>
      <figcaption>
        <ol className="mt-3 grid list-inside list-decimal gap-x-6 gap-y-1 font-mono text-[12px] text-text-dim sm:sr-only">
          {diagram.parts.map((part) => (
            <li key={part.key}>{part.label}</li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
};

export default ArchitectureStill;
