// Supabaseなどのエラーを、画面に出せる日本語にする。
// 知らないエラーは握りつぶさず、元のメッセージをそのまま出す（AGENTS.md 8章）

/** 更新しようとした行を、他の人が先に変更していた（spec.md 6章「同時に編集したとき」） */
export class ConflictError extends Error {
  constructor() {
    super('他の人が先に変更しました。読み込み直してから、もう一度変更してください');
    this.name = 'ConflictError';
  }
}

const known: ReadonlyArray<readonly [RegExp, string]> = [
  [/invalid or expired invite/i, '招待コードが正しくないか、期限が切れています'],
  [/login required/i, 'ログインしてください'],
  [/invalid login credentials/i, 'メールアドレスかパスワードが違います'],
  [/user already registered/i, 'このメールアドレスは登録済みです。ログインしてください'],
  [/email not confirmed/i, 'メールアドレスの確認が済んでいません。届いたメールのリンクを開いてください'],
  [/password should be at least/i, 'パスワードは6文字以上にしてください'],
  [/violates foreign key constraint/i, '他のデータから使われているため、消せません'],
  [/duplicate key value/i, '同じものがすでにあります'],
  [/row-level security/i, 'この操作をする権限がありません'],
  [/failed to fetch|networkerror|load failed/i, '通信できませんでした。電波の状態を確かめて、もう一度お試しください'],
];

function rawMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const { message } = error;
    if (typeof message === 'string') return message;
  }
  return String(error);
}

export function errorMessage(error: unknown): string {
  if (error instanceof ConflictError) return error.message;
  const message = rawMessage(error);
  for (const [pattern, text] of known) {
    if (pattern.test(message)) return text;
  }
  return message || 'エラーが起きました';
}

/**
 * `updated_at` を条件に入れた更新の結果を確かめる。0件なら他の人が先に変えている。
 * 使い方: `.update(…).eq('id', id).eq('updated_at', row.updated_at).select()`
 */
export function firstUpdated<T>(rows: T[] | null): T {
  const row = rows?.[0];
  if (!row) throw new ConflictError();
  return row;
}
