import { problem, type Problem } from '@dzgrid/core';

/** One layer of a React grid's part registry, lowest first: the features' parts, the provider's, the `parts` prop. */
export interface PartLayer {
  readonly from: string;
  readonly names: readonly string[];
}

/**
 * `part-shadowed` (as `@dzgrid/angular`'s, the same rule): each name a later layer takes from an earlier one, once
 * (`told` remembers the names already said, one set per grid), a warning at `parts.<name>`, the detail naming the
 * layer just under the one that wins.
 */
export function shadowedParts(layers: readonly PartLayer[], told: Set<string>): Problem[] {
  const owner = new Map<string, string>();
  const hidden = new Map<string, string>();
  for (const l of layers) {
    for (const n of l.names) {
      const o = owner.get(n);
      if (o !== undefined) hidden.set(n, o);
      owner.set(n, l.from);
    }
  }
  const out: Problem[] = [];
  for (const [n, d] of hidden) if (!told.has(n)) out.push((told.add(n), problem('part-shadowed', 'warning', `parts.${n}`, d)));
  return out;
}
