import React from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";

import { EVALS_LIED } from "../data/method";
import PageShell from "./PageShell";

const LINE = "mt-2 max-w-2xl text-[15px] leading-relaxed";

/**
 * Five scores of his own that were wrong, told in words. The write up itself
 * is a file in the Agent Shield repository; this page exists so a reader does
 * not have to leave the site to learn how he treats a bad result.
 */
const EvalsLied: React.FC = () => (
  <PageShell title={EVALS_LIED.title} eyebrow="Five scores that were wrong">
    <p className="mt-8 text-[17px] leading-relaxed text-text-dim">{EVALS_LIED.intro}</p>

    <ol className="mt-12 space-y-10">
      {EVALS_LIED.cases.map((c, i) => (
        <li key={c.title} className="border-t border-white/[0.08] pt-8">
          <p className="eyebrow mb-2">Case {i + 1}</p>
          <h2 className="font-display text-xl leading-snug text-text">{c.title}</h2>
          <p className={`${LINE} text-text`}>{c.wrong}</p>
          <p className={`${LINE} text-text-dim`}>{c.why}</p>
          <p className={`${LINE} text-text-dim`}>{c.fix}</p>
          <p className="mt-4 max-w-2xl border-l-2 border-accent-teal/60 pl-4 text-[15px] font-semibold leading-relaxed text-text">
            {c.rule}
          </p>
          <p className="mt-3 font-mono text-[12px] text-text-faint">{c.where}</p>
        </li>
      ))}
    </ol>

    <section aria-label="The pattern" className="mt-10 border-t border-white/[0.08] pt-8">
      <h2 className="eyebrow mb-3">The pattern</h2>
      <p className="max-w-2xl text-[15px] leading-relaxed text-text">{EVALS_LIED.pattern}</p>
      <p className="mt-4 max-w-2xl text-[14px] leading-relaxed text-text-dim">{EVALS_LIED.note}</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <a
          href={EVALS_LIED.source.href}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent-teal hover:opacity-80"
        >
          {EVALS_LIED.source.label}
          <ExternalLink size={13} strokeWidth={2} />
        </a>
        <Link to="/how-i-work" className="text-[13px] font-semibold text-text-dim underline decoration-white/25 underline-offset-4 hover:text-text">
          How I work
        </Link>
      </div>
    </section>
  </PageShell>
);

export default EvalsLied;
