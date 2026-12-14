import { describe, expect, it } from 'vitest';
import { ROUTES } from './_routes.js';

describe('api route modules', () => {
  it('loads every route module and exposes a default handler', async () => {
    for (const [route, loader] of Object.entries(ROUTES)) {
      const mod = await loader();
      expect(typeof mod.default, route).toBe('function');
    }
  }, 60000);
});
