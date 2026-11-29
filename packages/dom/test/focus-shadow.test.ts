// Audit M3: a grid in a shadow root reads the focus from its root node (there `document.activeElement` is the shadow
// host). The row editor's Tab between fields and a menu's arrow keys, in an open shadow root. Expectations by hand.
import { describe, it, expect, afterEach } from 'vitest';
import { rowEditor } from '../src/editors-row.js';
import { EN_FORMS } from '../src/locales/en-forms.js';
import { BASE, EDIT, EDITORS, cleanup, ed, join, k, tick } from './support-editors.js';

afterEach(cleanup);

const shadowHost = () => {
  const outer = document.body.appendChild(document.createElement('div'));
  const root = outer.attachShadow({ mode: 'open' });
  return { root, host: root.appendChild(document.createElement('div')) };
};
const press = (root: ShadowRoot, key: string, init: KeyboardEventInit = {}) =>
  root.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...init }));

describe('in a shadow root', () => {
  it('the row editor: Tab goes from field to field, the row stays open', async () => {
    const { root, host } = shadowHost();
    const t = ed({ host, options: { row: rowEditor }, settings: { messages: join(BASE.en, EDIT.en, EDITORS.en, EN_FORMS) } as never }); // the bundles joined
    t.g.api.focusCell(k('r1'), 'name');
    t.cell('r1', 'name')!.focus();
    press(root, 'F2');
    const fields = () => t.row('r1')!.querySelectorAll('[data-dzg-owner=editor]').length;
    expect(fields()).toBe(3);
    press(root, 'Tab');
    await tick();
    expect(fields()).toBe(3);
    expect(root.activeElement!.closest<HTMLElement>('.dzg-cell')!.dataset['col']).toBe('n');
    expect(t.of('editingStopped')).toEqual([]);
  });
});
