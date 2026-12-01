import { createContext, createElement, useContext, type ReactNode } from 'react';
import type { GridEnv, GridMessages, GridSettings, SlotPart } from '@dzgrid/dom';
import type { DzGridHandle } from './handle.js';

/** What an application settles once for its grids; a prop on `<DzGrid>` wins. `features` replaced whole by a grid's. */
export type DzGridDefaults = Pick<GridSettings<unknown>, 'locale' | 'timeZone' | 'direction' | 'density' | 'rowHeight' | 'numerals' | 'features'>;

export interface DzGridConfig {
  /** The grid's words, for every `<DzGrid>` that gives none. */
  readonly messages?: GridMessages;
  /** Parts every grid under the provider can name (over the features', under the `parts` prop). */
  readonly parts?: Readonly<Record<string, SlotPart>>;
  readonly defaults?: DzGridDefaults;
  /** The grid's environment (`createGrid`'s third argument): tests give a geometry; applications leave it. */
  readonly env?: GridEnv;
}

export const ConfigContext = createContext<DzGridConfig>({});
export const HandleContext = createContext<DzGridHandle<any> | null>(null);

/** `<DzGridProvider messages={FR} defaults={{ timeZone: 'Africa/Algiers' }}>…</DzGridProvider>`: for every grid inside. */
export function DzGridProvider(props: DzGridConfig & { readonly children?: ReactNode }): ReactNode {
  const { children, ...config } = props;
  return createElement(ConfigContext.Provider, { value: config }, children);
}

/** Inside a part (or any child rendered by `<DzGrid>`'s parts): the grid's handle. Null elsewhere. */
export function useDzGrid<T = unknown>(): DzGridHandle<T> | null {
  return useContext(HandleContext);
}
