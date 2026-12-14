import { describe, expect, it } from 'vitest';
import handler from './index.js';

function createResponse() {
  const headers = {};
  return {
    statusCode: 200,
    body: undefined,
    headersSent: false,
    headers,
    setHeader(key, value) {
      headers[String(key).toLowerCase()] = value;
    },
    getHeader(key) {
      return headers[String(key).toLowerCase()];
    },
    end(payload) {
      this.body = payload;
      this.headersSent = true;
    },
  };
}

async function call(url) {
  const res = createResponse();
  await handler({ method: 'GET', url, headers: { host: 'localhost' } }, res);
  return res;
}

describe('api single-function router', () => {
  it('returns 404 for unknown routes', async () => {
    const res = await call('/api/index?__path=/api/does-not-exist');
    expect(res.statusCode).toBe(404);
    expect(JSON.parse(res.body).error).toBe('not_found');
  });

  it('returns 404 when /api/index is called without a routing hint', async () => {
    const res = await call('/api/index');
    expect(res.statusCode).toBe(404);
  });

  it('rejects duplicate routing hints', async () => {
    const res = await call(
      '/api/index?__path=/api/shop/products&__path=/api/admin/session'
    );
    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body).error).toBe('invalid_request');
  });

  it('rejects routing hints outside /api', async () => {
    const res = await call('/api/index?__path=/admin/session');
    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body).error).toBe('invalid_request');
  });

  it('does not turn malformed paths into 500 responses', async () => {
    const res = await call('/api/%E0%A4%A');
    expect(res.statusCode).toBe(404);
  });
});
