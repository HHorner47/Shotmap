# 撮影地点マップ（Shotmap）

建設現場で撮った写真を、図面上の撮影地点と向きにひもづけ、報告書（PDF）まで作るWebアプリです。チームの複数人で、同じ現場のデータを見て編集します。

- 解決する課題: 似た写真が多く、後から「どこで撮ったか」がわからず、報告書づくりに手間がかかる
- 主な利用環境: 現場はスマホ、報告書づくりはPC

> 図面を登録 → 写真を追加 → 地点と向きを決める → 探す → 報告書をPDFで出す

この一本の流れが動くことを最優先にしています。

## 最初に読むもの

| 文書 | 内容 |
|---|---|
| [AGENTS.md](AGENTS.md) | 開発のルール。作る範囲、技術スタック、フォルダ、座標の決まり、セキュリティ、テスト、Issue・PRの進め方 |
| [spec.md](spec.md) | DBと画像の保存の仕様。テーブル、RLS、SQL、型の作り方、DBの変え方 |

AIエージェントも人も、作業の前に両方を読んでください。この README と食い違うときは、AGENTS.md と spec.md を正とします。

## いまの状態

「最初の版で作るもの」は、すべて実装して `main` にマージ済みです（Issue #1〜#11）。

- `src/`: 本実装（Vite + React + TypeScript）
- `supabase/migrations/`: DB、Storage、RLSのマイグレーション
- `AGENTS.md`、`spec.md`: 開発のルールと仕様
- `prototype/index.html`: 統合プロトタイプ（参考用。後述）

「余裕があれば作る」ものは、チームで選んでから着手します（AGENTS.md の2章）。

## 最初の版で作るもの（仮）

- ログイン、チームの作成、招待コードでの参加（自分のチームのデータだけを見られる）
- 図面写真の登録、四隅のタップによるゆがみ補正、基準点2つの設定
- 撮影予定地点の登録と、タップ時の吸着
- 写真の追加（カメラ、撮影済み写真の選択）と、向きの入力（写真の方位情報 → コンパス → 手動）
- 「場所はあとで」（未分類）と、後からの振り分け
- 撮影者、ラベル、メモ、検索（キーワード、階、ラベル、撮影日）
- 報告書の並べ替え、メモの修正、PDF出力
- 写真を1枚ずつダウンロード
- スマホ、タブレット、PCのレスポンシブ対応

「余裕があれば作る」ものと詳細は [AGENTS.md](AGENTS.md) の2章を見てください。

## 技術スタック（仮）

| 用途 | 技術 |
|---|---|
| 画面 | Vite + React + TypeScript（strict） |
| 見た目 | Tailwind CSS |
| 図面 | SVG（描画ライブラリは使わない） |
| DB・写真・ログイン | Supabase |
| 入力の検証 | Zod |
| PDF | jsPDF |
| テスト | Vitest |

自前のサーバーは作りません。ライブラリの追加は、理由をPRに書いてチームの了承を得てからにします。

## 開発の始め方

次のコマンドで動かします。

```sh
npm install
npm run dev        # 開発サーバー
npm run typecheck  # 型チェック
npm run lint       # Lint
npm test           # テスト
npm run build      # ビルド
```

- 環境変数は `.env.example` を写して `.env` を作り、`VITE_SUPABASE_URL` と `VITE_SUPABASE_PUBLISHABLE_KEY` を入れます。`.env` はコミットしません
- DBは `supabase/migrations/` のマイグレーションで作ります。適用は人の許可を得てから行います
- `VITE_` で始まる環境変数はブラウザに公開されます。Supabaseの `service_role` キーなど、秘密のキーは入れません
- DBの型は手で書かず、`npx supabase gen types typescript --local > src/shared/types/database.ts` で作ります（spec.md の9章）
- スマホのコンパスはHTTPSでないと動きません

PRの前に `npm run typecheck`、`npm run lint`、`npm test`、`npm run build` を通してください。

### 手元のSupabaseで動かす

Docker が必要です。リポジトリには `supabase/config.toml` がないので、最初に一度だけ `supabase init` を実行します。

```sh
npx supabase init       # 初回だけ。supabase/config.toml を作る
npx supabase start      # DB、ログイン、Storageを起動する
npx supabase db reset   # supabase/migrations を最初から適用する（手元のデータは消える）
npx supabase status     # API URL と Publishable key を表示する
```

`.env` に次のように入れて、`npm run dev` で表示されたURL（http://localhost:5173）を開きます。ログインはメールアドレスとパスワードで、最初に新規登録してからチームを作ります。

```text
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=（supabase status に出た Publishable key）
```

クラウドのSupabaseを使うときは、SQL Editorでマイグレーションを実行し、プロジェクトのURLとPublishable keyを `.env` に入れます。

## フォルダ（仮）

```text
src/
  app/         画面の枠、チームと現場の選択、最後に開いた現場の記憶
  features/
    team/      ログイン、チーム、招待、メンバー
    plans/     図面の登録、ゆがみ補正、基準点、予定地点
    capture/   撮影、コンパス、位置決め、未分類、写真の取り込み
    browse/    図面表示、ピン、写真一覧、検索
    report/    報告書、PDF
  shared/
    types/     共通の型とZodスキーマ
    geometry/  座標、向き、射影変換の計算（Reactに依存しない）
    db/        Supabaseとの通信
    media/     画像の読み込み、補正、JPEG化、ファイルの保存
    ui/        共通の部品
supabase/
  migrations/  DBの変更履歴
```

## 作業の進め方

詳しくは [AGENTS.md](AGENTS.md) の11章を見てください。

1. Issueを作る（1つのIssueは1つの目的）
2. ファイルを変更する前に、Issueへ着手のコメントを書く。他の人と触る場所が重なっていないか確かめる

   ```text
   着手します
   触る場所: src/features/report/
   ブランチ: feature/12-report-pdf
   ```

3. 最新の `main` から `feature/Issue番号-内容` か `fix/Issue番号-内容` のブランチを作る。`main` に直接pushしない
4. PRには、変更の内容、確認した方法、画面の変更ならスクリーンショットを書く
5. 作った人以外が1人以上確認してからマージする

## 統合プロトタイプ（prototype/index.html）

`prototype/index.html` は、もとは claude.ai のアーティファクトとして作った試作です。1ファイルで動き、データはその端末のブラウザ（IndexedDB）にだけ保存されます。本実装の参考にしてよいですが、丸ごと貼り付けず、型を付けて機能ごとに分けて移します。

- 座標計算、コンパス、EXIF、報告書の描画は流用の候補
- データの保存はIndexedDBからSupabaseに置き換える
- PDFの保存は claude.ai 専用の `window.claude` に依存しているため、通常のダウンロードに置き換える

試作を手元で開くときは、リポジトリのフォルダでローカルサーバーを立てます。

```sh
python3 -m http.server 8000
# ブラウザで http://localhost:8000/prototype/ を開く
```

## セキュリティ

- 他のチームのデータは、画面で隠すだけでなく、DBとStorageのRLSで必ず拒否します
- 実際の現場の写真や図面を、許可なくリポジトリ、テストデータ、外部のAIに入れません
