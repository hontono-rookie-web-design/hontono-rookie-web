## 予選の集計機能
## Vote Aggregation for Preliminary

import argparse
import os

from googleapiclient import discovery
from lib import sheet_client, utils, vote_grouping
from lib.vote_aggregation import aggregate_votes
from oauth2client import client, file, tools

# Phase: prelim, final, sp

PHASE_CONFIG = {
    "prelim": {
        "forms_env": "PRELIM_FORMS_FOLDER_ID",
        "aggregation_config": "prelim_aggregation",
        "public_score_config": "public_prelim_score_list",
        "score_sheet": "preliminary_sheet",
        "group_id": "prelim_group_id",
        "rank": "prelim_rank",
        "score": "prelim_score",
        "vote_count": "prelim_vote_count",
        "average_score": "prelim_average_score",
    },
    "final": {
        "forms_env": "FINAL_FORMS_FOLDER_ID",
        "aggregation_config": "final_aggregation",
        "public_score_config": "public_final_score_list",
        "score_sheet": "final_sheet",
        "group_id": "final_group_id",
        "rank": "final_rank",
        "score": "final_score",
        "vote_count": "final_vote_count",
        "average_score": "final_average_score",
    },
    "sp": {
        "forms_env": "SP_FORMS_FOLDER_ID",
        "aggregation_config": "sp_aggregation",
        "public_score_config": "public_sp_score_list",
        "score_sheet": "sp_sheet",
        "group_id": "sp_group_id",
        "rank": "sp_rank",
        "score": "sp_score",
        "vote_count": "sp_vote_count",
        "average_score": "sp_average_score",
    },
}


def parse_args():
    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--phase",
        choices=["prelim", "final", "sp"],
        required=True,
    )

    return parser.parse_args()


# Initialize OAuth credentials for Google Forms API.
# Google Forms APIのOAuth認証情報を初期化します。


def initialize_oauth_credentials():

    oauth_credentials_path = os.environ["GOOGLE_OAUTH_CREDENTIALS"]

    SCOPES = [
        "https://www.googleapis.com/auth/forms.responses.readonly",
        "https://www.googleapis.com/auth/drive",
    ]

    store = file.Storage(f"token.{os.environ['APP_ENV']}.json")

    creds = store.get()

    if not creds or creds.invalid:
        flow = client.flow_from_clientsecrets(
            oauth_credentials_path,
            SCOPES,
        )

        creds = tools.run_flow(
            flow,
            store,
        )

    return creds


# Get all Google Forms in the folder.
# フォルダ内のすべてのGoogleフォームを取得します。


def get_forms_in_folder(creds, folder_id):

    drive_service = discovery.build(
        "drive",
        "v3",
        credentials=creds,
    )

    return collect_pages(
        drive_service.files(), "files",
        q=f"'{folder_id}' in parents and mimeType='application/vnd.google-apps.form' and trashed=false",
        fields="nextPageToken,incompleteSearch,files(id,name)",
    )


def collect_pages(resource, key, **params):
    """次ページの回答も同じ順序で集計対象に含める。"""
    items = []
    token = None
    seen = set()
    while True:
        page = resource.list(pageToken=token, **params).execute()
        # 欠落した配列を「回答ゼロ」とみなして既存結果を消さない。
        if "error" in page or page.get("incompleteSearch") or not isinstance(page.get(key), list):
            raise ValueError(f"{key} の取得結果が不完全です")
        items.extend(page[key])
        if "nextPageToken" not in page:
            return items
        token = page["nextPageToken"]
        if not isinstance(token, str) or not token.strip() or token in seen:
            raise ValueError("ページトークンが不正です")
        seen.add(token)


def fetch_form_responses(form_service, form_id):
    return collect_pages(form_service.forms().responses(), "responses", formId=form_id)


# Create question_id -> song_name map.
# Convert Google Form question IDs into song names.
# Googleフォームの質問IDを曲名に変換します。


def get_question_map(
    form_service,
    form_id,
):

    form = form_service.forms().get(formId=form_id).execute()

    question_map = {}

    for item in form["items"]:

        if "questionGroupItem" not in item:
            continue

        for question in item["questionGroupItem"]["questions"]:

            question_id = question["questionId"]

            title = question["rowQuestion"]["title"]

            if not question_id or question_id in question_map:
                raise ValueError("設問 ID が不正です")
            question_map[question_id] = title

    return question_map


# Convert Google Forms API responses into aggregate_votes format.
# Google Forms APIのレスポンスをaggregate_votes形式に変換します。


def convert_form_responses(
    responses,
    question_map,
):

    valid_choices = {f"{i}位" for i in range(1, len(question_map) + 1)}
    converted = []

    for response in responses:

        # setup_forms の投票グリッドは全曲必須。欠けた回答で再集計しない。
        answers = response.get("answers")
        if not isinstance(answers, dict) or not question_map.keys() <= answers.keys():
            raise ValueError("必須の投票回答が不足しています")
        vote = {}
        for question_id, song_name in question_map.items():
            choices = answers[question_id]["textAnswers"]["answers"]
            if len(choices) != 1 or choices[0]["value"] not in valid_choices:
                raise ValueError("投票の選択肢が不正です")
            vote[song_name] = choices[0]["value"]

        converted.append(vote)

    return converted


def rank_rows(video_data, ranking, phase):
    """動画一覧の行順に対象部門の順位を並べ、今回順位のない行を空欄にする。"""
    column = PHASE_CONFIG[phase]["rank"]
    ranks = {row["動画ID"]: row["順位"] for row in ranking}
    return [{column: ranks.get(video["video_id"], "")} for video in video_data]


def score_rows(ranking, video_data, phase):
    phase_config = PHASE_CONFIG[phase]

    group_id_column = phase_config["group_id"]
    score_column = phase_config["score"]
    vote_count_column = phase_config["vote_count"]
    average_score_column = phase_config["average_score"]

    video_by_id = {
        str(video.get("video_id", "")).strip(): video for video in video_data
    }

    score_data = []

    for row in ranking:

        video_id = str(row.get("動画ID", "")).strip()

        if not video_id:
            continue

        video = video_by_id.get(video_id, {})

        score_data.append(
            {
                "video_id": video_id,
                group_id_column: video.get(group_id_column, ""),
                score_column: row["得点"],
                vote_count_column: row["投票数"],
                average_score_column: row["平均得点"],
            }
        )

    # Sort as increasing
    # グループ番号を数値として昇順に並べる（未設定のものは最後）
    score_data.sort(
        key=lambda row: (
            not str(row.get(group_id_column, "")).strip().isdigit(),
            (
                int(row[group_id_column])
                if str(row.get(group_id_column, "")).strip().isdigit()
                else 0
            ),
        )
    )

    return score_data


PUBLIC_HEADERS = [
    "Disc番号", "グループ曲数", "投票数", "順位", "スコア", "平均スコア",
    "動画ID", "タイトル", "投稿者名",
]


def public_score_rows(ranking, video_data, config, phase):
    phase_config = PHASE_CONFIG[phase]
    group_id_column = phase_config["group_id"]
    aggregation_config = phase_config["aggregation_config"]

    public_rank_limit = config[aggregation_config]["public_rank_limit"]
    public_score_limit = config[aggregation_config]["public_score_limit"]

    video_by_id = {
        str(video.get("video_id", "")).strip(): video for video in video_data
    }

    show_counts = phase != "sp" or utils.publish_sp_counts(config)
    public_data = []

    for row in ranking:

        rank = row.get("順位")
        video_id = str(row.get("動画ID", "")).strip()

        if (
            not video_id
            or type(rank) is not int
            or not 1 <= rank < 2**53
            or (public_rank_limit is not None and rank > public_rank_limit)
        ):
            continue

        video = video_by_id.get(video_id, {})

        show_score = public_score_limit is None or rank <= public_score_limit
        score = row["得点"] if show_score else "-"
        average_score = row["平均得点"] if show_score else "-"

        public_data.append(
            {
                "Disc番号": video.get(group_id_column, ""),
                "グループ曲数": row.get("グループ曲数", ""),
                "投票数": row.get("投票数", "") if show_counts else "",
                "順位": rank,
                "スコア": score,
                "平均スコア": average_score,
                "動画ID": video_id,
                "タイトル": video.get("title", ""),
                "投稿者名": video.get("user_name", ""),
            }
        )

    public_data.sort(
        key=lambda item: (
            int(str(item["Disc番号"]).strip()),
            int(item["順位"]),
        )
    )

    return public_data


def collect_stage_rankings(service, forms, videos, config, phase):
    """全組のフォーム・出題対象・回答を検証できた場合だけ置換可能とする。"""
    stage = PHASE_CONFIG[phase]
    count = config[stage["aggregation_config"]]["number_of_groups"]
    prefix = config["vote_form"][phase]["title"]
    groups = {f"{prefix}{i}": set() for i in range(1, count + 1)}
    by_name = {form["name"]: form["id"] for form in forms}
    if (
        not groups or by_name.keys() != groups.keys() or len(forms) != count
        or any(not isinstance(fid, str) or not fid.strip() for fid in by_name.values())
        or len(set(by_name.values())) != count
    ):
        raise ValueError("対象部門のフォームが不足、重複、または設定外です")

    ids = [row["video_id"] for row in videos]
    if any(not isinstance(v, str) or not v or v != v.strip() for v in ids) or len(set(ids)) != len(ids):
        raise ValueError("動画 ID が不正または重複しています")
    status = config["status"]["sp" if phase == "sp" else "rookie"]
    for row in vote_grouping.select_eligible_videos(videos, status):
        group = row[stage["group_id"]]
        if group == "":
            continue
        name = f"{prefix}{group}"
        if name not in groups:
            raise ValueError("グループ番号が設定範囲外です")
        groups[name].add(row["video_id"])

    rankings = []
    for name, expected in groups.items():
        questions = get_question_map(service, by_name[name])
        question_ids = {title.rsplit("_", 1)[-1] for title in questions.values() if "_" in title}
        if not expected or question_ids != expected or len(questions) != len(expected):
            raise ValueError(f"{name} の出題対象が動画一覧と一致しません")
        responses = fetch_form_responses(service, by_name[name])
        if not responses:
            continue
        votes = convert_form_responses(responses, questions)
        result = aggregate_votes(votes)
        # 同名曲の合算などで一部の動画が欠落した場合も公開しない。
        if len(result) != len(expected) or {r["動画ID"] for r in result} != expected:
            raise ValueError(f"{name} の集計結果が不完全です")
        for row in result:
            rank = row["順位"]
            if type(rank) is not int or not 1 <= rank <= len(expected):
                raise ValueError("集計順位が不正です")
        rankings.extend(result)
    return rankings


def aggregate_stage(service, forms, video_sheet, config, phase):
    stage = PHASE_CONFIG[phase]
    videos = sheet_client.fetch_sheet_data(video_sheet)
    ranking = collect_stage_rankings(service, forms, videos, config, phase)

    # 各出力先の見出し・置換範囲をすべて確認してから書き込みを開始する。
    sheets = config["spreadsheets"]
    internal = sheets["score_list"]
    public = sheets[stage["public_score_config"]]
    score_sheet = sheet_client.connect_sheet_from_env(
        internal["name"], internal[stage["score_sheet"]]
    )
    public_sheet = sheet_client.connect_sheet_from_env(public["name"], public["sheet"])
    headers = [
        "video_id", stage["group_id"], stage["score"], stage["vote_count"], stage["average_score"]
    ]
    scores = sheet_client.replacement_rows(score_sheet, headers, score_rows(ranking, videos, phase))
    published = sheet_client.replacement_rows(
        public_sheet, PUBLIC_HEADERS, public_score_rows(ranking, videos, config, phase)
    )
    if sheet_client.fetch_sheet_data(video_sheet) != videos:
        raise ValueError("集計中に動画一覧が変更されました")
    sheet_client.update_sheet_columns(
        video_sheet, rank_rows(videos, ranking, phase), [stage["rank"]]
    )
    sheet_client.update_sheet_rows(score_sheet, scores)
    sheet_client.update_sheet_rows(public_sheet, published)


def main():

    args = parse_args()

    phase = args.phase
    phase_config = PHASE_CONFIG[phase]

    config = utils.load_config(oauth=True, required_ids=[phase_config["forms_env"]])

    print(f"Aggregation phase: {phase}")

    # Initialize OAuth
    # OAuthを初期化する

    creds = initialize_oauth_credentials()

    # Get forms from the folder
    # フォルダーからフォームを取得する

    form_service = discovery.build(
        "forms",
        "v1",
        credentials=creds,
    )

    forms_folder_id = os.getenv(phase_config["forms_env"])

    if not forms_folder_id:
        print(f"{phase_config['forms_env']} is not set.")
        return

    forms = get_forms_in_folder(
        creds,
        forms_folder_id,
    )

    sheet_config = config["spreadsheets"]["video_list"]
    video_sheet = sheet_client.connect_sheet_from_env(sheet_config["name"], sheet_config["sheet"])
    aggregate_stage(form_service, forms, video_sheet, config, phase)


if __name__ == "__main__":
    main()
