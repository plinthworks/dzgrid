import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
import angular from '@analogjs/vite-plugin-angular';

/**
 * The core runs in `node`, not jsdom: a DOM global reached by accident would
 * pass under jsdom and break the day the core runs in a worker or on a server.
 * jsdom arrives with @dzgrid/dom, as a separate project.
 */
const alias = {
  '@dzgrid/core/server': fileURLToPath(new URL('./packages/core/src/server.ts', import.meta.url)),
  '@dzgrid/core/spans': fileURLToPath(new URL('./packages/core/src/spans.ts', import.meta.url)),
  '@dzgrid/core/csv': fileURLToPath(new URL('./packages/core/src/csv.ts', import.meta.url)),
  '@dzgrid/core/xlsx-detail': fileURLToPath(new URL('./packages/core/src/xlsx-detail.ts', import.meta.url)),
  '@dzgrid/core/pdf': fileURLToPath(new URL('./packages/core/src/pdf.ts', import.meta.url)),
  '@dzgrid/core/xlsx': fileURLToPath(new URL('./packages/core/src/xlsx.ts', import.meta.url)),
  '@dzgrid/core/rules': fileURLToPath(new URL('./packages/core/src/rules.ts', import.meta.url)),
  '@dzgrid/core/tree': fileURLToPath(new URL('./packages/core/src/tree.ts', import.meta.url)),
  '@dzgrid/core/tree-lazy': fileURLToPath(new URL('./packages/core/src/tree-lazy.ts', import.meta.url)),
  '@dzgrid/core/detail': fileURLToPath(new URL('./packages/core/src/detail.ts', import.meta.url)),
  '@dzgrid/core/grouping': fileURLToPath(new URL('./packages/core/src/grouping.ts', import.meta.url)),
  '@dzgrid/core/infinite': fileURLToPath(new URL('./packages/core/src/infinite.ts', import.meta.url)),
  '@dzgrid/core/row-drag': fileURLToPath(new URL('./packages/core/src/row-drag.ts', import.meta.url)),
  '@dzgrid/core/dock': fileURLToPath(new URL('./packages/core/src/dock.ts', import.meta.url)),
  '@dzgrid/core/pivot': fileURLToPath(new URL('./packages/core/src/pivot.ts', import.meta.url)),
  '@dzgrid/core/server-pivot': fileURLToPath(new URL('./packages/core/src/server-pivot.ts', import.meta.url)),
  '@dzgrid/core/server-side': fileURLToPath(new URL('./packages/core/src/server-side.ts', import.meta.url)),
  '@dzgrid/core/edit': fileURLToPath(new URL('./packages/core/src/edit.ts', import.meta.url)),
  '@dzgrid/core/range': fileURLToPath(new URL('./packages/core/src/range.ts', import.meta.url)),
  '@dzgrid/core/state': fileURLToPath(new URL('./packages/core/src/state.ts', import.meta.url)),
  '@dzgrid/core/auto-columns': fileURLToPath(new URL('./packages/core/src/auto-columns.ts', import.meta.url)),
  '@dzgrid/core/totals': fileURLToPath(new URL('./packages/core/src/totals.ts', import.meta.url)),
  '@dzgrid/core/import': fileURLToPath(new URL('./packages/core/src/import.ts', import.meta.url)),
  '@dzgrid/core/row-gaps': fileURLToPath(new URL('./packages/core/src/row-gaps.ts', import.meta.url)),
  '@dzgrid/core/compare': fileURLToPath(new URL('./packages/core/src/compare.ts', import.meta.url)),
  '@dzgrid/core/internal': fileURLToPath(new URL('./packages/core/src/internal.ts', import.meta.url)),
  '@dzgrid/core': fileURLToPath(new URL('./packages/core/src/index.ts', import.meta.url)),
};
const domAlias = {
  ...alias,
  '@dzgrid/dom/spans': fileURLToPath(new URL('./packages/dom/src/spans.ts', import.meta.url)),
  '@dzgrid/dom/groups': fileURLToPath(new URL('./packages/dom/src/groups.ts', import.meta.url)),
  '@dzgrid/dom/slots': fileURLToPath(new URL('./packages/dom/src/slots.ts', import.meta.url)),
  '@dzgrid/dom/search': fileURLToPath(new URL('./packages/dom/src/search.ts', import.meta.url)),
  '@dzgrid/dom/filters': fileURLToPath(new URL('./packages/dom/src/filters.ts', import.meta.url)),
  '@dzgrid/dom/export': fileURLToPath(new URL('./packages/dom/src/export.ts', import.meta.url)),
  '@dzgrid/dom/parts': fileURLToPath(new URL('./packages/dom/src/parts.ts', import.meta.url)),
  '@dzgrid/dom/rules': fileURLToPath(new URL('./packages/dom/src/rules.ts', import.meta.url)),
  '@dzgrid/dom/tree': fileURLToPath(new URL('./packages/dom/src/tree.ts', import.meta.url)),
  '@dzgrid/dom/detail': fileURLToPath(new URL('./packages/dom/src/detail.ts', import.meta.url)),
  '@dzgrid/dom/edit': fileURLToPath(new URL('./packages/dom/src/edit.ts', import.meta.url)),
  '@dzgrid/dom/filters-base': fileURLToPath(new URL('./packages/dom/src/filters-base.ts', import.meta.url)),
  '@dzgrid/dom/editors-base': fileURLToPath(new URL('./packages/dom/src/editors-base.ts', import.meta.url)),
  '@dzgrid/dom/editors-list': fileURLToPath(new URL('./packages/dom/src/editors-list.ts', import.meta.url)),
  '@dzgrid/dom/range': fileURLToPath(new URL('./packages/dom/src/range.ts', import.meta.url)),
  '@dzgrid/dom/fill': fileURLToPath(new URL('./packages/dom/src/fill.ts', import.meta.url)),
  '@dzgrid/dom/columns': fileURLToPath(new URL('./packages/dom/src/columns.ts', import.meta.url)),
  '@dzgrid/dom/column-menu': fileURLToPath(new URL('./packages/dom/src/column-menu.ts', import.meta.url)),
  '@dzgrid/dom/context-menu': fileURLToPath(new URL('./packages/dom/src/context-menu.ts', import.meta.url)),
  '@dzgrid/dom/statusbar': fileURLToPath(new URL('./packages/dom/src/statusbar.ts', import.meta.url)),
  '@dzgrid/dom/find': fileURLToPath(new URL('./packages/dom/src/find.ts', import.meta.url)),
  '@dzgrid/dom/row-drag': fileURLToPath(new URL('./packages/dom/src/row-drag.ts', import.meta.url)),
  '@dzgrid/dom/dock': fileURLToPath(new URL('./packages/dom/src/dock.ts', import.meta.url)),
  '@dzgrid/dom/pivot-bar': fileURLToPath(new URL('./packages/dom/src/pivot-bar.ts', import.meta.url)),
  '@dzgrid/dom/pivot': fileURLToPath(new URL('./packages/dom/src/pivot.ts', import.meta.url)),
  '@dzgrid/dom/advanced-filter': fileURLToPath(new URL('./packages/dom/src/advanced-filter.ts', import.meta.url)),
  '@dzgrid/dom/locales/en-advanced-filter': fileURLToPath(new URL('./packages/dom/src/locales/en-advanced-filter.ts', import.meta.url)),
  '@dzgrid/dom/locales/fr-advanced-filter': fileURLToPath(new URL('./packages/dom/src/locales/fr-advanced-filter.ts', import.meta.url)),
  '@dzgrid/dom/locales/ar-advanced-filter': fileURLToPath(new URL('./packages/dom/src/locales/ar-advanced-filter.ts', import.meta.url)),
  '@dzgrid/dom/locales/en-pdf': fileURLToPath(new URL('./packages/dom/src/locales/en-pdf.ts', import.meta.url)),
  '@dzgrid/dom/locales/fr-pdf': fileURLToPath(new URL('./packages/dom/src/locales/fr-pdf.ts', import.meta.url)),
  '@dzgrid/dom/locales/ar-pdf': fileURLToPath(new URL('./packages/dom/src/locales/ar-pdf.ts', import.meta.url)),
  '@dzgrid/dom/filters-panel': fileURLToPath(new URL('./packages/dom/src/filters-panel.ts', import.meta.url)),
  '@dzgrid/dom/row-numbers': fileURLToPath(new URL('./packages/dom/src/row-numbers.ts', import.meta.url)),
  '@dzgrid/dom/grouping': fileURLToPath(new URL('./packages/dom/src/grouping.ts', import.meta.url)),
  '@dzgrid/dom/group-zone': fileURLToPath(new URL('./packages/dom/src/group-zone.ts', import.meta.url)),
  '@dzgrid/dom/columns-panel': fileURLToPath(new URL('./packages/dom/src/columns-panel.ts', import.meta.url)),
  '@dzgrid/dom/state': fileURLToPath(new URL('./packages/dom/src/state.ts', import.meta.url)),
  '@dzgrid/dom/totals-row': fileURLToPath(new URL('./packages/dom/src/totals-row.ts', import.meta.url)),
  '@dzgrid/dom/vertical-headers': fileURLToPath(new URL('./packages/dom/src/vertical-headers.ts', import.meta.url)),
  '@dzgrid/dom/wrapped-headers': fileURLToPath(new URL('./packages/dom/src/wrapped-headers.ts', import.meta.url)),
  '@dzgrid/dom/column-hover': fileURLToPath(new URL('./packages/dom/src/column-hover.ts', import.meta.url)),
  '@dzgrid/dom/locales/en-totals': fileURLToPath(new URL('./packages/dom/src/locales/en-totals.ts', import.meta.url)),
  '@dzgrid/dom/locales/fr-totals': fileURLToPath(new URL('./packages/dom/src/locales/fr-totals.ts', import.meta.url)),
  '@dzgrid/dom/locales/ar-totals': fileURLToPath(new URL('./packages/dom/src/locales/ar-totals.ts', import.meta.url)),
  '@dzgrid/dom/responsive': fileURLToPath(new URL('./packages/dom/src/responsive.ts', import.meta.url)),
  '@dzgrid/dom/import': fileURLToPath(new URL('./packages/dom/src/import.ts', import.meta.url)),
  '@dzgrid/dom/theme': fileURLToPath(new URL('./packages/dom/src/theme.ts', import.meta.url)),
  '@dzgrid/dom/locales/en-import': fileURLToPath(new URL('./packages/dom/src/locales/en-import.ts', import.meta.url)),
  '@dzgrid/dom/locales/fr-import': fileURLToPath(new URL('./packages/dom/src/locales/fr-import.ts', import.meta.url)),
  '@dzgrid/dom/locales/ar-import': fileURLToPath(new URL('./packages/dom/src/locales/ar-import.ts', import.meta.url)),
  '@dzgrid/dom/row-gaps': fileURLToPath(new URL('./packages/dom/src/row-gaps.ts', import.meta.url)),
  '@dzgrid/dom/fresh-rows': fileURLToPath(new URL('./packages/dom/src/fresh-rows.ts', import.meta.url)),
  '@dzgrid/dom/pinned-rows': fileURLToPath(new URL('./packages/dom/src/pinned-rows.ts', import.meta.url)),
  '@dzgrid/dom/auto-height': fileURLToPath(new URL('./packages/dom/src/auto-height.ts', import.meta.url)),
  '@dzgrid/dom/row-heights': fileURLToPath(new URL('./packages/dom/src/row-heights.ts', import.meta.url)),
  '@dzgrid/dom/tree-select': fileURLToPath(new URL('./packages/dom/src/tree-select.ts', import.meta.url)),
  '@dzgrid/dom/sparkline': fileURLToPath(new URL('./packages/dom/src/sparkline.ts', import.meta.url)),
  '@dzgrid/dom/locales/en-sparkline': fileURLToPath(new URL('./packages/dom/src/locales/en-sparkline.ts', import.meta.url)),
  '@dzgrid/dom/locales/fr-sparkline': fileURLToPath(new URL('./packages/dom/src/locales/fr-sparkline.ts', import.meta.url)),
  '@dzgrid/dom/locales/ar-sparkline': fileURLToPath(new URL('./packages/dom/src/locales/ar-sparkline.ts', import.meta.url)),
  '@dzgrid/dom/show-as': fileURLToPath(new URL('./packages/dom/src/show-as.ts', import.meta.url)),
  '@dzgrid/dom/editors-textarea': fileURLToPath(new URL('./packages/dom/src/editors-textarea.ts', import.meta.url)),
  '@dzgrid/dom/edit-batch': fileURLToPath(new URL('./packages/dom/src/edit-batch.ts', import.meta.url)),
  '@dzgrid/dom/editors-row': fileURLToPath(new URL('./packages/dom/src/editors-row.ts', import.meta.url)),
  '@dzgrid/dom/editors-search': fileURLToPath(new URL('./packages/dom/src/editors-search.ts', import.meta.url)),
  '@dzgrid/dom/locales/en-forms': fileURLToPath(new URL('./packages/dom/src/locales/en-forms.ts', import.meta.url)),
  '@dzgrid/dom/locales/fr-forms': fileURLToPath(new URL('./packages/dom/src/locales/fr-forms.ts', import.meta.url)),
  '@dzgrid/dom/locales/ar-forms': fileURLToPath(new URL('./packages/dom/src/locales/ar-forms.ts', import.meta.url)),
  '@dzgrid/dom/group-select': fileURLToPath(new URL('./packages/dom/src/group-select.ts', import.meta.url)),
  '@dzgrid/dom/print': fileURLToPath(new URL('./packages/dom/src/print.ts', import.meta.url)),
  '@dzgrid/dom/editors': fileURLToPath(new URL('./packages/dom/src/editors.ts', import.meta.url)),
  '@dzgrid/dom/tree-lazy': fileURLToPath(new URL('./packages/dom/src/tree-lazy.ts', import.meta.url)),
  '@dzgrid/dom/motion-gsap': fileURLToPath(new URL('./packages/dom/src/motion-gsap.ts', import.meta.url)),
  '@dzgrid/dom/pagination': fileURLToPath(new URL('./packages/dom/src/pagination.ts', import.meta.url)),
  '@dzgrid/dom/internal': fileURLToPath(new URL('./packages/dom/src/internal.ts', import.meta.url)),
  '@dzgrid/dom/locales': fileURLToPath(new URL('./packages/dom/src/locales', import.meta.url)),
  '@dzgrid/dom': fileURLToPath(new URL('./packages/dom/src/index.ts', import.meta.url)),
};
const angularTsconfig = fileURLToPath(new URL('./packages/angular/tsconfig.spec.json', import.meta.url));
const angularAlias = {
  ...domAlias,
  '@dzgrid/angular': fileURLToPath(new URL('./packages/angular/src/index.ts', import.meta.url)),
};

export default defineConfig({
  test: {
    globals: true,
    projects: [
      { resolve: { alias }, test: { name: 'core', globals: true, environment: 'node', include: ['packages/core/test/**/*.test.ts'] } },
      { resolve: { alias }, test: { name: 'conformance', globals: true, environment: 'node', include: ['conformance/runner/**/*.test.ts'] } },
      { resolve: { alias: domAlias }, test: { name: 'dom', globals: true, environment: 'jsdom', include: ['packages/dom/test/**/*.test.ts'] } },
      // Components are compiled for the tests, not stubbed (tzslot): a template whose
      // binding silently fails still passes tsc, so only rendering it catches that.
      // `jit: false`: under vitest the plugin defaults to JIT, which setup.ts's
      // @angular/compiler would serve silently; template.test.ts checks for AOT.
      {
        plugins: [angular({ jit: false, tsconfig: angularTsconfig })],
        resolve: { alias: angularAlias },
        test: {
          name: 'angular', globals: true, environment: 'jsdom',
          setupFiles: ['packages/angular/test/setup.ts'], include: ['packages/angular/test/**/*.test.ts'],
        },
      },
      // zone.js in a project of its own (step 22): it patches the globals of the context it loads
      // in, which the zoneless tests above must never share.
      {
        plugins: [angular({ jit: false, tsconfig: angularTsconfig })],
        resolve: { alias: angularAlias },
        test: {
          name: 'angular-zone', globals: true, environment: 'jsdom', isolate: true,
          setupFiles: ['packages/angular/test-zone/setup.ts'], include: ['packages/angular/test-zone/**/*.test.ts'],
        },
      },
      // `<dz-grid>` (Phase 11 L7): the DOM layer's aliases, the element's own sources.
      { resolve: { alias: { ...domAlias, '@dzgrid/element': fileURLToPath(new URL('./packages/element/src/index.ts', import.meta.url)) } }, test: { name: 'element', globals: true, environment: 'jsdom', include: ['packages/element/test/**/*.test.ts'] } },
      // `@dzgrid/react` (1.18.0, react.md): React 19 in jsdom; React 18 is checked bundled in real browsers (test:react).
      { resolve: { alias: { ...domAlias, '@dzgrid/react': fileURLToPath(new URL('./packages/react/src/index.ts', import.meta.url)) } }, test: { name: 'react', globals: true, environment: 'jsdom', setupFiles: ['packages/react/test/setup.ts'], include: ['packages/react/test/**/*.test.ts'] } },
      { test: { name: 'theme', globals: true, environment: 'node', include: ['packages/theme/test/**/*.test.ts'] } },
      { test: { name: 'tools', globals: true, environment: 'node', include: ['spikes/test/**/*.test.ts', 'scripts/test/**/*.test.ts', 'perf/test/**/*.test.ts', 'website/test/**/*.test.ts'] } },
    ],
  },
});
