// 日時の表示と、日時の入力欄（datetime-local）との変換。表示はこの端末の時刻で出す

const pad = (n: number) => String(n).padStart(2, '0');

/** 2026/12/14 09:12 */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 2026/12/14 */
export function formatDate(iso: string): string {
  return formatDateTime(iso).slice(0, 10);
}

/** DBの日時を、datetime-local の値（2026-12-14T09:12）にする */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** datetime-local の値を、DBに入れる日時にする。読めなければ null */
export function fromLocalInput(value: string): string | null {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(value)) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
