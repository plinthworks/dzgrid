import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Owner 2026-12-01 (« corrige les 4 », audit security L): every action a workflow runs is pinned to a
 * commit, its tag only in a comment, and the npm the release installs is an exact version. A moved tag
 * can then never run new code in the job that holds the publishing identity.
 */
const DIR = fileURLToPath(new URL('../../.github/workflows/', import.meta.url));
const files = readdirSync(DIR).filter((f) => f.endsWith('.yml'));

describe('workflows', () => {
  it.each(files)('%s: each `uses:` is a 40-hex commit, each npm install an exact version', (f) => {
    const text = readFileSync(DIR + f, 'utf8');
    const uses = [...text.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]!);
    expect(uses.length).toBeGreaterThan(0);
    for (const u of uses) expect(u, u).toMatch(/^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/);
    for (const m of text.matchAll(/npm install -g npm@(\S+)/g)) expect(m[1], m[0]).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
