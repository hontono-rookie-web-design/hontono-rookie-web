# 本当のルーキー祭り2027春 開発・運用ガイド

この開催期の設定と手順を優先する。[フロントエンドの既存資料](frontend/README.md)には旧開催期の例もある。日程・外部リソース・公開条件は未確定。本番データを開発に流用しない。

## 開発

- frontend/src/app はページ、src/components は UI、src/config は表示条件、src/lib はシートの読み込みと変換、public は静的素材。Vite・Vinext・Cloudflare の設定は frontend 直下にある。
- backend/config は環境別 YAML、lib は共通処理、scripts は運用入口、test は pytest、data のテスト用 JSON は集計検証用。[Python 3.12 のセットアップ、検証、運用手順](backend/README.md)を参照。
- リポジトリ直下の .github/workflows/frontend_check.yml が共通 CI。workflow-templates は GitHub Actions の実行対象外。

### フロントエンド（Node.js 24）

frontend 内で npm ci を実行し、npm run dev で localhost:3000 を開く。検証は npm run lint、npm run typecheck、npm run build。必要な場合のみ .env.development.example を .env.development に複製して開発専用の値を設定する。本番用のキー一覧は .env.production.example を参照する。実ファイルはコミットしない。

- EVENT_PHASE は before / extra / rookie / prelim / prelim_counting / final / final_counting / after。
- EVENT_PHASE_SP は独立して before / submission / voting / counting / after。通常の CI は両方 before、シート ID なしで成立する。
- SPREADSHEET_ID_VIDEOS、SPREADSHEET_ID_VOTEFORM、SPREADSHEET_ID_VOTECOUNTS、SPREADSHEET_ID_DERIVATIVE、SPREADSHEET_ID_NOTES はサーバー側で使う公開用データの ID。バックエンドのシート名と ID は別途対応付ける。NEXT_PUBLIC_SITE_URL と NEXT_PUBLIC_GOOGLE_ANALYTICS_ID は公開値。
- 動画の status はルーキー・EX・SP。各部門の正整数のグループ番号を静的ルートに使う。フォーム一覧は手動で URL・期間・グループの整合を確認する。二次創作のフロント側は check を判定しないため、必ず承認済みの行だけを渡す。紹介配信予定などの分類名を src/config/config.ts に合わせる。非公開の回答シートを直接指定しない。
- 投票数は本戦 prelim 中の予選、final 中の決勝だけ公開する。集計中・結果発表後は非公開。SP は src/config/voteCounts.ts とバックエンドの両方で公開停止中。
- 参加表明カードは開発利用承認済みの public/participation-card/template-utaite.png を使用する。正式版は Phase 7 で素材を配置し、src/config/participationCard.ts の参照・寸法・文字位置を合わせて実画像を書き出す。

## CI と運用テンプレート

共通 Frontend Check は main 向け PR でパスによる起動制限を設けず、変更された開催期の frontend を各ジョブ内で抽出する。Frontend ESLint、Frontend Type Check、Frontend Build は独立実行。対象なしなら各ジョブが正常終了する。各ジョブで Node 24、npm ci、対応する検証コマンドを使う。リポジトリ権限は contents: read、シークレット不要。必須チェックの指定は管理者がルールセットで照合する。

[開発用の更新テンプレート](workflow-templates/2027spring_backend_development.yml)は無効。手動で動画（ルーキーと EX／SP／両方）、二次創作、note、各部門のグループ分け、回答数（予選／決勝／両方）から一つ選ぶ。全処理が開発用シートを書き換え得る。対話式 OAuth が必要なフォーム作成と得点集計は承認済み端末でのみ行う。定期実行、本番更新、自動デプロイは設定していない。

1. 管理者が main の保護、実行者、承認者、ロールバック、タイムアウト時の部分更新確認手順を決める。GitHub Environment 2027spring-development は main のみに限定し、必須レビューと自己承認禁止を設定する。
2. 開発用シートと権限の分離を確認し、この Environment だけに SPRING_DEV_SERVICE_ACCOUNT_JSON を登録する。リポジトリ共通の同名シークレットは使わない。必要な API と開発用ファイルのみ許可する。APP_ENV は development 固定。認証ファイルは runner の一時領域だけで使う。
3. 開発 YAML の確認後、承認を得た別の変更でテンプレートを .github/workflows/ に移す。既定ブランチへの反映後、main で対象処理を明示し確認欄を選択する。30 分以内の完了を検証する。書き込みは共通の排他グループを使い、進行中の処理は取り消さない。ローカルとの同時実行も避ける。本番は別途設計・承認が必要。

## 配信候補と更新手順

秋は GitHub Actions によるデプロイ・プレビュー・削除、冬は Vinext の deploy / upload スクリプトがあり、監査対象の冬の Actions に配信定義はない。春は Cloudflare の Git 連携か、保護された Actions で Vinext を使うかを管理者が決める。二重配信を避ける。Actions 案では専用環境の CLOUDFLARE_API_TOKEN と CLOUDFLARE_ACCOUNT_ID、Git 連携案では Cloudflare 側のリポジトリ権限を確認する。いずれもビルド時と Worker の環境値を照合し、プレビューを本番から分離する。

cloudflare.config.ts の Worker 名 2027spring は仮。vinext/server/fetch-handler、互換日 2026-12-02、global_fetch_strictly_public、プレビュー URL、ASSETS、ログ・トレースを維持する。ドメイン、ルート、権限、監視・ログ保持、公開承認、切り戻し先を確認するまで配信しない。

フェーズ・フォーム・作品・順位・投票数の更新時は、公開範囲を確認して再ビルドし、プレビュー確認後に再配信する。古い HTML、関連データ、クライアント側遷移に残る内容を確認し、必要なら該当 CDN キャッシュを無効化する。公開停止時も同様。/submissions/vote/counts は force-static で /submissions/:path* の no-store 対象。no-store や CDN の stale-while-revalidate だけでは静的 HTML は再生成されない。実環境のヘッダー、直アクセス、画面遷移の両方を確認する。

## Phase 7 の確認項目

- [ ] 日程、投稿境界、ハッシュタグ、参加条件、組数、決勝進出条件、順位・得点公開範囲、SP 投票数の扱いを運営と確定する。
- [ ] シート名・ID、共有権限、フォームテンプレート・URL、Drive フォルダ、スポンサー、ロゴ、OGP、正式配色、参加表明カードを確定する。
- [ ] 開発用データで本戦と SP の各状態を組み合わせ、一覧・検索・並べ替え、投票グループ、順位・投票数の公開開始と終了、非公開データの混入がないことを確認する。
- [ ] 正式カードの画像保存、デスクトップ・モバイル、明暗テーマ、バックエンド更新から SSG までを確認する。
- [ ] PR の CI、保護環境、手動実行の承認、プレビュー、キャッシュヘッダー、再配信・無効化・切り戻しを確認する。
