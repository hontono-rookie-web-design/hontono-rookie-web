# BE7 — 2027春 D1 データベース ER 図（設計案）

> 設計レビュー用。まだ D1 migration / SQL の実装・適用は行っていません。  
> Design proposal only; no D1 migration or deployment has been executed.

## 対象と前提 / Scope

- `videos`, `forms`, `derivatives`, `articles`, `scores` の **5テーブル候補**。`forms` の D1 移行は未承認。
- **準決勝（`semifinal`）は維持**する。現行設定に存在するが、2027春の実施方式・投票フローは別途確認する。
- 予選 `prelim`、準決勝 `semifinal`、決勝 `final`、SP `sp`、歌Disc `uta_disc` を `scores.stage` で区別する案。
- **Append Disc** は追加の投票ステージではなく、予選結果に基づく Best 進出経路として `scores.best_selection_type` に表す案。優先順は `normal` → `top` → `favorite` → `random`。同一作品を重複選出しない。
- 歌Discは2026冬の参加動画を扱い、Best進出対象ではない。正式な取り込み方法は要確認。
- **`excluded_list` と公開情報は引き続き Google Sheets で管理**し、D1テーブルには含めない。
- `scores` は投票前のグループ割当と投票後の内部結果を兼ねる案。`(video_id,stage)` は1作品につき同一ステージ1グループを仮定している。

## ER diagram

```mermaid
erDiagram
    videos ||--o{ scores : "has stage results"
    forms ||--o{ scores : "stage/group (proposed)"
    videos |o--o{ derivatives : "optional original"

    videos {
        TEXT video_id PK
        TEXT title
        TEXT user_id
        TEXT user_name
        TEXT posted_at
        TEXT description
        INTEGER duration_time
        INTEGER view_count
        INTEGER like_count
        INTEGER comment_count
        INTEGER mylist_count
        TEXT video_url
        TEXT thumbnail_url
        TEXT status
        INTEGER deleted
    }

    forms {
        TEXT stage PK
        INTEGER group_id PK
        TEXT form_url
        TEXT mylist_url
        TEXT vote_starts_at
        TEXT vote_ends_at
    }

    scores {
        TEXT video_id PK,FK
        TEXT stage PK
        INTEGER group_id FK
        INTEGER rank
        REAL score
        INTEGER vote_count
        REAL average_score
        INTEGER first_place_votes
        INTEGER top_three_votes
        TEXT best_selection_type
    }

    derivatives {
        INTEGER derivative_id PK
        TEXT creator_name
        TEXT category
        TEXT posted_service
        TEXT derivative_title
        TEXT derivative_url
        TEXT derivative_img_url
        TEXT original_id FK
        TEXT stream_at
        INTEGER check
    }

    articles {
        INTEGER article_id PK
        TEXT article_title
        TEXT article_author
        TEXT posted_at
        TEXT article_url
        TEXT author_url
        TEXT eyecatch_url
        TEXT user_profile_img_url
    }
```

## 設計上の注意 / Review notes

1. `scores.(stage,group_id)` → `forms.(stage,group_id)` は **複合参照候補**。上図の `group_id FK` 表記だけで実際の SQLite 外部キーが完成するわけではない。`forms` を Sheets に残す場合は物理 FK を作らない。
2. `derivatives.original_id` は元動画との任意関係。複数原作や対象外動画があるため、FK の強制は未決定。
3. `first_place_votes` / `top_three_votes` / `best_selection_type` は予選専用案。割合は票数から計算し、同じ値を重複保存しない。Tie-break・選出枠数・Random の再現性は要確認。
4. `average_score` や `vote_count` の重複・計算可能性はレビュー時に評価する。変更前に既存集計との整合を検証する。
5. ステージ別グループ割当と順位を `scores` に統合する案は、現在の `video_list` の `*_group_id` / `*_rank` を変えるため、移行時のスクリプト改修が必要。設計承認まで実装しない。
6. `videos.status` の値、歌Discの取り込み、準決勝の進行・選出、フォーム管理先は未確定。ステージ名は設計上の内部コード案。

## 参照 / References

- [本当のルーキー祭り2027春 募集要項](https://note.com/syn523/n/n2f1b42c31227)
- `002_D1_database_design.xlsx` （チーム修正版を基に `BE7_D1_database_design_revised.xlsx` に反映）
- `2027spring/backend/config/settings.development.yml` （準決勝の stage 設定）
