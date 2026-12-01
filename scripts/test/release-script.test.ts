// @vitest-environment node
// 1.0.0 (2026-10-28): what the release workflow checks before it publishes, and the order it publishes in
// (scripts/release.mjs, .github/workflows/release.yml).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// @ts-expect-error a plain .mjs script
import { ORDER, laptopProblems, releaseProblems, toPublish } from '../release.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

describe('release.mjs', () => {
  const at = (v: string, peer = v) => ({
    '@dzgrid/core': { name: '@dzgrid/core', version: v },
    '@dzgrid/dom': { name: '@dzgrid/dom', version: v, peerDependencies: { '@dzgrid/core': peer } },
    '@dzgrid/theme': { name: '@dzgrid/theme', version: v },
    '@dzgrid/angular': { name: '@dzgrid/angular', version: v, peerDependencies: { '@dzgrid/core': peer, '@dzgrid/dom': peer } },
    '@dzgrid/element': { name: '@dzgrid/element', version: v, peerDependencies: { '@dzgrid/core': peer, '@dzgrid/dom': peer } },
  });

  it('publishes dependencies before dependents: core, dom, theme, angular, element (Phase 11 L7), react (1.18.0)', () => {
    expect(ORDER).toEqual(['core', 'dom', 'theme', 'angular', 'element', 'react']);
  });

  it('accepts five manifests at the tag\'s version, peers on exactly that version (owner 2026-12-01)', () => {
    expect(releaseProblems(at('1.0.0'), 'v1.0.0')).toEqual([]);
    expect(releaseProblems(at('1.0.0'), undefined)).toEqual([]);
  });

  it('refuses a tag that is not the version, versions that differ, a peer off the version, a prerelease', () => {
    expect(releaseProblems(at('1.0.0'), 'v1.0.1')).toEqual(['tag v1.0.1 is not v1.0.0, the packages\' version']);
    const mixed = { ...at('1.0.0'), '@dzgrid/theme': { name: '@dzgrid/theme', version: '0.3.0' } };
    expect(releaseProblems(mixed, 'v1.0.0')).toEqual(['@dzgrid/theme is 0.3.0, not 1.0.0']);
    expect(releaseProblems(at('1.0.0', '^0.3.0'), 'v1.0.0')).toHaveLength(5);
    // A caret range on the right version is refused too: siblings are exact (owner 2026-12-01).
    expect(releaseProblems(at('1.0.0', '^1.0.0'), 'v1.0.0')[0]).toBe('@dzgrid/dom asks @dzgrid/core ^1.0.0, not 1.0.0');
    expect(releaseProblems(at('1.0.1-local.20261028000000', '1.0.1-local.20261028000000'), undefined)[0]).toMatch(/prerelease/);
  });

  it('skips what the registry already has, publishes the rest in order', () => {
    expect(toPublish('1.0.0', { core: ['1.0.0'], dom: [], theme: ['0.9.0'], angular: [] })).toEqual(['dom', 'theme', 'angular', 'element', 'react']);
    expect(toPublish('1.0.0', { core: ['1.0.0'], dom: ['1.0.0'], theme: ['1.0.0'], angular: ['1.0.0'], element: ['1.0.0'], react: ['1.0.0'] })).toEqual([]);
  });

  it('the workflow publishes on a v* tag over OIDC, runs the gates first, stores no token', () => {
    const wf = readFileSync(`${ROOT}.github/workflows/release.yml`, 'utf8');
    expect(wf).toMatch(/tags: \['v\*'\]/);
    expect(wf).toContain('id-token: write');
    expect(wf).not.toMatch(/NODE_AUTH_TOKEN|NPM_TOKEN|secrets\./);
    // check:api after the build (it reads dist), test:tz beside test:ci: gate:step's gates (audit 2026-11-29 M5).
    const order = ['npm run typecheck', 'npm run build', 'npm run check:api', 'npm run example:build', 'npm run example:bytes', 'npm run test:ci', 'npm run test:tz', 'npm run check:size', 'npm run release:check', 'npm run publish:release'];
    const where = order.map((s) => wf.indexOf(s));
    expect(where.every((i) => i >= 0), String(where)).toBe(true);
    expect([...where].sort((a, b) => a - b)).toEqual(where);
  });
});

// Audit 2026-11-29 M6: `publish:latest` from a laptop published whatever tree was checked out. Before publishing:
// refused when a tracked file that ships differs from HEAD, when a package's source version is not the built one, or
// off main without --branch-ok; a HEAD not tagged v<version> is a warning (the owner sometimes tags after).
describe('laptopProblems (publish from a laptop)', () => {
  const ok = { changed: [], branch: 'main', branchOk: false, tags: ['v1.17.0'], head: 'abc1234 release: 1.17.0', version: '1.17.0', sources: { '@dzgrid/core': '1.17.0', '@dzgrid/dom': '1.17.0' }, root: undefined };

  it('a clean main tagged v<version>: nothing to say', () => {
    expect(laptopProblems(ok)).toEqual({ problems: [], warnings: [] });
  });

  it('a changed file that ships refuses, each named; the caller only passes packages/, api/, package.json, the lockfile', () => {
    const r = laptopProblems({ ...ok, changed: ['packages/dom/src/grid.ts', 'package-lock.json'] });
    expect(r.problems).toEqual(['packages/dom/src/grid.ts differs from HEAD (commit or set it aside first)', 'package-lock.json differs from HEAD (commit or set it aside first)']);
  });

  it('off main: refused, unless --branch-ok', () => {
    expect(laptopProblems({ ...ok, branch: 'fix-117' }).problems).toEqual(['on branch fix-117, not main: pass --branch-ok to publish from it']);
    expect(laptopProblems({ ...ok, branch: 'HEAD' }).problems).toEqual(['on no branch (a detached HEAD), not main: pass --branch-ok to publish from it']);
    expect(laptopProblems({ ...ok, branch: 'fix-117', branchOk: true }).problems).toEqual([]);
  });

  it('HEAD not tagged v<version>: a warning naming the branch and the commit, never a refusal', () => {
    expect(laptopProblems({ ...ok, tags: [] })).toEqual({ problems: [], warnings: ['HEAD (abc1234 release: 1.17.0, on main) is not tagged v1.17.0: tag it once published'] });
    expect(laptopProblems({ ...ok, tags: ['v1.16.0'] }).warnings).toHaveLength(1);
  });

  it('a source manifest at another version than the build (a stale dist), or a root version that differs: refused', () => {
    expect(laptopProblems({ ...ok, sources: { '@dzgrid/core': '1.17.0', '@dzgrid/dom': '1.18.0' } }).problems).toEqual(['@dzgrid/dom is 1.18.0 in its source, 1.17.0 built: run npm run build']);
    expect(laptopProblems({ ...ok, root: '1.16.0' }).problems).toEqual(['the root package.json is 1.16.0, not 1.17.0']);
    expect(laptopProblems({ ...ok, root: '1.17.0' }).problems).toEqual([]);
  });
});
