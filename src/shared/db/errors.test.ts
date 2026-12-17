import { describe, expect, it } from 'vitest';
import { ConflictError, errorMessage, firstUpdated } from './errors';

describe('errorMessage', () => {
  it('知っているエラーは日本語にする', () => {
    expect(errorMessage(new Error('invalid or expired invite'))).toContain('招待コード');
    expect(errorMessage({ message: 'update or delete on table "plans" violates foreign key constraint' })).toContain(
      '消せません',
    );
  });

  it('知らないエラーは元のメッセージを出す', () => {
    expect(errorMessage(new Error('something odd'))).toBe('something odd');
    expect(errorMessage('文字列')).toBe('文字列');
  });
});

describe('firstUpdated', () => {
  it('1件目を返す', () => {
    expect(firstUpdated([{ id: 'a' }])).toEqual({ id: 'a' });
  });

  it('0件なら、他の人が先に変更したエラーにする', () => {
    expect(() => firstUpdated([])).toThrow(ConflictError);
    expect(() => firstUpdated(null)).toThrow(ConflictError);
  });
});
