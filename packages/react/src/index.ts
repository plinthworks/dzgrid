/**
 * @dzgrid/react — DzGrid for React 18 and 19 (docs/behaviors/react.md): `<DzGrid>`, its handle, parts as React
 * components, `DzGridProvider`, `useDzGrid()`. No JSX in the sources; import-safe on a server.
 */
export { DZGRID_REACT_VERSION } from './version.js';
export { DzGrid, type DzGridProps, type DzGridEventProps, type DzGridSettingsProps } from './grid.js';
export { DzGridHandle } from './handle.js';
export { reactPart, type DzPartComponent, type DzPartContext, type DzPartProps, type DzColumnDef, type DzColumnGroup, type DzColumnOrGroup, type DzColumnUi, type DzColumns, type WiredSlot } from './parts.js';
export { DzGridProvider, useDzGrid, type DzGridConfig, type DzGridDefaults } from './provider.js';
export { expandedIds, selectedIds, uiData } from './helpers.js';
