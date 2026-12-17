import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { adminTwoFactorRequired } from './_adminAuth.js';

const originalEnv = {
  require2fa: process.env.ADMIN_REQUIRE_2FA,
  vercelEnv: process.env.VERCEL_ENV,
  nodeEnv: process.env.NODE_ENV,
};

function restore(key, value) {
  const envKey = {
    require2fa: 'ADMIN_REQUIRE_2FA',
    vercelEnv: 'VERCEL_ENV',
    nodeEnv: 'NODE_ENV',
  }[key];
  if (value === undefined) delete process.env[envKey];
  else process.env[envKey] = value;
}

beforeEach(() => {
  delete process.env.ADMIN_REQUIRE_2FA;
  delete process.env.VERCEL_ENV;
  process.env.NODE_ENV = 'test';
});

afterEach(() => {
  restore('require2fa', originalEnv.require2fa);
  restore('vercelEnv', originalEnv.vercelEnv);
  restore('nodeEnv', originalEnv.nodeEnv);
});

describe('adminTwoFactorRequired', () => {
  it('is disabled outside production when unset', () => {
    expect(adminTwoFactorRequired()).toBe(false);
  });

  it('is enabled by default in production', () => {
    process.env.NODE_ENV = 'production';
    expect(adminTwoFactorRequired()).toBe(true);

    process.env.NODE_ENV = 'test';
    process.env.VERCEL_ENV = 'production';
    expect(adminTwoFactorRequired()).toBe(true);
  });

  it('honours explicit ADMIN_REQUIRE_2FA overrides', () => {
    process.env.VERCEL_ENV = 'production';
    process.env.ADMIN_REQUIRE_2FA = 'false';
    expect(adminTwoFactorRequired()).toBe(false);

    delete process.env.VERCEL_ENV;
    process.env.ADMIN_REQUIRE_2FA = 'true';
    expect(adminTwoFactorRequired()).toBe(true);
  });
});
