import datetime
import os
import time

import pandas as pd
import requests
from lib import sheet_client, utils


def connect_sheet(spreadsheet_name, sheet_name):
    # 環境変数からJSONパス取得
    credentials_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")

    return sheet_client.connect_sheet(credentials_path, spreadsheet_name, sheet_name)


# 記事の総数を取得
def get_note_count(hashtag):
    url = f"https://note.com/api/v3/hashtags/{hashtag}/notes"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }

    for i in range(6):
        try:
            time.sleep(1)

            response = requests.get(url, headers=headers, timeout=10)
            response.raise_for_status()

            res = response.json()
            count = res["data"]["count"]
            if type(count) is not int or count < 0:
                raise ValueError("記事件数が不正です")
            return count

        except requests.exceptions.RequestException as e:
            print(f"リトライ中 ({i+1}/6): エラーが発生しました - {e}")
            time.sleep(5)
    raise RuntimeError("記事件数の取得に失敗しました")


# 記事の情報を取得
def get_data(hashtag, count):
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }

    page_num = (count // 50) + 1  # 1回のリクエストで50件まで情報取得できる仕様

    i = 0
    data_list = []

    with requests.Session() as session:
        session.headers.update(headers)

        for page in range(1, page_num + 1):
            url = f"https://note.com/api/v3/hashtags/{hashtag}/notes?page={page}"

            # リトライ処理
            for attempt in range(6):
                try:
                    time.sleep(1.5)

                    response = session.get(url, headers=headers, timeout=10)
                    response.raise_for_status()
                    res = response.json()

                    notes = res["data"]["notes"]
                    if not isinstance(notes, list) or (not notes and i < count):
                        raise ValueError("記事一覧の取得が不完全です")
                    if not notes:
                        break  # データが空なら終了

                    for notedata in notes:
                        i += 1
                        title = notedata.get("name")
                        user = notedata.get("user", {})
                        author_name = user.get("name")
                        author_urlname = user.get("urlname")
                        note_key = notedata.get("key")
                        published_date = datetime.datetime.fromisoformat(
                            notedata["publish_at"]
                        )  # .date()
                        user_url = f"https://note.com/{author_urlname}"
                        note_url = f"{user_url}/n/{note_key}"
                        eyecatch_url = notedata.get("eyecatch_url")
                        user_profile_img_url = user.get("user_profile_image_url")

                        data_list.append(
                            [
                                i,
                                title,
                                author_name,
                                published_date,
                                note_url,
                                user_url,
                                eyecatch_url,
                                user_profile_img_url,
                            ]
                        )

                        if i >= count:
                            break

                    break  # 成功したらリトライループを抜ける

                except requests.exceptions.RequestException as e:
                    print(f"リトライ中 ({attempt+1}/6): {e}")
                    time.sleep(5)
            else:
                raise RuntimeError("記事一覧の取得に失敗しました")
            if i >= count:
                break

    return data_list


def update_sheet(spreadsheetname, sheetname, data):
    sheet = connect_sheet(spreadsheetname, sheetname)
    records = data.fillna("").to_dict("records")
    rows = sheet_client.replacement_rows(sheet, list(data.columns), records)
    if len(rows) > sheet.row_count:
        sheet.add_rows(len(rows) - sheet.row_count)
    sheet_client.update_sheet_rows(sheet, rows)


def format_df(df):  # データフレームの整理
    # dfからurl重複を削除
    df = df.drop_duplicates("article_url")
    # 日付順でソート
    df = df.sort_values(by="posted_at", ascending=False)
    # 日付データ形式整理
    df["posted_at"] = pd.to_datetime(df["posted_at"]).dt.strftime("%Y-%m-%d %H:%M")
    # article_id列の上書き
    df["article_id"] = range(1, len(df) + 1)
    return df


def main():
    # シートに接続
    config = utils.load_config(tags=["rookie", "sp", "derivative"])
    tag_config: dict[str, str] = config["tag"]
    catalog_sheet_config = config["spreadsheets"]["note_list"]
    catalog_spreadsheetname = catalog_sheet_config["name"]
    print(f"接続先スプレッドシート: {catalog_spreadsheetname}")
    catalog_sheetname = catalog_sheet_config["list_sheet"]

    hashtags = set(
        tag_config.values()
    )  # tag_config内のタグすべてを検索対象とする 2026/04/05

    data_list = []

    for hashtag in hashtags:

        # 記事の総数を取得
        note_count = get_note_count(hashtag)

        # 記事情報取得
        note_data = get_data(hashtag, note_count)
        data_list.extend(note_data)
        # print(data_list)

    df = pd.DataFrame(
        data_list,
        columns=[
            "article_id",
            "article_title",
            "article_author",
            "posted_at",
            "article_url",
            "author_url",
            "eyecatch_url",
            "user_profile_img_url",
        ],
    )

    note_data_df = format_df(df)  # データフレームの整理

    # スプレッドシートに書き込み
    update_sheet(catalog_spreadsheetname, catalog_sheetname, note_data_df)


if __name__ == "__main__":
    main()
