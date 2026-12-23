/** The SPDX name of the licence in an archive's LICENSE file: the formula and the npm packages say the same. */
export function licenceOf(text) {
  const known = { "MIT License": "MIT" };
  const title = text.trim().split("\n")[0].trim();
  if (!known[title]) throw new Error(`the release's LICENSE starts with "${title}": say its SPDX name in scripts/licence.mjs`);
  return known[title];
}
