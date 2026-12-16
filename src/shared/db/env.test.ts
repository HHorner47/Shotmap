import { describe, expect, it } from 'vitest';
import { isSecretKey, readSupabaseEnv } from './env';

// テスト用の、それらしい形をしただけのJWT（本物のキーではない）
const fakeJwt = (payload: object) => {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`;
};

const url = 'https://example.supabase.co';

describe('readSupabaseEnv', () => {
  it('URLと公開用キーがあれば読める', () => {
    const result = readSupabaseEnv({
      VITE_SUPABASE_URL: url,
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    });
    expect(result).toEqual({ ok: true, url, key: 'sb_publishable_test' });
  });

  it('古い形式の anon キーも使える', () => {
    const key = fakeJwt({ role: 'anon' });
    const result = readSupabaseEnv({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key });
    expect(result.ok).toBe(true);
  });

  it('値がないとエラーになる', () => {
    expect(readSupabaseEnv({}).ok).toBe(false);
    expect(readSupabaseEnv({ VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' }).ok).toBe(false);
  });

  it('URLの形でなければエラーになる', () => {
    const result = readSupabaseEnv({
      VITE_SUPABASE_URL: 'example.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    });
    expect(result).toEqual({ ok: false, message: expect.stringContaining('VITE_SUPABASE_URL') });
  });

  it('秘密のキーが入っていたら使わない', () => {
    for (const key of ['sb_secret_test', fakeJwt({ role: 'service_role' })]) {
      const result = readSupabaseEnv({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key });
      expect(result).toEqual({ ok: false, message: expect.stringContaining('秘密のキー') });
    }
  });
});

describe('isSecretKey', () => {
  it('公開用キーは秘密ではない', () => {
    expect(isSecretKey('sb_publishable_test')).toBe(false);
    expect(isSecretKey(fakeJwt({ role: 'anon' }))).toBe(false);
  });

  it('JWTとして読めない文字列は秘密と判定しない', () => {
    expect(isSecretKey('a.b.c')).toBe(false);
  });
});
