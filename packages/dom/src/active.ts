/**
 * Where the focus is, for the grid's own trees (audit M3): in a shadow root `document.activeElement` is the shadow
 * host, so the focus is read from the root node a node lives in. Features write the same one-liner inline
 * (`(n.getRootNode() as Document).activeElement`): `test/structure.test.ts` refuses `doc.activeElement` elsewhere.
 */
export const activeIn = (n: Node): Element | null => (n.getRootNode() as Document | ShadowRoot).activeElement ?? null;

/** No focus anywhere (the body, or nothing): none in `n`'s tree, nor in the trees around its shadow host. */
export const focusLost = (n: Node): boolean => {
  for (let r = n.getRootNode() as Document | ShadowRoot; ; r = (r as ShadowRoot).host.getRootNode() as Document | ShadowRoot) {
    const a = r.activeElement;
    if (a || !('host' in r)) return !a || a === a.ownerDocument.body;
  }
};
