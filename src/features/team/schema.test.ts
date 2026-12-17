import { describe, expect, it } from 'vitest';
import { check, displayNameSchema, inviteCodeSchema, teamNameSchema } from './schema';

describe('チームの入力', () => {
  it('前後の空白を除く', () => {
    expect(check(teamNameSchema, '  天神チーム ')).toEqual({ ok: true, value: '天神チーム' });
  });

  it('空白だけの名前は通さない', () => {
    expect(check(displayNameSchema, '   ').ok).toBe(false);
  });

  it('長すぎる名前は通さない', () => {
    expect(check(displayNameSchema, 'あ'.repeat(31)).ok).toBe(false);
  });

  it('招待コードは前後の空白と大文字を直して読む', () => {
    const code = '0F8FAD5B-D9CB-469F-A165-70867728950E';
    expect(check(inviteCodeSchema, ` ${code} `)).toEqual({ ok: true, value: code.toLowerCase() });
  });

  it('招待コードの形でなければ通さない', () => {
    expect(check(inviteCodeSchema, '1234').ok).toBe(false);
  });
});
