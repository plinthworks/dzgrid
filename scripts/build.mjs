/**
 * Builds every package into its own dist/, ready for `npm publish dist`.
 *
 * Same shape as tzslot's and DzCalendar's: package.json in the repository
 * points at the TypeScript sources (what the workspace and tests need); what
 * npm receives is compiled JavaScript with declarations and a manifest written
 * here. Packages join the list as their phase arrives; the theme ships from
 * its own folder (its package.json lists its files) and has no build here.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINES, entryProblems, manifestProblems, mapProblems, peerProblems, pinPeers, PUBLISH_CONFIG, publishedSideEffects, publishProblems, REPOSITORY, repositoryProblems } from './manifest.mjs';

// fileURLToPath, not .pathname: a folder with a space would come back as %20.
const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = (name) => join(root, 'packages', name);
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });

/**
 * The TypeScript packages, in dependency order (the DOM layer compiles against
 * the core's built declarations), each with the subpaths it ships. The list
 * must match the source package.json's exports, and each entry must exist in
 * dist/ once built: a subpath is added here on purpose, never by accident.
 */
const PACKAGES = {
  core: ['.', './internal', './server', './spans', './csv', './xlsx', './xlsx-detail', './pdf', './rules', './tree', './tree-lazy', './detail', './compare', './edit', './range', './state', './row-gaps', './grouping', './infinite', './server-side', './row-drag', './dock', './pivot', './server-pivot', './auto-columns', './totals', './import'],
  dom: ['.', './internal', './popup', './spans', './groups', './slots', './search', './pagination', './export', './parts', './rules', './tree', './tree-lazy', './detail', './edit', './editors', './editors-base', './editors-list', './range', './fill', './columns', './column-menu', './columns-panel', './state', './pinned-rows', './auto-height', './row-gaps', './fresh-rows', './print', './print-menu', './context-menu', './statusbar', './find', './filters-panel', './row-numbers', './grouping', './group-zone', './row-drag', './dock', './motion-gsap', './pivot', './pivot-bar', './filters', './filters-base', './locales/en', './locales/fr', './locales/ar', './locales/en-filters', './locales/fr-filters', './locales/ar-filters', './locales/en-pagination', './locales/fr-pagination', './locales/ar-pagination', './locales/en-export', './locales/fr-export', './locales/ar-export', './locales/en-parts', './locales/fr-parts', './locales/ar-parts', './locales/en-rules', './locales/fr-rules', './locales/ar-rules', './locales/en-tree', './locales/fr-tree', './locales/ar-tree', './locales/en-detail', './locales/fr-detail', './locales/ar-detail', './locales/en-edit', './locales/fr-edit', './locales/ar-edit', './locales/en-editors', './locales/fr-editors', './locales/ar-editors', './locales/en-range', './locales/fr-range', './locales/ar-range', './locales/en-fill', './locales/fr-fill', './locales/ar-fill', './locales/en-columns', './locales/fr-columns', './locales/ar-columns', './locales/en-column-menu', './locales/fr-column-menu', './locales/ar-column-menu', './locales/en-context-menu', './locales/fr-context-menu', './locales/ar-context-menu', './locales/en-status', './locales/fr-status', './locales/ar-status', './locales/en-find', './locales/fr-find', './locales/ar-find', './locales/en-filters-panel', './locales/fr-filters-panel', './locales/ar-filters-panel', './locales/en-row-numbers', './locales/fr-row-numbers', './locales/ar-row-numbers', './locales/en-group', './locales/fr-group', './locales/ar-group', './locales/en-pinned', './locales/fr-pinned', './locales/ar-pinned', './locales/en-print', './locales/fr-print', './locales/ar-print', './locales/en-fresh', './locales/fr-fresh', './locales/ar-fresh', './locales/en-row-drag', './locales/fr-row-drag', './locales/ar-row-drag', './locales/en-dock', './locales/fr-dock', './locales/ar-dock', './locales/en-pivot', './locales/fr-pivot', './locales/ar-pivot', './locales/en-pivot-bar', './locales/fr-pivot-bar', './locales/ar-pivot-bar', './totals-row', './vertical-headers', './locales/en-totals', './locales/fr-totals', './locales/ar-totals', './responsive', './import', './locales/en-import', './locales/fr-import', './locales/ar-import', './theme', './wrapped-headers', './column-hover', './row-heights', './show-as', './editors-textarea', './group-select', './edit-batch', './editors-row', './editors-search', './locales/en-forms', './locales/fr-forms', './locales/ar-forms', './tree-select', './sparkline', './locales/en-sparkline', './locales/fr-sparkline', './locales/ar-sparkline', './advanced-filter', './locales/en-advanced-filter', './locales/fr-advanced-filter', './locales/ar-advanced-filter', './locales/en-pdf', './locales/fr-pdf', './locales/ar-pdf'],
  // `<dz-grid>` (Phase 11 L7): the class and `defineDzGrid`; `./define` defines the element (its one side effect).
  element: ['.', './define'],
  // `@dzgrid/react` (1.18.0, react.md): one entry, no JSX in its sources.
  react: ['.'],
};
/** Built after the TypeScript packages, against their dist/ declarations. */
const ANGULAR = 'angular';

/** Keywords a package adds to the shared ones. */
const KEYWORDS = { core: ['headless', 'i18n', 'timezone'], dom: ['vanilla', 'i18n', 'accessibility'], angular: ['angular', 'signals', 'standalone'], element: ['web-component', 'custom-element', 'vanilla'], react: ['react', 'react-component', 'hooks'] };

const shared = (name) => ({
  license: read(join(pkg(name), 'package.json')).license,
  keywords: ['data-grid', 'datagrid', 'table', 'spreadsheet', 'virtual-scroll', 'rtl', 'a11y', ...(KEYWORDS[name] ?? [])],
  repository: { type: 'git', url: REPOSITORY, directory: `packages/${name}` },
  homepage: 'https://github.com/plinthworks/dzgrid#readme',
  bugs: { url: 'https://github.com/plinthworks/dzgrid/issues' },
  engines: ENGINES,
  publishConfig: PUBLISH_CONFIG,
});

function extras(name) {
  for (const file of ['README.md', 'LICENSE']) {
    const own = join(pkg(name), file);
    const top = join(root, file);
    const source = existsSync(own) ? own : existsSync(top) ? top : null;
    if (source) cpSync(source, join(pkg(name), 'dist', file));
  }
  // `llms.txt` (Phase 11 L6, owner Q8 A): the guide's index for a model, made by scripts/llms.mjs, shipped in the DOM
  // package so an assistant reading node_modules finds it; its links are absolute.
  if (name === 'dom') cpSync(join(root, 'llms.txt'), join(pkg(name), 'dist', 'llms.txt'));
}

function typescript(name) {
  const dir = pkg(name);
  rmSync(join(dir, 'dist'), { recursive: true, force: true });
  run('npx', ['tsc', '-p', join(dir, 'tsconfig.build.json')]);
  const source = read(join(dir, 'package.json'));
  const manifest = {
    name: source.name,
    version: source.version,
    description: source.description,
    ...shared(name),
    type: 'module',
    // None, but where the source names them (`@dzgrid/element/define` defines `<dz-grid>`: a bundler must keep it).
    sideEffects: publishedSideEffects(source.sideEffects),
    main: './index.js',
    module: './index.js',
    types: './index.d.ts',
    exports: {
      '.': { types: './index.d.ts', default: './index.js' },
      ...(source.exports?.['./internal'] && { './internal': { types: './internal.d.ts', default: './internal.js' } }),
      // Subpaths other than the root and internal, as the sources list them: `./locales/fr` → `./locales/fr.js`.
      ...Object.fromEntries(
        Object.keys(source.exports ?? {})
          .filter((k) => k !== '.' && k !== './internal')
          .map((k) => [k, { types: `${k}.d.ts`, default: `${k}.js` }]),
      ),
      './package.json': './package.json',
    },
    ...(source.dependencies && { dependencies: source.dependencies }),
    ...(source.peerDependencies && { peerDependencies: source.peerDependencies }),
    // Optional peers (tzslot for the date filters, step 14) stay optional once published.
    ...(source.peerDependenciesMeta && { peerDependenciesMeta: source.peerDependenciesMeta }),
  };
  writeFileSync(join(dir, 'dist', 'package.json'), JSON.stringify(pinPeers(manifest, VERSIONS), null, 2) + '\n');
  extras(name);
}

/**
 * The Angular package, through ng-packagr: partial compilation and
 * strictTemplates (tsconfig.lib.json), Angular Package Format in dist/ with
 * fesm2022/. Manifest cleaned as in tzslot.
 */
function angular() {
  const dir = pkg(ANGULAR);
  rmSync(join(dir, 'dist'), { recursive: true, force: true });
  run('npx', ['ng-packagr', '-p', 'ng-package.json', '-c', 'tsconfig.lib.json'], dir);
  // ng-packagr writes its manifest from the source one. The repository's main
  // and types point at the sources; ng-packagr's own exports, module and
  // typings are the ones that ship.
  const file = join(dir, 'dist', 'package.json');
  const manifest = read(file);
  delete manifest.main;
  delete manifest.types;
  Object.assign(manifest, shared(ANGULAR));
  writeFileSync(file, JSON.stringify(pinPeers(manifest, VERSIONS), null, 2) + '\n');
  extras(ANGULAR);
}

/** Each workspace package's version: a published peer names its sibling's. */
const VERSIONS = Object.fromEntries(
  readdirSync(join(root, 'packages')).filter((d) => existsSync(join(pkg(d), 'package.json'))).map((d) => {
    const p = read(join(pkg(d), 'package.json'));
    return [p.name, p.version];
  }),
);

/** The newest modification time under a folder. */
function newest(dir) {
  let t = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    t = Math.max(t, e.isDirectory() ? newest(p) : statSync(p).mtimeMs);
  }
  return t;
}

const fail = (problems) => {
  if (problems.length === 0) return;
  for (const problem of problems) console.error(problem);
  process.exit(1);
};

// `--angular` (npm run build:angular) rebuilds the Angular package alone,
// against the core's and the DOM layer's dist/ from an earlier full build.
const angularOnly = process.argv.includes('--angular');
const built = angularOnly ? {} : PACKAGES;
if (angularOnly) {
  // Against a dist that exists whole and is newer than its sources: never against stale declarations.
  for (const [name, subpaths] of Object.entries(PACKAGES)) {
    for (const subpath of subpaths) {
      const file = join(pkg(name), 'dist', (subpath === '.' ? 'index' : subpath.slice(2)) + '.d.ts');
      if (!existsSync(file)) fail([`packages/${name}/dist is missing ${subpath}: run npm run build first`]);
    }
    if (newest(join(pkg(name), 'src')) > statSync(join(pkg(name), 'dist', 'index.d.ts')).mtimeMs) fail([`packages/${name}/src changed since its dist was built: run npm run build`]);
  }
}

for (const [name, subpaths] of Object.entries(built)) {
  fail(entryProblems(name, subpaths, read(join(pkg(name), 'package.json')).exports));
}

for (const name of Object.keys(built)) typescript(name);
angular();

for (const [name, subpaths] of Object.entries(built)) {
  const manifest = read(join(pkg(name), 'dist', 'package.json'));
  fail(manifestProblems(name, manifest));
  fail(repositoryProblems(name, manifest));
  fail(peerProblems(name, manifest, VERSIONS));
  fail(publishProblems(name, manifest));
  // Each declared entry was emitted, code and declarations.
  for (const subpath of subpaths) {
    const base = subpath === '.' ? 'index' : subpath.slice(2);
    for (const ext of ['.js', '.d.ts']) {
      if (!existsSync(join(pkg(name), 'dist', base + ext))) fail([`packages/${name}/dist/${base}${ext} is missing`]);
    }
  }
}
fail(manifestProblems(ANGULAR, read(join(pkg(ANGULAR), 'dist', 'package.json'))));
fail(repositoryProblems(ANGULAR, read(join(pkg(ANGULAR), 'dist', 'package.json'))));
// The theme ships from its own folder (pack:local): its manifest is the source one.
fail(repositoryProblems('theme', read(join(pkg('theme'), 'package.json'))));
fail(publishProblems('theme', read(join(pkg('theme'), 'package.json'))));
fail(publishProblems(ANGULAR, read(join(pkg(ANGULAR), 'dist', 'package.json'))));
fail(peerProblems(ANGULAR, read(join(pkg(ANGULAR), 'dist', 'package.json')), VERSIONS));
const fesm = join(pkg(ANGULAR), 'dist', 'fesm2022');
if (!existsSync(fesm) || !readdirSync(fesm).some((f) => f.endsWith('.mjs'))) fail([`packages/${ANGULAR}/dist/fesm2022/*.mjs is missing`]);

// No shipped source map points at a file left behind (declaration maps naming ../src/*.ts).
const tree = (dir, at = '') => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? tree(join(dir, e.name), `${at}${e.name}/`) : [`${at}${e.name}`]));
for (const name of [...Object.keys(built), ANGULAR]) {
  const dist = join(pkg(name), 'dist');
  fail(mapProblems(name, tree(dist), (f) => readFileSync(join(dist, f), 'utf8')));
}

const names = [...Object.keys(built), ANGULAR];
console.log(`\nBuilt: packages/{${names.join(',')}}/dist`);
