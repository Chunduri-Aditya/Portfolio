import React from "react";
import { Link } from "react-router-dom";
import { AnimatedSection } from "./AnimatedSection";
import { ABOUT } from "../data/content";

/**
 * Short by design. This replaced a "How I Think" section that restated in the
 * abstract what the case studies below it already demonstrate.
 */
const AboutSection: React.FC = () => (
  <AnimatedSection id="about" labelledBy="about-heading">
    <header className="mb-6">
      <p className="eyebrow mb-2">{ABOUT.header.eyebrow}</p>
      <h2 id="about-heading" className="font-display text-3xl text-text sm:text-4xl">
        {ABOUT.header.title}
      </h2>
    </header>

    <div className="max-w-2xl space-y-4">
      {ABOUT.paragraphs.map((p) => (
        <p key={p} className="text-[15px] leading-relaxed text-text-dim">
          {p}
        </p>
      ))}
      <p className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-[14px] font-semibold">
        <Link to="/how-i-work" className="text-text underline decoration-white/25 underline-offset-4">
          How I work
        </Link>
        <Link to="/evals-lied" className="text-text underline decoration-white/25 underline-offset-4">
          Where my evals lied
        </Link>
      </p>
    </div>
  </AnimatedSection>
);

export default AboutSection;
