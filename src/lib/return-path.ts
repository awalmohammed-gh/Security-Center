import type { Route } from "next";

export const START_PAGE = "/dashboard";
const BASE = "http://console.invalid";

/**
 * Where to go after signing in, read from `?next=`. Only pages of this console
 * are accepted, because a link could otherwise send people to another site
 * right after they signed in.
 */
export function returnPath(query: string): Route {
  const next = new URLSearchParams(query).get("next") ?? "";
  const url = URL.canParse(next, BASE) ? new URL(next, BASE) : undefined;
  const allowed =
    next.startsWith("/") &&
    url?.origin === BASE &&
    // "/.//other.site" becomes "//other.site", which browsers read as another site.
    !url.pathname.startsWith("//") &&
    !["/login", "/mfa"].includes(url.pathname);
  return (allowed ? url.pathname + url.search : START_PAGE) as Route;
}
