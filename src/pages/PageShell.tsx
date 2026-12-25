import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

/**
 * The frame of a text page that is neither the home page nor a case study:
 * the two ways back, the heading that takes focus on arrival, and the title in
 * the browser tab.
 */
const PageShell: React.FC<{ title: string; eyebrow: string; children: React.ReactNode }> = ({
  title,
  eyebrow,
  children,
}) => {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} — Aditya Chunduri`;
    return () => {
      document.title = previous;
    };
  }, [title]);

  return (
    <div className="min-h-[100dvh] font-sans text-text antialiased">
      <a href="#page" className="skip-link">
        Skip to content
      </a>
      <main id="page" className="mx-auto w-full max-w-3xl px-4 pb-24 pt-12 sm:px-6">
        <nav aria-label="Back" className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-[13px] font-semibold text-text-dim transition-colors hover:text-text"
          >
            <ArrowLeft size={15} strokeWidth={2} />
            The world
          </Link>
          <Link to="/plain#projects" className="text-[13px] font-semibold text-text-dim transition-colors hover:text-text">
            All work
          </Link>
        </nav>
        <header className="mt-8">
          <p className="eyebrow mb-2">{eyebrow}</p>
          <h1 data-route-heading tabIndex={-1} style={{ outline: "none" }} className="font-display text-3xl leading-tight text-text sm:text-4xl">
            {title}
          </h1>
        </header>
        {children}
      </main>
    </div>
  );
};

export default PageShell;
