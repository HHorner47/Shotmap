import type { ReactNode } from 'react';
import { Button } from './Button';

// 読み込み中、空、エラーの表示（AGENTS.md 8章）

export function Loading({ label = '読み込み中…' }: { label?: string }) {
  return (
    <p role="status" className="py-8 text-center text-sm text-gray-500">
      {label}
    </p>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      <p>{message}</p>
      {onRetry && (
        <Button className="mt-2" onClick={onRetry}>
          もう一度読み込む
        </Button>
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center text-sm text-gray-600">{children}</div>;
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
      {children}
    </p>
  );
}
