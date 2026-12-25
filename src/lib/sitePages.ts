/**
 * The app's pages that are not the home page and not a case study, by path.
 *
 * One list, read by the router's tests, by the build (which emits a file for
 * each, since Pages serves static files only) and by the check of the built
 * site, so a page cannot exist in the app and be missing from the sitemap.
 * Free of React and of anything but data, because vite.config.ts imports it.
 */
export const SITE_PAGES = ["plain", "how-i-work", "evals-lied"] as const;
