from collections import Counter
from datetime import datetime
from unittest.mock import Mock, patch

import pandas as pd
import pytest

from lib import niconico, sheet_client, utils, vote_grouping as groups
from scripts import fetch_derivative, fetch_note, fetch_videos, vote_aggregation as votes
from scripts import group_daily_aggregation as counts

STAMP = "2000-01-02T00:00:00+09:00"


@pytest.mark.parametrize("env", list(utils.AppEnv))
def test_settings(env):
    config = utils.read_config(env)
    with pytest.raises(ValueError, match="resources_confirmed"):
        utils.validate_config(config, env)
    config["resources_confirmed"] = True
    utils.validate_config(config, env)
    assert [config[f"{p}_aggregation"]["number_of_groups"] for p in ("prelim", "final", "sp")] == [75, 12, 10]
    with pytest.raises(ValueError, match="tag"):
        utils.validate_config(config, env, tags=["rookie"])
    with pytest.raises(ValueError, match="start_period"):
        utils.validate_config(config, env, require_start=True)
    config["spreadsheets"]["video_list"]["name"] = "video_list_2027spring_pro" if env == "development" else "video_list_2027spring_dev"
    with pytest.raises(ValueError, match="video_list"):
        utils.validate_config(config, env)


@patch.object(utils, "load_dotenv")
def test_before_authentication(dotenv, monkeypatch):
    monkeypatch.setenv("APP_ENV", "other")
    with pytest.raises(ValueError, match="APP_ENV"):
        utils.load_config()
    monkeypatch.setenv("APP_ENV", "development")
    config = utils.read_config(utils.AppEnv.DEVELOPMENT)
    config["resources_confirmed"] = True
    monkeypatch.setattr(utils, "read_config", lambda env: config)
    for key in ("TEMPLATE_FORM_ID", "GOOGLE_APPLICATION_CREDENTIALS"):
        monkeypatch.setenv(key, "<placeholder>")
    with pytest.raises(ValueError, match="TEMPLATE_FORM_ID"):
        utils.load_config(required_ids=["TEMPLATE_FORM_ID"])
    with pytest.raises(ValueError, match="GOOGLE_APPLICATION_CREDENTIALS"):
        utils.load_config()


@patch.object(niconico.requests, "get")
def test_video_pages(get):
    get.return_value.json.side_effect = [{"data": [{"contentId": "a", "title": "&amp;"}]}, {"data": []}]
    assert niconico.fetch_all_videos("test", 1)[0]["title"] == "&"
    assert get.call_args.kwargs["params"]["_offset"] == 1
    get.return_value.json.side_effect = [{"data": [{"contentId": "a"}]}] * 2
    with pytest.raises(ValueError):
        niconico.fetch_all_videos("test")


@patch.object(fetch_videos.sheet_client, "fetch_sheet_data")
def test_status_boundary(fetch):
    fetch.return_value = [{"video_id": "c", "move_to": "EX"}, {"video_id": "d"}]
    rows = [{"contentId": k, "startTime": STAMP} for k in "abcd"]
    rows[0]["startTime"] = "2000-01-01T23:59:59+09:00"
    result = fetch_videos.classify_videos(rows, None, "ルーキー", "EX", datetime.fromisoformat(STAMP))
    assert [v["status"] for v in result] == ["EX", "ルーキー", "EX", "ルーキー"]
    assert result[-1]["excluded"]



@patch.object(fetch_note.time, "sleep")
@patch.object(fetch_note.requests, "get")
def test_note_failure(get, sleep):
    get.side_effect = fetch_note.requests.Timeout()
    with pytest.raises(RuntimeError):
        fetch_note.get_note_count("test")
    assert get.call_count == 6


def test_derivative():
    rows = [{"二次創作作品URL": "test", "分類": k} for k in ("a", "b")]
    assert fetch_derivative.deduplicate_by_url(rows) == rows[-1:]


@pytest.mark.parametrize("size,count", [(1, 1), (421, 75), (53, 10)])
def test_groups(size, count):
    rows = [{"video_id": str(i)} for i in range(size)]
    result = groups.create_group_assignments(rows, count, 42)
    assert result == groups.create_group_assignments(rows, count, 42)
    sizes = Counter(result.values())
    assert set(sizes) == set(range(1, count + 1))
    assert max(sizes.values()) - min(sizes.values()) <= 1


@pytest.mark.parametrize("ids,count", [([], 1), (["a"], 2), (["a", "a"], 1), ([""], 1), (["a"], 0)])
def test_bad_groups(ids, count):
    with pytest.raises(ValueError):
        groups.create_group_assignments([{"video_id": k} for k in ids], count)


def test_final_and_sp():
    rows = [dict(video_id=str(i), status="ルーキー", prelim_rank=i, prelim_group_id=13) for i in range(3)]
    rows.extend([dict(rows[1], status="SP", video_id="s"), dict(rows[1], excluded=True),
                 dict(rows[1], deleted=True), dict(rows[1], status="EX")])
    final = groups.select_eligible_videos(rows, "ルーキー", "prelim_rank", 1)
    assert groups.create_final_group_assignments(final, 12) == {"1": 1}
    sp = groups.select_eligible_videos(rows, "SP")
    assert groups.create_group_assignments(sp, 1, 43) == {"s": 1}
    with pytest.raises(ValueError):
        groups.create_final_group_assignments([dict(rows[1], prelim_group_id=0)], 12)


def test_counts():
    old = [["グループID", "2000-01-01T00:00:00+09:00"], ["2"], ["3", "7"]]
    result = counts.add_response_count_column(old, {"1": 0, "2": 1}, STAMP)
    assert result == [old[0] + [STAMP], ["1", "", "0"], ["2", "", "1"], ["3", "7", ""]]
    with pytest.raises(ValueError):
        counts.add_response_count_column(old + [["2"]], {}, STAMP)
    with pytest.raises(ValueError):
        counts.process_stage("sp", {}, None, None, None)
    frame = pd.DataFrame([dict(group_id="1", stage="予選", form_url="/d/e/a")] * 2)
    with pytest.raises(ValueError):
        counts.select_stage_group_form_urls(frame, "予選")


@pytest.mark.parametrize("bad", [{"0": 1}, {"01": 1}, {"1": -1}, {"1": 1.5}, {"2": True}])
def test_bad_counts(bad):
    with pytest.raises(ValueError):
        counts.add_response_count_column([], bad, STAMP)


def test_paging():
    service = Mock()
    pages = [{"responses": [{}], "nextPageToken": "more"}, {"responses": [{}]}]
    execute = service.forms().responses().list().execute
    execute.side_effect = pages
    assert votes.fetch_form_responses(service, "test") == [{}, {}]
    execute.side_effect = pages
    assert counts.count_form_responses(service, "test") == 2


@pytest.mark.parametrize("phase,shown,scores", [("prelim", 3, 1), ("final", 4, 4), ("sp", 3, 3)])
def test_public_limits(phase, shown, scores):
    config = utils.read_config(utils.AppEnv.PRODUCTION)
    ranking = [{"動画ID": str(i), "順位": i, "投票数": 8, "得点": 9, "平均得点": 1.125} for i in range(1, 5)]
    videos = [{"video_id": str(i), f"{phase}_group_id": 1} for i in range(1, 5)]
    with patch.object(votes, "sheet_client") as client:
        votes.update_public_score(ranking, videos, config, phase)
    rows = client.update_sheet.call_args.args[1]
    assert len(rows) == shown
    assert sum(row["スコア"] != "-" for row in rows) == scores
    assert all(row["投票数"] == ("" if phase == "sp" else 8) for row in rows)


@patch.object(sheet_client, "Credentials")
@patch.object(sheet_client.gspread, "authorize")
def test_sheet_error_does_not_create_tab(authorize, credentials):
    book = authorize.return_value.open.return_value
    book.worksheet.side_effect = PermissionError()
    with pytest.raises(PermissionError):
        sheet_client.connect_sheet("fixture", "book", "tab")
    book.add_worksheet.assert_not_called()


@patch.object(counts, "connect_sheet")
@patch.object(counts, "collect_group_response_counts")
@patch.object(counts, "sheet_client")
def test_partial_counts_and_total_failure(client, collect, connect):
    config = utils.read_config(utils.AppEnv.DEVELOPMENT)
    client.fetch_sheet_data.return_value = [
        dict(stage="予選", group_id=str(i), form_url=f"/d/e/test{i}") for i in [1, 2]
    ]
    client.fetch_sheet_values.return_value = []
    collect.return_value = {"1": "ERROR", "2": "ERROR"}
    with pytest.raises(RuntimeError, match="中止"):
        counts.process_stage("prelim", config, None, None, None)
    client.update_sheet_rows.assert_not_called()
    collect.return_value = {"1": 0, "2": "ERROR"}
    with pytest.raises(RuntimeError, match="空欄"):
        counts.process_stage("prelim", config, None, None, None)
    rows = client.update_sheet_rows.call_args.args[1]
    assert rows[0][1].endswith("+09:00")
    assert rows[1:] == [["1", "0"], ["2", ""]]


def test_single_candidate_must_match_public_id():
    drive, forms = Mock(), Mock()
    drive.files().list().execute.return_value = {"files": [{"id": "test"}]}
    forms.forms().get().execute.return_value = {"responderUri": "/d/e/different"}
    with pytest.raises(ValueError):
        counts.resolve_form_id(drive, forms, "test", "expected")


@pytest.fixture
def confirmed():
    config = utils.read_config(utils.AppEnv.DEVELOPMENT)
    config["resources_confirmed"] = True
    config["tag"].update(rookie="test-main", sp="test-sp")
    config["period"]["start_period"] = STAMP
    return config


@pytest.mark.parametrize("key,expected", [
    ("rookie", ["EX", "ルーキー", "ルーキー"]),
    ("sp", ["SP", "SP"]),
])
def test_submission_boundaries(confirmed, key, expected, monkeypatch):
    confirmed["period"]["sp_start_period"] = "2000-01-03T00:00:00+09:00"
    day = 1 if key == "rookie" else 2
    rows = [
        {"contentId": str(i), "startTime": f"2000-01-0{day}T{time}Z"}
        for i, time in enumerate(["14:59:59", "15:00:00", "15:00:01"])
    ]
    monkeypatch.setattr("sys.argv", ["fetch_videos", "--keys", key])
    with patch.object(utils, "load_config", return_value=confirmed), \
            patch.object(fetch_videos, "connect_sheet"), \
            patch.object(fetch_videos, "fetch_video", return_value=rows), \
            patch.object(fetch_videos, "build_row", side_effect=lambda row: row), \
            patch.object(fetch_videos, "sheet_client") as client:
        client.fetch_sheet_data.return_value = [{"video_id": "2"}]
        fetch_videos.main()
        result = client.upsert_sheet.call_args.args[1]
    assert [row["status"] for row in result] == expected
    assert [row["contentId"] for row in result][-2:] == ["1", "2"]
    assert result[-1]["excluded"] and not result[-2]["excluded"]


@pytest.mark.parametrize("value", [
    None, "invalid", "2000-01-03T00:00:00",
    "2000-01-01T14:59:59Z", "2000-01-01T15:00:00Z",
])
@pytest.mark.parametrize("args", [[], ["--keys", "sp"]])
def test_sp_invalid_before_api(confirmed, value, args, monkeypatch):
    confirmed["period"]["sp_start_period"] = value
    monkeypatch.setattr("sys.argv", ["fetch_videos", *args])
    monkeypatch.setenv("APP_ENV", "development")
    with patch.object(utils, "load_dotenv"), patch.object(utils, "read_config", return_value=confirmed), \
            patch.object(fetch_videos, "connect_sheet") as connect, \
            patch.object(fetch_videos, "fetch_video") as search:
        with pytest.raises(ValueError, match="sp_start_period"):
            fetch_videos.main()
        connect.assert_not_called()
        search.assert_not_called()


def test_only_sp_requires_both_dates(confirmed):
    env = utils.AppEnv.DEVELOPMENT
    utils.validate_config(confirmed, env, require_start=True)
    confirmed["period"]["sp_start_period"] = "2000-01-01T15:00:01Z"
    utils.validate_config(confirmed, env, require_sp_start=True)
    confirmed["period"]["start_period"] = "2000-01-01T00:00:00"
    with pytest.raises(ValueError, match="start_period"):
        utils.validate_config(confirmed, env, require_sp_start=True)


@pytest.mark.parametrize("phase", ["prelim", "final", "sp"])
@pytest.mark.parametrize("field", ["public_rank_limit", "public_score_limit"])
def test_cutoffs(confirmed, phase, field):
    settings = confirmed[f"{phase}_aggregation"]
    settings[field] = None
    utils.validate_config(confirmed, utils.AppEnv.DEVELOPMENT)
    for invalid in (-1, 0, False, True, "1", 1.5):
        settings[field] = invalid
        with pytest.raises(ValueError, match=field):
            utils.validate_config(confirmed, utils.AppEnv.DEVELOPMENT)


@pytest.mark.parametrize("enabled", [False, True])
def test_sp_publication(confirmed, enabled):
    assert not utils.publish_sp_counts(confirmed)
    confirmed["vote_response_aggregation"]["publish_sp"] = enabled
    ranking = [{"動画ID": "s", "得点": 6, "平均得点": 3, "投票数": 2, "順位": 1}]
    videos = [{"video_id": "s", "sp_group_id": 1}]
    with patch.object(votes, "sheet_client") as client:
        votes.update_score(ranking, videos, confirmed, "sp")
        internal = client.update_sheet.call_args.args[1][0]
        assert internal["sp_vote_count"] == 2 and internal["sp_score"] == 6
        votes.update_public_score(ranking, videos, confirmed, "sp")
        public = client.update_sheet.call_args.args[1][0]
        assert public["順位"] == 1 and public["スコア"] == 6
        assert public["投票数"] == (2 if enabled else "")

    with patch.object(counts, "connect_sheet") as connect, patch.object(counts, "sheet_client") as client, \
            patch.object(counts, "collect_group_response_counts", return_value={"1": 2}):
        client.fetch_sheet_data.return_value = [dict(stage="SP", group_id="1", form_url="/d/e/test")]
        client.fetch_sheet_values.return_value = []
        if enabled:
            counts.process_stage("sp", confirmed, None, None, None)
            assert client.update_sheet_rows.call_args.args[1][1] == ["1", "2"]
        else:
            with pytest.raises(ValueError, match="SP"):
                counts.process_stage("sp", confirmed, None, None, None)
            connect.assert_not_called()


def test_invalid_publication_flag(confirmed):
    confirmed["vote_response_aggregation"]["publish_sp"] = "false"
    with pytest.raises(ValueError, match="publish_sp"):
        utils.validate_config(confirmed, utils.AppEnv.DEVELOPMENT)


@pytest.mark.parametrize("env", list(utils.AppEnv))
def test_sp_start_field(env):
    assert "sp_start_period" in utils.read_config(env)["period"]


@pytest.mark.parametrize("order", [("rookie", "sp"), ("sp", "rookie")])
def test_sp_overlapping_searches(order):
    """シートの入出力だけを模擬し、実際の分類・行生成・更新処理を通す。"""
    sheet = Mock()
    exclusions = Mock()
    exclusions.get_all_records.return_value = []
    records = []

    def save(values, **kwargs):
        records[:] = [dict(zip(values[0], row)) for row in values[1:]]

    sheet.get_all_records.side_effect = lambda: records
    sheet.update.side_effect = save
    starts = {"rookie": datetime.fromisoformat(STAMP),
              "sp": datetime.fromisoformat("2000-01-03T00:00:00+09:00")}
    times = {
        "ex": "2000-01-01T14:59:59Z",
        "rookie": "2000-01-01T15:00:00Z",
        "early": "2000-01-02T14:59:59Z",
        "both": "2000-01-02T15:00:00Z",
        "late": "2000-01-02T15:00:01Z",
    }

    def search(tag):
        ids = ["ex", "rookie", "both"] if tag == "rookie" else times
        return [
            dict(contentId=key, startTime=times[key], title=tag, userId=1,
                 userName="test", description="", lengthSeconds=1, viewCounter=0,
                 commentCounter=0, mylistCounter=0, thumbnailUrl="")
            for key in ids
        ]

    def update(tag):
        status, before = ("ルーキー", "EX") if tag == "rookie" else ("SP", None)
        fetch_videos.update_video_list_by_tag(tag, sheet, exclusions, status, before, starts[tag])

    with patch.object(fetch_videos, "fetch_video", side_effect=search):
        for tag in order:
            update(tag)
        rows = {r["video_id"]: r for r in records}
        assert len(records) == len(rows) == 4
        assert set(rows) == {"ex", "rookie", "both", "late"}
        assert rows["ex"]["status"] == "EX"
        assert rows["rookie"]["status"] == "ルーキー"
        assert rows["late"]["status"] == "SP"
        assert rows["both"]["status"] == ("SP" if order[-1] == "sp" else "ルーキー")
        assert all(r["deleted"] is False and not r["excluded"] for r in records)

        # 開始前の検索結果だけでも既存の他部門の行は全列そのまま残す。
        rows["rookie"]["prelim_group_id"] = 3
        rows["rookie"]["prelim_rank"] = 1
        original = [rows[key].copy() for key in ("ex", "rookie")]
        with patch.object(fetch_videos, "fetch_video", return_value=search("sp")[:3]):
            update("sp")
        assert [r for r in records if r["video_id"] in ("ex", "rookie")] == original
        assert next(r for r in records if r["video_id"] == "late")["deleted"] is True


@pytest.mark.parametrize("env", list(utils.AppEnv))
def test_sp_publication_defaults(env):
    config = utils.read_config(env)
    assert config["vote_response_aggregation"]["publish_sp"] is False
    with pytest.raises(ValueError, match="SP"):
        counts.check_stage("sp", config)


def test_sp_group_forms_and_results(monkeypatch):
    """SPの組分けからフォームの選択肢、内部集計、公開結果までを通信なしで確認する。"""
    from scripts import setup_forms, vote_grouping_sp

    config = utils.read_config(utils.AppEnv.DEVELOPMENT)
    grouping = config["vote_grouping_sp"]
    count, seed = grouping["group_num"], grouping["random_seed"]
    rows = [
        dict(video_id=f"sm{i}", title=f"曲_{i}", status="SP", excluded=False,
             deleted=False, prelim_group_id=7, final_group_id=2, prelim_rank=1, final_rank=2)
        for i in range(count * 4)
    ]
    rows.extend([
        dict(rows[0], video_id="main", status="ルーキー"),
        dict(rows[0], video_id="extra", status="EX"),
        dict(rows[0], video_id="excluded", excluded="TRUE"),
        dict(rows[0], video_id="deleted", deleted=True),
    ])
    eligible = vote_grouping_sp.select_sp_videos(rows, config["status"]["sp"])
    assignments = groups.create_group_assignments(eligible, count, seed)
    assert set(assignments) == {f"sm{i}" for i in range(count * 4)}
    assert Counter(assignments.values()) == {i: 4 for i in range(1, count + 1)}
    independent = [dict(row, prelim_group_id="", final_group_id="") for row in eligible]
    assert groups.create_group_assignments(independent, count, seed) == assignments

    with patch.object(sheet_client, "update_sheet_columns") as update:
        groups.update_group_ids(None, rows, assignments, vote_grouping_sp.GROUP_ID_COLUMN)
    _, grouped, columns = update.call_args.args
    assert columns == ["sp_group_id"]
    assert all(row["prelim_group_id"] == 7 and row["final_group_id"] == 2 for row in grouped)

    monkeypatch.setenv("TEMPLATE_FORM_ID", "fixture")
    monkeypatch.setenv("FORMS_FOLDER_ID", "fixture")
    monkeypatch.setenv("GOOGLE_APPLICATION_CREDENTIALS", "fixture")
    with (
        patch.object(setup_forms, "create_folder", return_value="folder"),
        patch.object(setup_forms, "copy_file", return_value="form"),
        patch.object(setup_forms, "move_file_to_folder"),
        patch.object(setup_forms, "update_vote_form") as update_form,
    ):
        setup_forms.create_vote_forms(None, config, pd.DataFrame(grouped), "sp")
    assert update_form.call_count == count
    for i, call in enumerate(update_form.call_args_list, 1):
        assert call.args[2] == config["vote_form"]["sp"]["title"] + str(i)
        assert call.args[4] == [
            f"{row['title']}_{row['video_id']}" for row in grouped if row["sp_group_id"] == i
        ]

    # 同点の1位が2件、次は3位。4位は内部集計だけに残す。
    questions = {str(i): label for i, label in enumerate(update_form.call_args_list[0].args[4])}
    responses = [
        {"answers": {
            key: {"textAnswers": {"answers": [{"value": f"{rank}位"}]}}
            for key, rank in zip(questions, ranks)
        }}
        for ranks in [(1, 2, 3, 4), (2, 1, 3, 4)]
    ]
    ranking = votes.aggregate_votes(votes.convert_form_responses(responses, questions))
    assert [(r["順位"], r["得点"]) for r in ranking] == [(1, 7), (1, 7), (3, 4), (4, 2)]
    with patch.object(votes, "sheet_client") as client:
        votes.update_rank(None, grouped, ranking, "sp")
        assert [r["sp_rank"] for r in grouped if r["sp_group_id"] == 1] == [1, 1, 3, 4]
        assert all(r["prelim_rank"] == 1 and r["final_rank"] == 2 for r in grouped)
        votes.update_score(ranking, grouped, config, "sp")
        assert [r["sp_score"] for r in client.update_sheet.call_args.args[1]] == [7, 7, 4, 2]
        votes.update_public_score(ranking, grouped, config, "sp")
        public = client.update_sheet.call_args.args[1]
        assert [(r["順位"], r["スコア"], r["投票数"]) for r in public] == [
            (1, 7, ""), (1, 7, ""), (3, 4, "")
        ]
