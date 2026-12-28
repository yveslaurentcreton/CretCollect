// What the site's configuration, its scripts and its pages need to know about
// where the site and the repository live, and which release the site documents.

import manifest from "../.release-please-manifest.json" with { type: "json" };
import config from "../release-please-config.json" with { type: "json" };

/**
 * The released version, from the repository's one version source, which Release Please maintains. Before the first
 * release that source says 0.0.0, and the documentation is about the version that comes first.
 */
export const version = manifest["."] === "0.0.0" ? config["initial-version"] : manifest["."];
if (typeof version !== "string") {
  throw new Error('.release-please-manifest.json names no version for ".".');
}

/** The site is served at `origin` + `base`, and every address ends with a slash. */
export const origin = "https://yveslaurentcreton.github.io";
export const base = "/CretCollect";

export const repository = "https://github.com/yveslaurentcreton/CretCollect";
