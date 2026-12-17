import { describe, expect, it } from 'vitest';
import {
  PUBLIC_SETTING_KEYS,
  isPublicSettingKey,
  parsePublicSettingValue,
} from './_publicSettings.js';

describe('public settings allowlist', () => {
  it('allows only explicit public keys', () => {
    expect(isPublicSettingKey('site_title')).toBe(true);
    expect(isPublicSettingKey('contact_email')).toBe(true);
    expect(isPublicSettingKey('show_hero')).toBe(true);
  });

  it('rejects security, admin, shop and unknown keys', () => {
    expect(isPublicSettingKey('security_evt_123')).toBe(false);
    expect(isPublicSettingKey('admin_security_2fa')).toBe(false);
    expect(isPublicSettingKey('admin_audit_log')).toBe(false);
    expect(isPublicSettingKey('shop_orders')).toBe(false);
    expect(isPublicSettingKey('newsletter_subscribers')).toBe(false);
    expect(isPublicSettingKey('email_templates')).toBe(false);
    expect(isPublicSettingKey('future_unknown_key')).toBe(false);
    expect(isPublicSettingKey('')).toBe(false);
    expect(isPublicSettingKey(null)).toBe(false);
  });

  it('parses JSON values while keeping plain strings', () => {
    expect(parsePublicSettingValue('true')).toBe(true);
    expect(parsePublicSettingValue('"hello"')).toBe('hello');
    expect(parsePublicSettingValue('plain text')).toBe('plain text');
    expect(parsePublicSettingValue(42)).toBe(42);
  });

  it('does not expose private prefixes in the allowlist', () => {
    for (const key of PUBLIC_SETTING_KEYS) {
      expect(key.startsWith('security_')).toBe(false);
      expect(key.startsWith('admin_')).toBe(false);
      expect(key.startsWith('shop_')).toBe(false);
      expect(key.startsWith('newsletter_')).toBe(false);
    }
  });
});
