// The pasted-HTML reader whose parser refuses (audit-security I1: `parseFromString` throws under Trusted Types'
// `require-trusted-types-for 'script'`): the paste is refused as a failed load, said, nothing written, nothing left
// unhandled. Expectations written by hand.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, clip, cmake, flush } from './support-clip.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('an HTML paste whose parser throws', () => {
  it('refused, « Loading failed » said, nothing written, no unhandled rejection', async () => {
    const seen: unknown[] = [];
    const hear = (e: unknown) => void seen.push(e);
    process.on('unhandledRejection', hear);
    try {
      vi.spyOn(DOMParser.prototype, 'parseFromString').mockImplementation(() => {
        throw new TypeError('This document requires TrustedHTML assignment.');
      });
      const t = cmake();
      t.at('r0', 'name');
      clip('paste', { 'text/html': '<table><tr><td>y</td></tr></table>' });
      await vi.dynamicImportSettled();
      for (let i = 0; i < 4; i++) await flush();
      expect(t.requests).toEqual([]);
      expect(t.said()).toEqual(['Loading failed']);
      expect(seen).toEqual([]);
    } finally {
      process.off('unhandledRejection', hear);
    }
  });
});
