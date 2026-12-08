// Pocket Soccer — the hand-in program (Node 22, standard library only).
// It takes the playable game in game/ and the screenshots in screenshots/
// from beside this file, copies both into the output directory, and writes
// dossier.json there using make.fun's vendored dossier library. The grader
// runs this program twice in a fresh container with no network; both runs
// must write the same bytes. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The output directory must not sit inside the repo: copying game/ into
// it would copy the entry into itself and pollute the source tree.
const resolvedOut = resolve(outDir);
const resolvedRepo = resolve(repoRoot);
if (resolvedOut === resolvedRepo || resolvedOut.startsWith(resolvedRepo + '/')) {
  console.error(`main.ts: MAKEFUN_OUTPUT_DIR must be outside the repo, got ${outDir}`);
  process.exitCode = 1;
  process.exit(1);
}

// Fail fast, with a plain message, when the entry is missing a piece the
// dossier library would only refuse later: the playable page, or the
// screenshots it judges from. A missing piece is a build mistake, not a
// dossier refusal, so say so before any copying happens.
const missing: string[] = [];
if (!existsSync(join(repoRoot, 'game', 'index.html'))) missing.push('game/index.html (the page a browser opens)');
if (!existsSync(join(repoRoot, 'screenshots'))) missing.push('screenshots/ (3 or 4 renders of the game)');
if (missing.length > 0) {
  console.error(`main.ts: cannot hand in this entry, missing: ${missing.join('; ')}`);
  process.exitCode = 1;
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier bytes; the
// rest make this program refuse an entry the scorer would refuse (more than
// 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB
// of game files in all, or a path under game/ over 1000 bytes: game/ counts
// beside /output's own 1000-entry cap, its screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first refusal it meets; print every refusal
  // this entry has, each with the path and the cap it is over, and exit 1.
  // The grader keeps a run's output from you, so a local run (above) is
  // where you read this before you submit.
  console.error(refusalText(outDir, 'game', caps, err));
  process.exitCode = 1;
}

// ---- refusal report: what main.ts prints when buildDossier refuses ----

const fmtNum = (v: number): string => v.toLocaleString('en-US');

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readDir(path: string, shown: string, found: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    found.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

function capFor(caps: DossierCaps, root: 'game' | 'app', key: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined {
  return (caps as unknown as Record<string, number | undefined>)[`${root}_${key}`];
}

/**
 * Every refusal buildDossier would make of the entry in `dir`, one line
 * each: a cap (`dossier cap:`) with the path over it and what was measured,
 * or another rule a file breaks (`dossier:`). `root` is the directory the
 * kit hands in, game or app. It reads only directory listings and each
 * screenshot's first 8 bytes.
 */
function collectRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];

  // The tree, walked as buildDossier walks it: every file, directory and
  // link is an entry, and the files' sizes are summed.
  const treeDir = join(dir, root);
  const maxEntries = capFor(caps, root, 'max_files') ?? Infinity;
  const maxTreeBytes = capFor(caps, root, 'max_bytes') ?? Infinity;
  const maxPathBytes = capFor(caps, root, 'path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDir(treeDir)) {
    found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  } else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const shown = rel === '' ? `${root}/` : `${root}/${rel}/`;
      for (const e of readDir(rel === '' ? treeDir : join(treeDir, rel), shown, found)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) {
          longPaths.push(`dossier cap: ${root}/${path} is a path of ${fmtNum(pathBytes)} bytes (max ${fmtNum(maxPathBytes)})`);
        }
        entries++;
        const st = lstatSync(join(treeDir, path));
        if (st.isDirectory()) {
          directories.push(path);
          stack.push(path);
        } else if (st.isFile()) {
          files.push({ path, bytes: st.size });
        } else {
          found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        }
        if (rel !== '') under.set(path.split('/')[0]!, (under.get(path.split('/')[0]!) ?? 0) + 1);
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) {
      found.push(`dossier cap: ... and ${fmtNum(longPaths.length - 5)} more paths under ${root}/ over ${fmtNum(maxPathBytes)} bytes`);
    }
    if (entries > maxEntries) {
      const most = [...under].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `${root}/${top}/ (${fmtNum(count)})`);
      found.push(`dossier cap: ${root}/ has ${fmtNum(entries)} files and directories (max ${fmtNum(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxTreeBytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `${root}/${f.path} (${fmtNum(f.bytes)} bytes)`);
      found.push(`dossier cap: ${root}/'s files come to ${fmtNum(total)} bytes (max ${fmtNum(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (directories.includes('index.html')) {
      found.push(`dossier: ${root}/index.html is a directory, not the page`);
    } else if (index === undefined) {
      found.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: ${root}/index.html is ${fmtNum(index.bytes)} bytes (max ${fmtNum(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  // screenshots/: its plain files whose names do not start with '.', in name
  // order, as buildDossier reads them. The first by name is the cover.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readDir(shotsDir, 'screenshots/', found)
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) {
      found.push(`dossier cap: screenshots/ has ${fmtNum(shots.length)} files (max ${fmtNum(maxShots)}): ${shots.join(', ')}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is ${fmtNum(bytes)} bytes (max ${fmtNum(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal collectRefusals finds, then buildDossier's own words. */
function refusalText(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = collectRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still
    // name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
