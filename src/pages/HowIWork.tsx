import React from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";

import { HERO } from "../data/content";
import { BUILD_METHOD, HOW_I_WORK } from "../data/method";
import PageShell from "./PageShell";

/**
 * How he works, shown with pieces of one project a reader can open. Added
 * after a hiring engineer read the whole site and could say how he treats a
 * result, but not how he plans, checks, or stops.
 */
const HowIWork: React.FC = () => (
  <PageShell title={HOW_I_WORK.title} eyebrow="Method">
    <p className="mt-8 font-display text-2xl leading-snug text-text">{HERO.method}</p>
    <p className="mt-4 text-[17px] leading-relaxed text-text-dim">{HOW_I_WORK.intro}</p>

    <ol className="mt-12 space-y-10">
      {HOW_I_WORK.steps.map((step, i) => (
        <li key={step.title} className="border-t border-white/[0.08] pt-8">
          <p className="eyebrow mb-2">Habit {i + 1}</p>
          <h2 className="font-display text-xl leading-snug text-text">{step.title}</h2>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-text">{step.record}</p>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-text-dim">
            <span className="font-semibold text-text-dim">Limit: </span>
            {step.limit}
          </p>
          <a
            href={step.source.href}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent-teal hover:opacity-80"
          >
            {step.source.label}
            <ExternalLink size={13} strokeWidth={2} />
          </a>
        </li>
      ))}
    </ol>

    {BUILD_METHOD.cleared && (
      <section aria-label="Who built what" className="mt-10 border-t border-white/[0.08] pt-8">
        <h2 className="eyebrow mb-3">Who built what</h2>
        <p className="max-w-2xl text-[15px] leading-relaxed text-text">{BUILD_METHOD.sentence}</p>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-text-dim">{BUILD_METHOD.example}</p>
      </section>
    )}

    <p className="mt-12 border-t border-white/[0.08] pt-8 text-[15px] leading-relaxed text-text-dim">
      The fourth habit has more cases than one.{" "}
      <Link to="/evals-lied" className="font-semibold text-text underline decoration-white/25 underline-offset-4">
        Where my evals lied
      </Link>{" "}
      tells five of them.
    </p>
  </PageShell>
);

export default HowIWork;
