// Typed under the app's strictest setting, `exactOptionalPropertyTypes` (second review, 2026-12-01): every optional
// prop of `<DzGrid>` takes `undefined`, as a value read from state or a query often is. Checked by `npm run typecheck`.
import type { SelectionState } from '@dzgrid/core';
import type { DzGridProps } from '../../src/index.js';

type Row = { id: string };
declare const maybe: string | undefined;
declare const sel: SelectionState | undefined;
export const props: DzGridProps<Row> = {
  rows: undefined,
  columns: [],
  getRowId: (r) => r.id,
  messages: undefined,
  quick: maybe,
  className: maybe,
  locale: maybe,
  selected: sel,
  onCellClicked: undefined,
  onProblems: undefined,
};
