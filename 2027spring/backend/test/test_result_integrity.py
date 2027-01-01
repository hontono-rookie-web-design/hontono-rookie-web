from copy import deepcopy
from unittest.mock import Mock, patch

import pandas as pd
import pytest

from lib import sheet_client, utils
from scripts import fetch_note, vote_aggregation as votes


def stage_fixture(phase):
    config = utils.read_config(utils.AppEnv.DEVELOPMENT)
    config[f"{phase}_aggregation"]["number_of_groups"] = 2
    prefix = config["vote_form"][phase]["title"]
    status = config["status"]["sp" if phase == "sp" else "rookie"]
    forms = [{"name": prefix + str(i), "id": str(i)} for i in (2, 1)]
    videos = [
        dict(video_id=f"sm{i}", status=status, title="=1+1", user_name="日本語",
             prelim_rank=5, final_rank=6, sp_rank=7, deleted=i == 3, excluded=False,
             **{f"{phase}_group_id": i if i != 3 else ""})
        for i in (1, 2, 3)
    ]
    sheet = Mock()
    sheet.row_values.return_value = list(videos[0])
    sheet.get_all_records.side_effect = lambda: deepcopy(videos)
    internal, public = Mock(), Mock()
    internal.get_all_values.return_value = []
    public.get_all_values.return_value = [votes.PUBLIC_HEADERS, ["old"], ["old"], ["old"]]
    api = Mock()
    api.forms().get.side_effect = lambda formId: Mock(execute=lambda: {
        "items": [{"questionGroupItem": {"questions": [
            {"questionId": "q", "rowQuestion": {"title": f"曲_sm{formId}"}}
        ]}}]
    })
    return config, forms, api, sheet, internal, public


def run(stage, fixture, pages):
    config, forms, api, sheet, internal, public = fixture
    api.forms().responses().list().execute.side_effect = pages
    with patch.object(sheet_client, "connect_sheet_from_env", side_effect=[internal, public]):
        votes.aggregate_stage(api, forms, sheet, config, stage)


ONE = {"responses": [{"answers": {"q": {"textAnswers": {"answers": [{"value": "1位"}]}}}}]}
ZERO = {"responses": []}


@pytest.mark.parametrize("stage,column", [("prelim", "E"), ("final", "F"), ("sp", "G")])
def test_complete_replacement_is_stage_local_and_repeatable(stage, column):
    fixture = stage_fixture(stage)
    sheet, internal, public = fixture[-3:]
    run(stage, fixture, [ONE, ZERO])
    sheet.update.assert_called_once_with(
        values=[[1], [""], [""]], range_name=f"{column}2:{column}4", value_input_option="RAW"
    )
    values = public.update.call_args.kwargs["values"]
    assert values[0] == votes.PUBLIC_HEADERS
    assert values[1] == [1, 1, "" if stage == "sp" else 1, 1, 1, 1.0, "sm1", "=1+1", "日本語"]
    assert values[2:] == [[""] * 9] * 2
    assert internal.update.call_args.kwargs["values"][1] == ["sm1", 1, 1, 1, 1.0]
    for output in (internal, public):
        assert output.update.call_args.kwargs["value_input_option"] == "RAW"
        output.get_all_values.return_value = output.update.call_args.kwargs["values"]
    run(stage, fixture, [ONE, ZERO])
    for target in (sheet, internal, public):
        assert target.update.call_args_list[0] == target.update.call_args_list[1]
        target.clear.assert_not_called()

    run(stage, fixture, [ZERO, ZERO])
    assert sheet.update.call_args.kwargs["values"] == [[""]] * 3
    assert internal.update.call_args.kwargs["values"][1:] == [[""] * 5]
    assert public.update.call_args.kwargs["values"] == [votes.PUBLIC_HEADERS] + [[""] * 9] * 3


@pytest.mark.parametrize("fault", [
    "missing", "extra", "duplicate", "wrong stage", "wrong video", "no page",
    "failed page", "repeated token", "error page", "bad answer", "missing answer", "wrong headers", "changed list",
])
def test_incomplete_aggregation_does_not_write(fault):
    fixture = stage_fixture("prelim")
    _, forms, api, sheet, internal, public = fixture
    pages = [ONE, ZERO]
    if fault == "missing":
        forms.pop()
    elif fault == "extra":
        forms.append(forms[0])
    elif fault == "duplicate":
        forms[0]["id"] = forms[1]["id"]
    elif fault == "wrong stage":
        forms[0]["name"] = "SP.2"
    elif fault == "wrong video":
        api.forms().get.side_effect = None
        api.forms().get().execute.return_value = {"items": []}
    elif fault == "no page":
        pages[1] = {}
    elif fault == "failed page":
        pages = [ONE, dict(ONE, nextPageToken="more"), RuntimeError("offline")]
    elif fault == "repeated token":
        pages = [ONE, dict(ONE, nextPageToken="more"), dict(ONE, nextPageToken="more")]
    elif fault == "error page":
        pages[1] = dict(ZERO, error={"message": "offline"})
    elif fault == "bad answer":
        pages[1] = {"responses": [{"answers": {"q": {"textAnswers": {"answers": [{"value": "9位"}]}}}}]}
    elif fault == "missing answer":
        pages[1] = {"responses": [{"answers": {}}]}
    elif fault == "wrong headers":
        public.get_all_values.return_value = [["unrelated"]]
    elif fault == "changed list":
        sheet.get_all_records.side_effect = [sheet.get_all_records(), []]
    with pytest.raises((ValueError, RuntimeError)):
        run("prelim", fixture, pages)
    for target in (sheet, internal, public):
        target.update.assert_not_called()
        target.clear.assert_not_called()


@pytest.mark.parametrize("result", [[], [{"動画ID": "sm1", "順位": False}], [{"動画ID": "sm1", "順位": 2}]])
def test_invalid_ranking_cannot_replace_results(result):
    fixture = stage_fixture("final")
    with patch.object(votes, "aggregate_votes", return_value=result), pytest.raises(ValueError):
        run("final", fixture, [ONE, ZERO])
    for target in fixture[-3:]:
        target.update.assert_not_called()


def test_write_failure_is_reported_before_publication():
    fixture = stage_fixture("sp")
    internal, public = fixture[-2:]
    internal.update.side_effect = RuntimeError("offline")
    with pytest.raises(RuntimeError, match="offline"):
        run("sp", fixture, [ONE, ZERO])
    public.update.assert_not_called()
    internal.clear.assert_not_called()


def test_raw_writes_preserve_text_numbers_and_timestamps():
    sheet = Mock()
    sheet.get_all_records.return_value = []
    stamp = "2027-01-02T03:04:05+09:00"
    row = dict(video_id="sm1", title="=1+1", user_name="+投稿者", description="@日本語",
               derivative_title="-作品", creator_name="=作者", posted_at=stamp, sp_group_id=2)
    sheet.row_values.return_value = list(row)
    sheet_client.upsert_sheet(sheet, [row], "video_id", list(row))
    sheet_client.update_sheet(sheet, [row])
    sheet_client.update_sheet_rows(sheet, [list(row), list(row.values())])
    sheet.get_all_values.return_value = [list(row), list(row.values()), ["delete"]]
    sheet_client.delete_rows_by_key(sheet, "delete")
    assert len(sheet.update.call_args_list) == 4
    for call in sheet.update.call_args_list:
        assert call.kwargs["value_input_option"] == "RAW"
        assert call.kwargs["values"][1] == list(row.values())
    sheet_client.append_sheet(sheet, row)
    sheet.append_rows.assert_called_once_with([list(row.values())], value_input_option="RAW")
    sheet_client.update_sheet_columns(sheet, [row], ["title"])
    sheet.update.assert_called_with(values=[["=1+1"]], range_name="B2:B2", value_input_option="RAW")


def test_note_text_is_literal_and_blank_metadata_is_preserved():
    sheet = Mock(row_count=100)
    sheet.get_all_values.return_value = []
    data = pd.DataFrame([dict(article_title="=1+1", article_author="作者", posted_at="2027-01-02 03:04",
                              user_profile_img_url=None)])
    with patch.object(fetch_note, "connect_sheet", return_value=sheet):
        fetch_note.update_sheet("fixture", "note_list", data)
    sheet.update.assert_called_once_with(
        values=[list(data.columns), ["=1+1", "作者", "2027-01-02 03:04", ""]],
        range_name="A1", value_input_option="RAW",
    )
    sheet.clear.assert_not_called()
