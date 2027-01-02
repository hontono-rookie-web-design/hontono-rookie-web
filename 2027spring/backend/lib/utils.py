import os
import re
from datetime import datetime
from enum import Enum
from pathlib import Path

import yaml
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]


class AppEnv(str, Enum):
    DEVELOPMENT = "development"
    PRODUCTION = "production"


def read_config(env: AppEnv):
    """通信・認証を伴わず設定だけを読み込む。"""
    with (ROOT / "config" / f"settings.{env.value}.yml").open(encoding="utf-8") as f:
        return yaml.safe_load(f)


def required(value, key):
    if (not isinstance(value, str) or not value.strip() or
            re.search(r"[<>]|placeholder|change[_-]?me|your[_-]|example|^x+$|^tbd$|^todo$", value, re.I)):
        raise ValueError(f"{key} が未設定または仮の値です")
    return value


def submission_start(config, key):
    value = required(config["period"].get(key), key)
    try:
        start = datetime.fromisoformat(value)
    except ValueError:
        raise ValueError(f"{key} は ISO 8601 形式の日時で指定してください") from None
    if start.tzinfo is None:
        raise ValueError(f"{key} にタイムゾーンが必要です")
    return start


def publish_sp_counts(config):
    # 未設定なら非公開。文字列の "false" などを真として扱わない。
    enabled = config.get("vote_response_aggregation", {}).get("publish_sp", False)
    if type(enabled) is not bool:
        raise ValueError("publish_sp は真偽値で指定してください")
    return enabled


def validate_config(config, env, tags=(), require_start=False, require_sp_start=False):
    """外部処理の前に環境の混在と未確定の設定を検出する。"""
    if config.get("resources_confirmed") is not True:
        raise ValueError("対象環境のリソースが未確認です (resources_confirmed)")

    suffix = "_2027spring_dev" if env == AppEnv.DEVELOPMENT else "_2027spring_pro"
    sheets = config["spreadsheets"]
    for key, sheet in sheets.items():
        if not required(sheet.get("name"), key).endswith(suffix):
            raise ValueError(f"{key} の対象環境が一致しません")

    for key, field in (
        ("video_list", "sheet"), ("excluded_list", "sheet"),
        ("derivative_list", "sheet"), ("forms_result_derivative", "forms_result"),
        ("note_list", "list_sheet"), ("vote_form_list", "sheet"),
    ):
        required(sheets[key].get(field), key)
    required(sheets["vote_response_counts"]["name"], "vote_response_counts")
    for key in ("rookie", "ex", "sp"):
        required(config["status"].get(key), key)
    for key in tags:
        required(config["tag"].get(key), f"tag.{key}")
    if require_start or require_sp_start:
        start = submission_start(config, "start_period")
        if require_sp_start and submission_start(config, "sp_start_period") <= start:
            raise ValueError("sp_start_period は start_period より後に設定してください")
    publish_sp_counts(config)

    for phase, label in (("prelim", "予選"), ("final", "決勝"), ("sp", "SP")):
        if config["vote_response_aggregation"]["stage_labels"][phase] != label:
            raise ValueError(f"{phase} のステージ名が一致しません")
        for field in ("title", "item_title"):
            required(config["vote_form"][phase].get(field), f"{phase}.{field}")
        required(sheets[f"public_{phase}_score_list"].get("sheet"), phase)
        score_key = "preliminary_sheet" if phase == "prelim" else f"{phase}_sheet"
        required(sheets["score_list"].get(score_key), score_key)
        grouping = config["vote_grouping" if phase == "prelim" else f"vote_grouping_{phase}"]
        aggregation = config[f"{phase}_aggregation"]
        count = grouping["group_num"]
        if type(count) is not int or count < 1 or count != aggregation["number_of_groups"]:
            raise ValueError(f"{phase} のグループ数が不正です")
        if phase != "final" and type(grouping["random_seed"]) is not int:
            raise ValueError("random_seed が不正です")
        for key in ("public_rank_limit", "public_score_limit"):
            limit = aggregation[key]
            if limit is None:
                continue
            if type(limit) is not int or limit < 1:
                raise ValueError(f"{phase}.{key} が不正です")
    border = config["vote_grouping_final"]["final_border"]
    if type(border) is not int or border < 1:
        raise ValueError("final_border が不正です")


def load_config(*, tags=(), require_start=False, require_sp_start=False, oauth=False, required_ids=()):
    load_dotenv(ROOT / ".env")
    try:
        env = AppEnv(os.getenv("APP_ENV"))
    except ValueError:
        raise ValueError("APP_ENV は development または production を指定してください") from None
    config = read_config(env)
    validate_config(config, env, tags, require_start, require_sp_start)
    for key in required_ids:
        if not re.fullmatch(r"[a-zA-Z0-9_-]+", required(os.getenv(key), key)):
            raise ValueError(f"{key} が不正です")
    paths = ["GOOGLE_APPLICATION_CREDENTIALS"]
    if oauth:
        paths.append("GOOGLE_OAUTH_CREDENTIALS")
    for key in paths:
        if not Path(required(os.getenv(key), key)).is_file():
            raise ValueError(f"{key} のファイルがありません")
    return config
