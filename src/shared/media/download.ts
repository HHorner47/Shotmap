// ブラウザの通常のダウンロードで保存する（claude.ai 専用の保存は使わない: AGENTS.md 8章）

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // すぐ解放すると、ダウンロードが始まる前に消えることがある
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
