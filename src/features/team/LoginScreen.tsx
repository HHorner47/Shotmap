import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../shared/db';
import { Button, ErrorBox, Notice, TextField } from '../../shared/ui';
import { signIn, signUp } from './api';
import { check, emailSchema, passwordSchema } from './schema';

// メールアドレスとパスワードでログインする。ログインできたら App が次の画面に進める

export function LoginScreen() {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const mail = check(emailSchema, email.trim());
    if (!mail.ok) return setError(mail.message);
    const pass = check(passwordSchema, password);
    if (!pass.ok) return setError(pass.message);

    setBusy(true);
    try {
      if (mode === 'signIn') {
        await signIn(mail.value, pass.value);
      } else {
        const { needsConfirm } = await signUp(mail.value, pass.value);
        if (needsConfirm) setNotice('確認のメールを送りました。メールのリンクを開いてから、ログインしてください。');
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-4">
      <div>
        <h1 className="text-2xl font-bold">撮影地点マップ</h1>
        <p className="mt-1 text-sm text-gray-600">現場の写真を、図面上の場所と向きにひもづけて残します。</p>
      </div>

      <div role="tablist" className="grid grid-cols-2 rounded-lg bg-gray-100 p-1">
        {(
          [
            ['signIn', 'ログイン'],
            ['signUp', 'はじめて使う'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => {
              setMode(value);
              setError('');
              setNotice('');
            }}
            className={`min-h-11 rounded-md text-sm font-semibold ${mode === value ? 'bg-white shadow' : 'text-gray-600'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField
          label="メールアドレス"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label="パスワード"
          type="password"
          autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
          hint={mode === 'signUp' ? '6文字以上' : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <ErrorBox message={error} />}
        {notice && <Notice>{notice}</Notice>}
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? '送信中…' : mode === 'signIn' ? 'ログイン' : '登録する'}
        </Button>
      </form>
    </main>
  );
}
