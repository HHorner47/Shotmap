# spec.md — DB構造

撮影地点マップのDBとファイル保存の仕様。開発のルールは `AGENTS.md` を見る。

- DBはSupabase（PostgreSQL）
- この文書と `supabase/migrations/` は、必ず同じPRで一緒に変更する
- 「（仮）」はチームでまだ合意していない項目

## 1. 全体像

```mermaid
erDiagram
  teams ||--|{ team_members : "メンバー"
  teams ||--o{ team_invites : "招待"
  teams ||--o{ sites : "現場"
  sites ||--o{ plans : "図面"
  plans ||--o{ rooms : "部屋"
  plans ||--o{ shot_points : "撮影地点"
  sites ||--o{ photos : "写真"
  shot_points |o--o{ photos : "未分類なら地点なし"
  sites ||--o{ reports : "報告書"
  reports ||--o{ report_photos : "載せる写真"
  photos ||--o{ report_photos : ""
```

| テーブル | 1行が表すもの |
|---|---|
| `teams` | チーム。データを見られる範囲の単位 |
| `team_members` | チームに入っている人 |
| `team_invites` | チームへの招待 |
| `sites` | 現場。必ず1つのチームに属する |
| `plans` | 図面1枚 |
| `rooms` | 図面上の部屋1つ。廊下、階段、屋外なども登録できる |
| `shot_points` | 図面上の撮影地点（ピン） |
| `photos` | 写真1枚 |
| `reports` | 報告書1つ |
| `report_photos` | 報告書に載せる写真と、その順番 |

## 2. テーブル

全テーブル共通: `created_at`（作成日時）。`team_members`、`team_invites`、`report_photos` 以外は `id`（uuid）と `updated_at`（更新日時、自動で更新）も持つ。

### teams

| 列 | 型 | 必須 | 説明 |
|---|---|---|---|
| `name` | text | ○ | チーム名 |

### team_members

| 列 | 型 | 必須 | 説明 |
|---|---|---|---|
| `team_id` | uuid | ○ | チーム |
| `user_id` | uuid | ○ | ログインした人（`auth.users`） |
| `display_name` | text | ○ | チーム内での表示名。撮影者の初期値に使う |
| `role` | text | ○ | `owner`（作った人）/ `member` |

- 1人が複数のチームに入れる

### team_invites

| 列 | 型 | 必須 | 説明 |
|---|---|---|---|
| `code` | uuid | ○ | 招待コード。自動で作る |
| `team_id` | uuid | ○ | チーム |
| `expires_at` | timestamptz | ○ | 期限。作ってから7日 |

- 期限内なら、同じコードを何人でも使える。止めたいときは行を消す

### sites

| 列 | 型 | 必須 | 説明 |
|---|---|---|---|
| `team_id` | uuid | ○ | チーム。作った後は変えられない |
| `name` | text | ○ | 現場名 |

### plans

| 列 | 型 | 必須 | 説明 |
|---|---|---|---|
| `site_id` | uuid | ○ | 現場 |
| `name` | text | ○ | 例: 配筋図 |
| `floor` | text | ○ | 例: 1F。階での検索に使う |
| `original_image_path` | text | ○ | ゆがみ補正前の画像 |
| `image_path` | text | ○ | ゆがみ補正後の画像 |
| `width` / `height` | integer | ○ | 補正後の画像の大きさ（px） |
| `corners` | jsonb | ○ | 補正前の画像での四隅。`[{"x":0,"y":0}, …]` を左上、右上、右下、左下の順に4つ |
| `cal_a_x` / `cal_a_y` | double precision | | 基準点1の位置（補正後の画像のpx） |
| `cal_a_x_mm` / `cal_a_y_mm` | double precision | | 基準点1の実寸（mm） |
| `cal_b_x` / `cal_b_y` | double precision | | 基準点2の位置（px） |
| `cal_b_x_mm` / `cal_b_y_mm` | double precision | | 基準点2の実寸（mm） |
| `north_deg` | double precision | ○ | 図面の上方向の方位。初期値0 |

- `cal_*` の8列は、すべて入っているか、すべて空（基準点が未設定）のどちらか
- 2つの基準点を、同じ位置や同じ実寸にはできない
- 同じ補正画像（`image_path` が同じ）のまま `width` または `height` の値を変える更新は、部屋の有無にかかわらずDBが拒否する。同じ寸法の再送はできる

### rooms

部屋の設定は任意。既存の図面にも後から登録できる。

| 列 | 型 | 必須 | 説明 |
|---|---|---|---|
| `id` | uuid | ○ | 部屋ID（主キー、DBで自動生成） |
| `site_id` | uuid | ○ | 現場。図面の現場と同じもの |
| `plan_id` | uuid | ○ | 対象の図面 |
| `name` | text | ○ | 部屋名。前後の空白を取り除いて保存する |
| `vertices` | jsonb | ○ | 補正後の画像上で、多角形の周りを順にたどった頂点の配列 |
| `plan_image_path` | text | ○ | 範囲を決めたときの `plans.image_path`。再補正の判定に使う |
| `range_revision` | bigint | ○ | DBが管理する範囲の更新番号。既存の部屋も新規登録も初期値は0 |
| `created_at` | timestamptz | ○ | 作成日時。初期値は `now()` |
| `updated_at` | timestamptz | ○ | 更新日時。初期値は `now()`。更新のたびに `public.set_updated_at()` で変更 |

- DBは空文字と前後に空白（全角空白、タブ、改行など）のある名前を拒否する。同じ図面内では `unique (plan_id, name)` で同名の部屋を禁止する。別の図面では同名でもよい
- 頂点は左上を原点とし、右が+x、下が+y。単位はpxで小数も使える。L字型などの凹多角形も、選んだ順に保存する。最後の頂点と最初の頂点を結ぶので、最初の頂点を末尾に繰り返さない
- DBは3点以上の配列で、各要素が数値の `x` と `y` だけを持ち、同じ頂点がないことを確認する。範囲の保存時に `0 ≤ x ≤ width`、`0 ≤ y ≤ height` を確認する

L字型の例

```json
[{"x":10,"y":10},{"x":90,"y":10},{"x":90,"y":40},{"x":50,"y":40},{"x":50,"y":80},{"x":10,"y":80}]
```

### shot_points

| 列 | 型 | 必須 | 説明 |
|---|---|---|---|
| `site_id` | uuid | ○ | 現場。図面の現場と同じもの |
| `plan_id` | uuid | ○ | 図面 |
| `name` | text | ○ | 例: X2-Y1 柱脚 |
| `x` / `y` | double precision | ○ | 補正後の画像での位置（px） |
| `planned` | boolean | ○ | 撮影予定地点ならtrue。初期値false |

### photos

| 列 | 型 | 必須 | 説明 |
|---|---|---|---|
| `site_id` | uuid | ○ | 現場 |
| `shot_point_id` | uuid | | 撮影地点。空なら「未分類」 |
| `image_path` | text | ○ | 写真 |
| `thumb_path` | text | ○ | 一覧用の小さい画像 |
| `direction_deg` | double precision | | 向き。0以上360未満。空なら未設定 |
| `direction_source` | text | | `exif` / `compass` / `manual`。向きが空なら、これも空 |
| `taken_at` | timestamptz | ○ | 撮影日時 |
| `photographer` | text | ○ | 撮影者の名前。初期値は空文字 |
| `label` | text | | `配筋検査` / `型枠検査` / `設備` / `仕上げ` / `是正` / `その他` |
| `memo` | text | ○ | 初期値は空文字 |

- 図面は `shot_point_id` → `shot_points.plan_id` でたどる。`photos` に図面の列は作らない
- `photographer` には、写真を追加する人の `team_members.display_name` を最初に入れ、別の人が撮った写真なら直せるようにする。名前の文字を写真ごとに残すので、後で表示名を変えたり、チームを抜けたりしても記録は変わらない
- 撮影者をローカルストレージだけに保存しない。他の人や別の端末から見えず、ブラウザのデータを消すと失われるため
- EXIFの撮影日時にタイムゾーンがなければ、日本時間（+09:00）として扱う

### reports

| 列 | 型 | 必須 | 説明 |
|---|---|---|---|
| `site_id` | uuid | ○ | 現場 |
| `title` | text | ○ | 報告書の名前 |
| `author` | text | ○ | 作成者。初期値は空文字 |
| `report_date` | date | ○ | 作成日 |

### report_photos

| 列 | 型 | 必須 | 説明 |
|---|---|---|---|
| `report_id` | uuid | ○ | 報告書 |
| `photo_id` | uuid | ○ | 写真 |
| `site_id` | uuid | ○ | 現場。報告書、写真の現場と同じもの |
| `position` | integer | ○ | 並び順。0から |

- 同じ報告書に、同じ写真は1回だけ入れられる
- メモは `photos.memo` を使う。報告書で直すと、元の写真のメモも変わる

## 3. 現場の取り違えを防ぐ仕組み

`rooms`、`shot_points`、`report_photos` も `site_id` を持ち、外部キーを `(site_id, id)` の組で張る。これにより「A現場の写真をB現場の地点にひもづける」ような間違いをDBが拒否する。

`rooms (site_id, plan_id)` は `plans (site_id, id)` を参照する。図面ごとの部屋の取得と外部キーの確認に、`rooms (site_id, plan_id)` のインデックスを使う。

## 4. 削除したときの動き

| 消すもの | 動き |
|---|---|
| 写真 | 報告書からも外れる |
| 報告書 | 載せる写真の一覧も消える。写真は残る |
| 撮影地点 | 写真があれば消せない。予定地点をやめるだけなら `planned` をfalseにする |
| 部屋 | 部屋だけ消える。地点、写真、報告書、図面画像は残る |
| 図面 | 写真がなければ、地点と部屋も一緒に消える（`on delete cascade`）。写真があれば消せない |
| 現場 | 図面、写真、報告書のどれかがあれば消せない |
| メンバー | 本人が抜けるか、ownerが外せる。追加した写真は残る。ownerは外せない |
| チーム | アプリからは消せない |

DBの行を消しても画像ファイルは消えない。行を消した後に、アプリからStorageのファイルも消す。

## 5. 画像の保存（Storage）

バケットは `plans` と `photos` の2つ。どちらも非公開にし、表示とダウンロードには、期限が1時間の署名付きURLを使う。このURLは、知っていれば誰でも期限まで開けるので、共有や保存をしない。

| バケット | パス |
|---|---|
| `plans` | `{site_id}/{plan_id}/original-{uuid}.{拡張子}` |
| `plans` | `{site_id}/{plan_id}/corrected-{uuid}.jpg` |
| `photos` | `{site_id}/{photo_id}/image.jpg` |
| `photos` | `{site_id}/{photo_id}/thumb.jpg` |

- パスの先頭の `{site_id}` で、どのチームのファイルかを判定する。この形を変えない
- DBにはバケット名を除いたパスだけを入れる。URLは入れない
- 登録の順番: アプリでidを作る → 画像を保存 → DBに追加。DBの追加に失敗したら、保存した画像を消す
- ゆがみ補正をやり直すときは新しいファイル名で保存し、DBの更新が成功してから古いファイルを消す

### 部屋を設定した図面の再補正

- 再補正では新しい `image_path` と補正後の寸法を1回の更新で保存する。図面名、階、方位、基準点のみの変更は、これまでどおり同じ画像で行える
- `image_path` の値を変える更新は `READ COMMITTED` に限る。古い範囲が再び有効になるのを防ぐため、同じ現場・図面の部屋が1つでも参照しているパスには戻せない。寸法が元と同じでも拒否する。どの部屋も参照していないパスの履歴は管理しない
- 新規登録時は、表示中の補正画像のパスを `plan_image_path` に入れ、`vertices` と一緒に送る。通常の範囲編集では `vertices` だけを送る。範囲の保存時は図面の行をロックし、部屋の `plan_image_path` が現在の `plans.image_path` と一致することを確認する（8章）
- 再補正で図面のパスが変わっても、部屋のパスと頂点はそのまま残す。部屋のパスは画像を識別するためだけに使い、古い画像を保存し続ける必要はない
- パスが一致しない部屋は「要再設定」とし、図面への範囲表示、地点の振り分け、集計から外す。部屋名は残り、名前の変更や部屋の削除はできる。通常の更新では範囲を再設定できない
- 再設定専用のRPC `reset_room_vertices` で、新しい図面上で利用者が確認した頂点と補正画像のパスを元の部屋の行にまとめて保存する。以前と同じ頂点を選ぶこともできる。頂点は必ず明示し、古い値を自動で補わない
- 地点や基準点を自動で移動する場合も、部屋は再設定する。図面名や方位など、補正画像が変わらない編集では再設定は不要

## 6. アクセス権限

**自分が入っているチームのデータだけを見て、編集できる。** 他のチームの現場、図面、写真、報告書は、URLやidを知っていても見られない。画面で隠すのではなく、DBとStorageのRLSで拒否する。

| 操作 | owner | member | チーム外 |
|---|---|---|---|
| 現場、図面、部屋、地点、写真、報告書を見る、追加、変更、削除 | ○ | ○ | × |
| メンバーの一覧を見る | ○ | ○ | × |
| 自分の表示名を変える | ○ | ○ | × |
| チーム名の変更、招待、メンバーを外す | ○ | × | × |

- チームを作る: `create_team(team_name, member_name)` を呼ぶ。作った人がownerになる
- チームに入る: ownerが招待コードを作り、相手がログインして `join_team(invite_code, member_name)` を呼ぶ
- `teams` と `team_members` に、アプリから直接行を追加することはできない。他のチームに勝手に入れないようにするため
- チーム内の細かい権限（見るだけの人など）とownerの交代は「余裕があれば作る」の項目
- `rooms` はRLSを有効にし、`authenticated` に限り `private.my_site_ids()` に含まれる現場を許可する。閲覧・変更・削除の対象は `USING`、登録・変更後の行は `WITH CHECK` で確認する。未ログイン、別チーム、脱退後の利用者は操作できない
- 部屋の登録時は現場、図面、部屋名、頂点、補正画像のパスを指定する。通常の更新で変更できる列は `name` と `vertices` のみ。`plan_image_path` は直接更新できないため、同じ値でも更新対象に含めない。別の現場や図面への移動はできない
- `range_revision` は利用者が登録・更新時に指定できない。範囲の更新をDB内で識別するために使い、競合の確認には引き続き `updated_at` を使う

### 部屋の範囲を再設定するRPC

`public.reset_room_vertices` に次の4つを渡す。

| 引数 | 型 | 内容 |
|---|---|---|
| `p_room_id` | uuid | 元の部屋のID |
| `p_expected_updated_at` | timestamptz | 部屋を読み込んだときの更新日時 |
| `p_expected_image_path` | text | 利用者が確認した新しい補正画像のパス |
| `p_vertices` | jsonb | その画像上で確認した頂点の配列（2章） |

- 公開関数は呼び出し元の権限で動く。列権限を超える更新は非公開の `private.reset_room_vertices` 内に限る。両方とも実行を `authenticated` に限定し、`search_path` を空にする
- 非公開関数は所有者の権限で動くため、関数内でも `auth.uid()` と `private.my_site_ids()` を確認する。現場と図面は元の部屋からたどる
- 要再設定の部屋で、更新日時と現在の補正画像が渡された値に一致した場合だけ更新する。成功時は更新後の部屋1行を返す。対象なし、チーム外、競合、再設定不要は区別せず0行を返し、再取得する。検証エラー時はパスと頂点の両方を保存しない

### 同時に編集したとき

複数人が同じ行を編集すると、後から保存した内容で上書きされる。これを防ぐため、変更するときは読み込んだときの `updated_at` も条件に入れる。0件しか更新されなければ「他の人が先に変更しました」と出して、読み込み直す。`updated_at` は `Date` に変換せず、受け取った文字列のまま使う（変換すると細かい桁が消えて一致しない）。

部屋の変更・削除も `id` と読み込み時の `updated_at` を条件にし、0件なら再取得する。通常の編集・削除ではアプリが条件を付け、再設定ではRPC内で照合する。同名の同時登録はDBの一意制約で防ぐ。異なる名前で同じ場所を登録する場合の対策は8章に記載する。

## 7. SQL

以下は最初のマイグレーションの内容。部屋の追加分は [20261223154340_create_rooms.sql](supabase/migrations/20261223154340_create_rooms.sql)、範囲の検証と再設定は [20261224002023_validate_and_reset_rooms.sql](supabase/migrations/20261224002023_validate_and_reset_rooms.sql) にある。

```sql
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.team_members (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (btrim(display_name) <> ''),
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create table public.team_invites (
  code uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete restrict,
  name text not null check (btrim(name) <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete restrict,
  name text not null check (btrim(name) <> ''),
  floor text not null check (btrim(floor) <> ''),
  original_image_path text not null,
  image_path text not null,
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  corners jsonb not null
    check (jsonb_typeof(corners) = 'array' and jsonb_array_length(corners) = 4),
  cal_a_x double precision,
  cal_a_y double precision,
  cal_a_x_mm double precision,
  cal_a_y_mm double precision,
  cal_b_x double precision,
  cal_b_y double precision,
  cal_b_x_mm double precision,
  cal_b_y_mm double precision,
  north_deg double precision not null default 0
    check (north_deg >= 0 and north_deg < 360),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, id),
  constraint plans_calibration_all_or_none check (
    num_nonnulls(cal_a_x, cal_a_y, cal_a_x_mm, cal_a_y_mm,
                 cal_b_x, cal_b_y, cal_b_x_mm, cal_b_y_mm) in (0, 8)
  ),
  constraint plans_calibration_distinct check (
    cal_a_x is null
    or ((cal_a_x <> cal_b_x or cal_a_y <> cal_b_y)
        and (cal_a_x_mm <> cal_b_x_mm or cal_a_y_mm <> cal_b_y_mm))
  )
);

create table public.shot_points (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null,
  plan_id uuid not null,
  name text not null check (btrim(name) <> ''),
  x double precision not null check (x >= 0),
  y double precision not null check (y >= 0),
  planned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, id),
  foreign key (site_id, plan_id)
    references public.plans (site_id, id) on delete cascade
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete restrict,
  shot_point_id uuid,
  image_path text not null,
  thumb_path text not null,
  direction_deg double precision
    check (direction_deg >= 0 and direction_deg < 360),
  direction_source text
    check (direction_source in ('exif', 'compass', 'manual')),
  taken_at timestamptz not null,
  photographer text not null default '',
  label text
    check (label in ('配筋検査', '型枠検査', '設備', '仕上げ', '是正', 'その他')),
  memo text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, id),
  foreign key (site_id, shot_point_id)
    references public.shot_points (site_id, id) on delete restrict,
  constraint photos_direction_pair check (
    (direction_deg is null) = (direction_source is null)
  )
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete restrict,
  title text not null check (btrim(title) <> ''),
  author text not null default '',
  report_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, id)
);

create table public.report_photos (
  report_id uuid not null,
  photo_id uuid not null,
  site_id uuid not null,
  position integer not null check (position >= 0),
  created_at timestamptz not null default now(),
  primary key (report_id, photo_id),
  -- 並べ替えの途中で番号が重なってもよいよう、確認を処理の最後に行う
  unique (report_id, position) deferrable initially deferred,
  foreign key (site_id, report_id)
    references public.reports (site_id, id) on delete cascade,
  foreign key (site_id, photo_id)
    references public.photos (site_id, id) on delete cascade
);

-- 検索と外部キーのためのインデックス
create index team_members_user_idx on public.team_members (user_id);
create index team_invites_team_idx on public.team_invites (team_id);
create index sites_team_idx on public.sites (team_id);
create index shot_points_plan_idx on public.shot_points (site_id, plan_id);
create index photos_shot_point_idx on public.photos (site_id, shot_point_id);
create index photos_taken_at_idx on public.photos (site_id, taken_at);
create index report_photos_photo_idx on public.report_photos (site_id, photo_id);
create index report_photos_report_idx on public.report_photos (site_id, report_id);

-- updated_at の自動更新
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_updated_at before update on public.teams
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.sites
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.plans
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.shot_points
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.photos
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.reports
  for each row execute function public.set_updated_at();

-- アクセス権限の判定。APIから直接呼べないよう、別のスキーマに置く
create schema private;
grant usage on schema private to authenticated;

create function private.my_team_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select team_id from public.team_members where user_id = auth.uid();
$$;

create function private.my_owned_team_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select team_id from public.team_members
  where user_id = auth.uid() and role = 'owner';
$$;

create function private.my_site_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.sites s
  join public.team_members m on m.team_id = s.team_id
  where m.user_id = auth.uid();
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

-- チームを作る、チームに入る
create function public.create_team(team_name text, member_name text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  new_team_id uuid;
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  insert into public.teams (name) values (team_name)
    returning id into new_team_id;
  insert into public.team_members (team_id, user_id, display_name, role)
    values (new_team_id, auth.uid(), member_name, 'owner');
  return new_team_id;
end;
$$;

create function public.join_team(invite_code uuid, member_name text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  target_team_id uuid;
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  select i.team_id into target_team_id from public.team_invites i
    where i.code = invite_code and i.expires_at > now();
  if target_team_id is null then
    raise exception 'invalid or expired invite';
  end if;
  insert into public.team_members (team_id, user_id, display_name)
    values (target_team_id, auth.uid(), member_name)
    on conflict (team_id, user_id) do nothing;
  return target_team_id;
end;
$$;

revoke all on function public.create_team(text, text) from public, anon;
revoke all on function public.join_team(uuid, text) from public, anon;
grant execute on function public.create_team(text, text) to authenticated;
grant execute on function public.join_team(uuid, text) to authenticated;

-- テーブルの権限。初期設定の権限をいったん外し、必要なものだけ付ける
revoke all on public.teams, public.team_members, public.team_invites,
  public.sites, public.plans, public.shot_points, public.photos,
  public.reports, public.report_photos
  from anon, authenticated;

grant select, update (name) on public.teams to authenticated;
grant select, update (display_name), delete on public.team_members
  to authenticated;
grant select, insert (team_id), delete on public.team_invites
  to authenticated;
grant select, insert, update (name), delete on public.sites
  to authenticated;
grant select, insert, update, delete on public.plans, public.shot_points,
  public.photos, public.reports, public.report_photos
  to authenticated;

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;
alter table public.sites enable row level security;
alter table public.plans enable row level security;
alter table public.shot_points enable row level security;
alter table public.photos enable row level security;
alter table public.reports enable row level security;
alter table public.report_photos enable row level security;

create policy "members read" on public.teams
  for select to authenticated
  using (id in (select private.my_team_ids()));
create policy "owner updates" on public.teams
  for update to authenticated
  using (id in (select private.my_owned_team_ids()))
  with check (id in (select private.my_owned_team_ids()));

create policy "members read" on public.team_members
  for select to authenticated
  using (team_id in (select private.my_team_ids()));
create policy "update own name" on public.team_members
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "leave or removed by owner" on public.team_members
  for delete to authenticated
  using (
    role = 'member'
    and (user_id = (select auth.uid())
         or team_id in (select private.my_owned_team_ids()))
  );

create policy "owner manages" on public.team_invites
  for all to authenticated
  using (team_id in (select private.my_owned_team_ids()))
  with check (team_id in (select private.my_owned_team_ids()));

create policy "team only" on public.sites
  for all to authenticated
  using (team_id in (select private.my_team_ids()))
  with check (team_id in (select private.my_team_ids()));
create policy "team only" on public.plans
  for all to authenticated
  using (site_id in (select private.my_site_ids()))
  with check (site_id in (select private.my_site_ids()));
create policy "team only" on public.shot_points
  for all to authenticated
  using (site_id in (select private.my_site_ids()))
  with check (site_id in (select private.my_site_ids()));
create policy "team only" on public.photos
  for all to authenticated
  using (site_id in (select private.my_site_ids()))
  with check (site_id in (select private.my_site_ids()));
create policy "team only" on public.reports
  for all to authenticated
  using (site_id in (select private.my_site_ids()))
  with check (site_id in (select private.my_site_ids()));
create policy "team only" on public.report_photos
  for all to authenticated
  using (site_id in (select private.my_site_ids()))
  with check (site_id in (select private.my_site_ids()));

-- 画像の保存先
insert into storage.buckets (id, name, public)
values ('plans', 'plans', false), ('photos', 'photos', false);

create policy "team files" on storage.objects
  for all to authenticated
  using (
    bucket_id in ('plans', 'photos')
    and split_part(name, '/', 1)
      in (select s.id::text from private.my_site_ids() as s (id))
  )
  with check (
    bucket_id in ('plans', 'photos')
    and split_part(name, '/', 1)
      in (select s.id::text from private.my_site_ids() as s (id))
  );
```

## 8. アプリ側の確認と部屋の保存時の検証

DBでは防げないので、`shared/` のコードで確認する。

- `corners` の中身が4つの `{x, y}` で、四角形としてつぶれていないこと（Zodと `shared/geometry`）
- 撮影地点が図面の画像の範囲内にあること
- 報告書に入れる写真に撮影地点があること。未分類の写真は入れない
- 報告書に入っている写真を未分類に戻すときは、報告書からも外すこと
- 報告書の並べ替えは、変わる行を1回の `upsert` でまとめて送ること。1行ずつ送ると番号が重なって失敗する

### 部屋の範囲の検証

- 共通処理で頂点の形式と画像範囲を再確認し、自己交差、面積が0の多角形、同じ補正画像上でほかの部屋と面積が重なる範囲（包含や完全一致を含む）を拒否する。辺や頂点だけの共有は許可する
- 新規登録、通常の範囲編集、再設定は直接の書き込みも含めて同じDBトリガーで検証する。折り返し、非隣接辺の接触・交差・重なりも拒否する。一直線上の中間点は許可する
- `src/shared/geometry/polygon.ts` の `BigInt` と同じく、JSONの10進表記を基準にする。DBは `numeric` で外積と面積の2倍を計算し、辺が横切らなければ水平走査線の内部区間を分数のまま比較する。最小面積や固定の許容誤差は設けない。座標を `float8` の短い10進表記に戻すと値が変わる入力は、丸めて保存せず拒否する
- 適用時に既存の部屋の形状と、現在の補正画像での範囲・重複も調べる。不整合があれば適用を止め、既存データは自動修正しない

### 同じ図面への同時保存

- 範囲の保存は `READ COMMITTED` で行う。待機前のデータを読み続けないよう、それ以外の分離レベルでは範囲の追加・変更を拒否する。`vertices` を更新対象に含めた場合は、同じ頂点の再送でも分離レベルの確認、図面ロック、補正画像の照合と重複検証を行う
- `rooms` の行単位の `BEFORE UPDATE OF` トリガーは、`vertices`、`plan_image_path`、`site_id`、`plan_id` のいずれかを更新対象に含めたときだけ、分離レベルを確認し、対象行の `range_revision` を1増やす。同一頂点の再送や再設定でも増やし、名前だけの変更では維持する
- 文単位の `AFTER UPDATE` トリガーは部屋IDごとに更新前後の行を比較する。更新番号、現場、図面、補正画像のパス、頂点がすべて同じ行だけ範囲の検証を省略する。`WITH` 句で別々の部屋を更新するときも行ごとに判定する。保存に失敗した場合は更新番号も元に戻る
- 行ごとに形状を検証し、SQL文の全行が反映された後で対象図面を `plan_id` 順に `FOR NO KEY UPDATE` でロックする。再補正との競合に備えて画像パスと寸法を再確認する。先に共有ロックを取ってから強いロックに変更する手順は避ける
- ロック取得後に `VOLATILE` なトリガー内の別のSQL文で、同じ現場・図面・補正画像の最新の部屋を取得する。対象自身を除き、同時に書き込む別の行とも比較する。重なりがあれば一括保存全体を取り消す。名前だけの変更では範囲を再検証しない
- 再補正では図面の更新で行ロックを取得した後に、`AFTER UPDATE` トリガーで変更先のパスを参照する部屋がないか確認する。部屋の行はロックしない。再利用を検出した場合は図面の更新全体を取り消す
- 複数のSQL文で複数図面を扱うときも図面ID順に処理する。デッドロック（`40P01`）や直列化失敗（`40001`）時は、途中から続けず再取得して操作全体をやり直す

### 写真の集計（後続の実装）

- `photos.shot_point_id` から地点をたどり、同じ図面で `rooms.plan_image_path = plans.image_path` の部屋だけを使う。地点の座標で所属を判定し、地点ごとの写真枚数を足す。部屋IDを地点や写真に書き込まず、枚数もDBに保存しない。写真のない部屋は0枚
- 1部屋の内部またはその部屋だけの境界にある地点はその部屋に含める。複数の部屋の境界にある地点は「境界・要確認」、どの部屋にも入らない地点は「部屋範囲外」として別々に集計し、二重に数えない。地点のない写真は従来どおり「未分類」とする

## 9. 型の作り方

TypeScriptの型は手で書かず、DBから作る。列名は変換せず、`direction_deg` のようにDBのまま使う。

```sh
npx supabase gen types typescript --local > src/shared/types/database.ts
```

DBを変えたら作り直し、マイグレーションと同じPRに入れる。

## 10. DBの変え方

1. Issueに着手のコメントを書く（`AGENTS.md` の11章）
2. `npx supabase migration new 変更内容` で新しいファイルを作る。`main` に入ったマイグレーションは書き換えない
3. この文書を直す
4. 手元のDBで `npx supabase db reset` を実行し、最初から通ることを確認する（手元のデータは消える）
5. 型を作り直す
