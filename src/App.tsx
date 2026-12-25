import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import Portfolio from "./components/Portfolio";
import CaseStudy from "./pages/CaseStudy";
import EvalsLied from "./pages/EvalsLied";
import HowIWork from "./pages/HowIWork";
import WorldPage from "./world/WorldPage";
import { hasWebGL2 } from "./world/support";
import { useRouteTransition } from "./lib/useRouteTransition";

/**
 * Vite injects the Pages base path ("/Portfolio/") here. React Router wants it
 * without the trailing slash, and an empty string when the site is served from
 * a domain root.
 */
const basename = import.meta.env.BASE_URL.replace(/\/$/, "");

/**
 * The home page is the world. A browser that cannot draw it gets the plain
 * site instead, at its own address, so the URL says which one is on screen.
 */
const Home: React.FC = () => (hasWebGL2() ? <WorldPage /> : <Navigate to="/plain" replace />);

/**
 * Lives inside a router because the hook reads router context. Exported so
 * tests can mount the real routes in a MemoryRouter.
 *
 * `/plain` is the site as it was before the world: every section as text on
 * one scrolling page. It stays whole, as the version for reading, for search
 * engines, and for any browser without WebGL2.
 */
export const AppRoutes: React.FC = () => {
  useRouteTransition();

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/plain" element={<Portfolio />} />
      <Route path="/how-i-work" element={<HowIWork />} />
      <Route path="/evals-lied" element={<EvalsLied />} />
      <Route path="/work/:projectId" element={<CaseStudy />} />
      {/*
        Anything else, including an unknown project id that CaseStudy itself
        redirects, lands back on the home page rather than a blank screen.
      */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

const App: React.FC = () => (
  <BrowserRouter basename={basename}>
    <AppRoutes />
  </BrowserRouter>
);

export default App;
