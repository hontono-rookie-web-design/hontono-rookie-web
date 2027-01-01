# 本当のルーキー祭り2027春 バックエンド

Python 3.12 を使用する。以下は `2027spring/backend` で実行する。CI・公開手順は[開催期の手引き](../README.md)を参照。

## ローカルの準備とオフライン検証

```sh
python -m venv .venv
# Windows PowerShell では .\.venv\Scripts\Activate.ps1
source .venv/bin/activate
python -m pip install -r requirements.txt
```

インストール後は次の検証に認証情報・外部通信は不要。既存の集計テストは data/ 内のテスト用 JSON を使い、test/test_spring_integration.py は合成データとモックで検証する。

```sh
python -m compileall -q lib scripts test
python -m pytest -q -p no:cacheprovider
```

## 環境別設定

設定の確認だけなら lib/utils.py の read_config(AppEnv.DEVELOPMENT) または read_config(AppEnv.PRODUCTION) を使う。運用スクリプトは backend/.env を読み込む。プロセス環境変数が優先されるため環境の切替時は混在に注意する。

- .env.example を手元で .env に複製し、APP_ENV を development または production にする。config/settings.development.yml と config/settings.production.yml の名前はそれぞれ末尾が _2027spring_dev と _2027spring_pro の仮名。末尾の検証は補助的な対策であり、所有者と共有権限は別途確認する。同名ファイルが複数あると誤更新の恐れがあるため、対象アカウントから見える同名シートを一つに限定する。
- GOOGLE_APPLICATION_CREDENTIALS はサービスアカウントの JSON パス、GOOGLE_OAUTH_CREDENTIALS は対話式 OAuth クライアントの JSON パス。認証ファイルはリポジトリ外に置く。開発用アカウントに本番権限を与えない。token.development.json と token.production.json はローカル専用。認証情報や回答をログ・成果物・Git に残さない。
- TEMPLATE_FORM_ID は複製元、FORMS_FOLDER_ID は作成先の親。PRELIM_FORMS_FOLDER_ID、FINAL_FORMS_FOLDER_ID、SP_FORMS_FOLDER_ID はそれぞれ集計・グラフ用の対象フォルダ。ID から所有環境は判別できないため実行前に共有範囲、対象、テンプレート、回答制限を照合する。
- tag.rookie、tag.sp、tag.derivative、period.start_period、period.sp_start_period は未確定。開始日時はタイムゾーン付き ISO 8601 の文字列を引用符で囲む。日本時間は +09:00。note は全タグが必要だが開始日時は不要。
- ルーキー・EX の取得には start_period のみを使う。SP 取得時は両日時を読み、sp_start_period が start_period より厳密に後であることを通信前に検証する。SP の参加判定に使うのは sp_start_period のみ。開始前の SP 投稿は対象外とし、EX に振り分けない。既存の SP 行は通常の削除判定の対象になる。
- 全リソース名・対象期間・運用ルール・権限を確認し、承認された環境だけ resources_confirmed を true にする。初期値は両環境とも false。過去互換用の video_catalog 等は新規運用の入力にしない。

## 運用専用コマンド（外部通信・書き込みあり）

テストでは実行しない。事前に対象シートをバックアップし、同時更新を停止する。失敗時は部分更新を確認してから再実行する。表の各コマンドは先頭に `python -m scripts.` を付ける。PHASE は prelim、final、sp のいずれかに置き換える。

| コマンド | 処理 |
| --- | --- |
| fetch_videos --keys rookie | ニコニコ動画をタグ検索。開始前は EX、開始時刻以降はルーキー。除外・移動指定を優先 |
| fetch_videos --keys sp | SP 開始時刻以降の投稿のみ。引数なしの fetch_videos は両タグを順次処理。削除判定は対象部門に限定 |
| fetch_derivative | Forms_result の URL ごとに最後の回答を採用し、動画情報を補完。新規 check は 0 |
| fetch_note | 全タグの記事を URL で重複排除し、新しい順に note_list を入れ替える |
| vote_grouping_preliminary | ルーキーを予選に均等配分（シード 42） |
| vote_grouping_final | 予選順位が 1 位以内のルーキーを予選グループと順位から決勝に配分 |
| vote_grouping_sp | SP のみ独立配分（シード 43）。各部門とも除外・削除作品は対象外 |
| setup_forms --phase PHASE | 対話式 OAuth でグループごとにフォームを複製。再実行で重複し得る |
| vote_aggregation --phase PHASE | 対話式 OAuth で回答を読み、video_list の順位、内部 score_list、公開用結果を更新 |
| group_daily_aggregation --stage prelim | 予選のグループ別回答数を追記。final は決勝。引数なしは予選・決勝。承認・設定後のみ --stage sp で SP を明示指定 |
| plot_rank_transition --phase PHASE | 回答を読み、ローカルに非公開の順位推移画像を出力 |

### 集計と公開の境界

グループ番号は 1 始まり。対象数がグループ数未満なら再設定を運営に相談する。決勝は予選の同順位を含めて判定する。以下は秋の本番設定を引き継いだ暫定値。

| 部門 | 組数 | 順位公開 | 得点・平均公開 |
| --- | ---: | ---: | ---: |
| 予選 | 75 | 3 位まで | 1 位のみ |
| 決勝 | 12 | 全件 | 全件 |
| SP | 10 | 3 位まで | 3 位まで |

投票テンプレートは選択式グリッドを一つ持ち全行必須・回答一回制限を確認する。フォルダには対象部門の正しい組数のフォームだけを置く。集計は名前順で設定件数まで。先頭回答の曲数を基準に「曲数 − 順位 + 1」を加算し、同点は同順位で次順位を飛ばす。回答者単位の重複除去は行わない。同名曲や不完全回答の影響も事前に確認する。生回答・内部得点・順位推移は非公開。公開用結果も発表前は共有しない。各部門とも公開上限の null は無制限、正整数はその順位までを表す。

forms_list は別途整備し、stage（予選・決勝・SP）、group_id、form_url（/d/e/ 形式）、mylist_url、vote_starts_at、vote_ends_at を照合する。回答数はフォームの回答件数で、個別作品の得点とは別。予選・決勝タブの先頭列は「グループID」、後続列は取得日時（ISO 8601、JST +09:00）。重複しない正整数 ID ごとに非負整数を記録し、取得失敗は空欄、0 件は 0。一部失敗時は空欄を含む列を追記して異常終了し、後続ステージを停止する。全件失敗時は書き込まない。フロントは最新日時列を使う。失敗時にも既にシートが更新されている場合があるため、再実行前に必ず各タブの履歴を確認する。個票は記録しない。

SP は正式部門。vote_response_aggregation.publish_sp は既定で false とし、途中票数の公開処理を拒否して公開用結果の投票数欄も空欄にする。内部の集計・得点・順位と結果の公開上限には影響しない。公開承認後は SP タブ、共有範囲、公開期間を確認し、対象環境の publish_sp とフロントの src/config/voteCounts.ts の publishSpecial を合わせて変更する。公開停止時は既存の公開履歴と共有権限も確認する。

### 二次創作と除外リスト

#### 二次創作作品提出フォームの作成

1. 二次創作作品の情報を提出いただくGoogle Form（二次創作作品提出フォーム）を作成する。Note記事以外の二次創作作品は、このGoogle Formに回答いただいて情報を集め、リストを作成する。
   以下の情報を記入してもらうGoogle Formを作成する（形式は過去の二次創作作品提出フォームを参照）。
   - 二次創作者活動名
   - 分類（イラスト/歌ってみた/アレンジ/紹介配信予定/紹介配信アーカイブ/その他）
   - 配信日時（紹介配信予定のみ）
   - 投稿先サービス（ニコニコ動画/YouTube/その他）
   - 二次創作作品URL
   - 元作品URL
   - タイトル
   - 画像URL

1. 作成した二次創作作品提出フォームの回答を「二次創作作品提出フォーム回答リスト」スプレッドシートのフォーム回答結果シート「Forms_result」にリンクさせる。

### 開催中処理

#### 除外動画の設定

1. 参加タグがついた動画の中で事情があり作品動画リストから除外する必要がある動画を、参加作品動画の除外リストに記載する。

   対象環境の除外リスト内の`excluded_list`シートに以下のように記載する。
   - 期間外投稿動画、インスト動画などをリストから除外する場合
     | video_id | move_to |
     | --- | --- |
     | 除外する動画ID | (空欄) |
   - exステージ投稿期間より後（ルーキー作品投稿期間）に投稿された動画をexステージ参加動画に移動させる場合
     | video_id | move_to |
     | --- | --- |
     | 移動させる動画ID | ex |
   - ルーキー作品投稿期間より前（exステージ投稿期間）に投稿された動画をルーキー参加動画に移動させる場合
     | video_id | move_to |
     | --- | --- |
     | 移動させる動画ID | ルーキー |
   - 「reason」欄はメモ用なので、備考がある場合は記載する。「動画ID」はsmなどから始まる番号。

#### 二次創作作品の確認

1. 二次創作作品の情報が、対象環境の二次創作リスト内のシート「derivative_list」に二次創作情報が追加されていくので、Webへの掲載可否を判断し、掲載して良いものは「check」の欄の数値を1に変更する。

公開用の `SPREADSHEET_ID_DERIVATIVE` には、承認済み（`check=1`）かつ未削除の行と公開可能な列だけを転記した別のスプレッドシートを指定する。先頭シートに `check` 列も残す。OpenSheet の元データは画面上の絞り込みでは保護できないため、フォーム回答や審査用シートは共有しない。同じ URL の再投稿では承認状態が引き継がれるため、変更内容を再確認する。

1. 二次創作確認用シートで、欠損のある内容や間違っている内容があれば記入・訂正を行う。
