import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { readRawBody } from './_rawBody.js';

describe('readRawBody', () => {
  it('prefers a raw body captured upstream', async () => {
    expect(await readRawBody({ rawBody: '{"a":1}' })).toBe('{"a":1}');
  });

  it('reads an untouched request stream', async () => {
    const req = Readable.from([Buffer.from('{"a":1}')]);
    expect(await readRawBody(req)).toBe('{"a":1}');
  });

  it('reads a stream replayed after the original was consumed', async () => {
    // Mimic Vercel: `readableEnded` is true on the original request, but the
    // runtime replaced `on` with a replay of the buffered bytes.
    const listeners = new Map();
    const req = {
      readableEnded: true,
      body: { parsed: true },
      on(name, callback) {
        listeners.set(name, callback);
        return req;
      },
    };
    queueMicrotask(() => {
      listeners.get('data')?.(Buffer.from('{"a":1}'));
      listeners.get('end')?.();
    });

    expect(await readRawBody(req)).toBe('{"a":1}');
  });

  it('fails closed when only a parsed object is available', async () => {
    expect(await readRawBody({ body: { a: 1 }, readableEnded: true })).toBeNull();
  });

  it('fails closed on a malformed parsed body', async () => {
    const req = {
      readableEnded: true,
      get body() {
        throw new Error('Invalid JSON');
      },
    };
    expect(await readRawBody(req)).toBeNull();
  });
});
