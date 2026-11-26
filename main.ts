// Ridge Runner Rescue — entrypoint for the make.fun grader (Node 22).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's vendored library. Runs twice must write the same bytes: nothing
// here reads the clock, the network, or anything outside the repository.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The competition's own caps, from its rules: dossier text 160 KiB,
// at most 4 screenshots of 256 KiB each, game/ at most 993 entries
// and 48 MiB, paths at most 1,000 bytes.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000
};

// Never delete the output directory first: the grader hands us a
// writable /output mount and removing it fails (EBUSY/EACCES).
// Just make sure it exists, then fill it.
mkdirSync(OUT, { recursive: true });

for (const name of ["game", "screenshots"]) {
  const src = join(ROOT, name);
  if (existsSync(src)) cpSync(src, join(OUT, name), { recursive: true });
}

const dossier = buildDossier(OUT, CAPS);
writeFileSync(join(OUT, "dossier.json"), dossier);
