from unittest.mock import patch

import pytest

from lib import utils
from scripts import group_daily_aggregation as counts
from scripts import vote_aggregation as votes


STAMP = "2000-01-03T00:00:00+09:00"
OLD = "2000-01-02T00:00:00+09:00"


@pytest.mark.parametrize("stage", ["prelim", "final", "sp"])
def test_public_ties_and_private_fields(stage, monkeypatch):
    monkeypatch.setenv("GOOGLE_APPLICATION_CREDENTIALS", "fixture")
    config = utils.read_config(utils.AppEnv.DEVELOPMENT)
    ranking = [
        {"動画ID": str(i), "順位": rank, "得点": 48, "平均得点": 12,
         "投票数": 4, "answers": "private", "form_id": "private", "順位合計": "private"}
        for i, rank in enumerate([3, 1, 5, 3, 1, None])
    ]
    videos = [
        {"video_id": row["動画ID"], f"{stage}_group_id": 2, "email": "private"}
        for row in ranking
    ]
    with patch.object(votes, "sheet_client") as client:
        votes.update_public_score(ranking, videos, config, stage)
    rows = client.update_sheet.call_args.args[1]
    expected = ["1", "4", "0", "3"]
    if stage == "final":
        expected.append("2")
    assert [row["動画ID"] for row in rows] == expected
    assert "private" not in repr(rows)
    for row in rows:
        hidden = stage == "prelim" and row["順位"] > 1
        assert row["スコア"] == ("-" if hidden else 48)
        assert row["平均スコア"] == ("-" if hidden else 12)
        assert row["投票数"] == ("" if stage == "sp" else 4)


@pytest.mark.parametrize("rank", [0, -1, True, 0.5, "invalid", 2**53])
def test_bad_public_rank_never_unlocks_scores(rank, monkeypatch):
    monkeypatch.setenv("GOOGLE_APPLICATION_CREDENTIALS", "fixture")
    config = utils.read_config(utils.AppEnv.DEVELOPMENT)
    row = {"動画ID": "sm1", "順位": rank, "得点": 99, "平均得点": 99}
    with patch.object(votes, "sheet_client") as client:
        votes.update_public_score([row], [{"video_id": "sm1", "final_group_id": 2}], config, "final")
        client.connect_sheet.assert_not_called()


def test_history_preserves_partial_rows():
    rows = [["グループID", OLD], ["10"], ["2", "7"]]
    result = counts.add_response_count_column(rows, {"10": 0, "1": 2**53 - 1}, STAMP)
    assert result == [
        ["グループID", OLD, STAMP], ["1", "", str(2**53 - 1)],
        ["2", "7", ""], ["10", "", "0"],
    ]


@pytest.mark.parametrize("headers", [[OLD, OLD], [STAMP], [OLD, STAMP]])
def test_duplicate_history_headers(headers):
    with pytest.raises(ValueError):
        counts.add_response_count_column([["グループID", *headers]], {"1": 1}, STAMP)


def test_invalid_stage_before_access():
    with patch.object(counts, "connect_sheet") as connect:
        with pytest.raises(ValueError):
            counts.process_stage("unknown", {}, None, None, None)
        connect.assert_not_called()


@pytest.mark.parametrize("stage,label", [("prelim", "予選"), ("final", "決勝")])
def test_count_history_target(stage, label):
    config = utils.read_config(utils.AppEnv.DEVELOPMENT)
    with (patch.object(counts, "connect_sheet") as connect,
          patch.object(counts, "sheet_client") as client,
          patch.object(counts, "collect_group_response_counts", return_value={"2": 0}) as collect):
        client.fetch_sheet_data.return_value = [
            dict(stage=name, group_id="2", form_url=f"/d/e/form{i}")
            for i, name in enumerate(["予選", "決勝", "SP"])
        ]
        client.fetch_sheet_values.return_value = [["グループID", OLD], ["2", "5"]]
        counts.process_stage(stage, config, None, None, None)
        assert collect.call_args.args[-1] == {"2": "/d/e/form0" if stage == "prelim" else "/d/e/form1"}
        assert connect.call_args.args == (config["spreadsheets"]["vote_response_counts"]["name"], label)
        header, row = client.update_sheet_rows.call_args.args[1]
        assert header[:2] == ["グループID", OLD] and header[2].endswith("+09:00")
        assert row == ["2", "5", "0"]
