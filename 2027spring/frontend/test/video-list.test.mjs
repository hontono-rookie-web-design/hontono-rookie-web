// Node 24。外部通信はすべてテスト用の応答に置き換える。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Children, createElement, isValidElement, useState } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { registerFrontend } from "./frontend-loader.mjs";

registerFrontend({ "next/image": 'export {default} from "vinext/shims/image"' });
process.env.SPREADSHEET_ID_VIDEOS = "fixture";
const { CONFIG } = await import("@/config/config");
const { fetchVideosSheet } = await import("@/lib/fetchSheet");
const { default: VideoList } = await import("@/components/video/VideoList");
const { default: VideoCard } = await import("@/components/video/VideoCard");
const { default: Skeleton } = await import("@/components/video/VideoCardSkeleton");
const { default: Navigation } = await import("@/components/Navigation");

const categories = [
  ["rookie", "ルーキー", "rookie", "before", "ルーキー楽曲はまだありません。"],
  ["extra", "EX", "extra", "before", "exステージ楽曲はまだありません。"],
  ["special", "SP", "before", "submission", "SPステージ楽曲はまだありません。"],
];

function row(n, status = "ルーキー") {
  const id = "sm" + (90000000 + n);
  return {
    video_id: id, title: "星の歌 " + n, user_name: "Composer" + n, status,
    video_url: "https://www.nicovideo.jp/watch/" + id,
    thumbnail_url: "https://images.invalid/" + id + ".jpg",
    posted_at: new Date(Date.UTC(2000, 0, 1, 0, n)).toISOString(),
    prelim_group_id: "10", final_group_id: 2, sp_group_id: 17,
    prelim_rank: 817, final_rank: 818, sp_rank: 819, sp_score: "private",
  };
}

function sheet(t, rows) {
  return t.mock.method(globalThis, "fetch", async url => {
    assert.equal(url, "https://opensheet.elk.sh/fixture/1");
    return Response.json(rows);
  });
}

// サーバーからクライアントに渡る props と操作要素を調べる。
function find(tree, type) {
  if (!isValidElement(tree)) return;
  if (tree.type === type) return tree;
  for (const child of Children.toArray(tree.props.children)) {
    const found = find(child, type);
    if (found) return found;
  }
}

for (const [i, [slug, status, main, sp, empty]] of categories.entries()) {
  const route = "/submissions/songs/" + slug;
  const page = await import("@/app" + route + "/page");
  test(route, async t => {
    const rows = categories.map(([, label], j) => row(j, label));
    rows.push(row(10, "unknown"), row(11, ""), { ...row(12, status), excluded: "TRUE" },
      { ...row(13, status), deleted: true });
    const fetch = sheet(t, rows);
    process.env.EVENT_PHASE = process.env.EVENT_PHASE_SP = "before";
    assert.equal(page.dynamic, "force-static");
    assert.ok(render(createElement(Navigation)).includes('href="' + route + '"'));
    assert.match(render(await page.default()), /現在準備中/);
    assert.equal(fetch.mock.callCount(), 0);

    process.env.EVENT_PHASE = main;
    process.env.EVENT_PHASE_SP = sp;
    const tree = await page.default();
    const item = rows[i];
    assert.deepEqual(find(tree, VideoList).props.videos, [{
      title: item.title, author: item.user_name, videoUrl: item.video_url,
      thumbnailUrl: item.thumbnail_url, publishedAt: item.posted_at,
    }]);
    const html = render(tree);
    for (const value of [item.title, item.user_name, item.video_url, item.thumbnail_url])
      assert.ok(html.includes(value));
    assert.match(html, /grid-cols-2 md:grid-cols-3 lg:grid-cols-5/);
    assert.match(html, /aspect-video/);
    assert.match(html, /loading="lazy"/);
    assert.match(html, /bg-card-background text-foreground/);
    assert.doesNotMatch(html, /private|人気投票結果/);
    assert.equal(fetch.mock.callCount(), 1);
    rows.length = 0;
    assert.ok(render(await page.default()).includes(empty));
    assert.equal(fetch.mock.callCount(), 2);
  });
}

test("シートの列変換と部門別の数値", async t => {
  const duplicate = row(1);
  sheet(t, [duplicate, { ...duplicate, title: null, user_name: null, thumbnail_url: null },
    { ...row(2), video_id: "invalid", posted_at: "'2000-01-02T09:00:00+09:00" },
    { ...row(3), video_id: "", video_url: "", posted_at: null }, row(4, "SP")]);
  const data = await fetchVideosSheet("ルーキー");
  assert.deepEqual(data.map(x => x.videoId), ["sm90000001", "sm90000001", "invalid", ""]);
  assert.equal(data[1].title + data[1].creator + data[1].thumbnailUrl, "");
  assert.equal(data[2].publishedAt, "2000-01-02T09:00:00+09:00");
  assert.equal(data[3].videoUrl, "");
  assert.equal(data[3].publishedAt, "");
  assert.ok(data.every(x => x.group === undefined && x.rank === undefined));
  for (const [key, status, group, rank] of [
    ["preliminaries", "ルーキー", 10, 817], ["finals", "ルーキー", 2, 818], ["sp", "SP", 17, 819],
  ]) {
    const [item] = await fetchVideosSheet(status, CONFIG.videosheets.stage[key]);
    assert.deepEqual([item.group, item.rank], [group, rank]);
  }
});

test("欠損値・重複行を含む一覧の表示と検索", async t => {
  const page = await import("@/app/submissions/songs/rookie/page");
  process.env.EVENT_PHASE = "rookie";
  const duplicate = row(10);
  const items = [
    duplicate, { ...duplicate, user_name: "同名の別行" },
    { ...row(11), title: null, user_name: null, thumbnail_url: null },
    { ...row(12), title: "<b>サンプル</b>", video_id: "invalid" },
  ];
  const fetch = sheet(t, items);
  const tree = await page.default();
  const data = find(tree, VideoList).props.videos;
  assert.equal(data.length, 4);
  assert.equal(data[2].thumbnailUrl, "");
  const html = render(tree);
  assert.match(html, /&lt;b&gt;サンプル&lt;\/b&gt;/);
  assert.ok(html.includes(items[3].video_url));
  assert.doesNotMatch(html, /src="(?:null|undefined)"/);
  assert.deepEqual(titles(replay(data, ["input", "同名の別行"])), [duplicate.title]);
  assert.deepEqual(titles(replay(data, ["input", "星の歌 10"])), [duplicate.title, duplicate.title]);
  assert.equal(fetch.mock.callCount(), 1);
});

test("無効なレスポンスと未設定のシート", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  const load = () => fetchVideosSheet("ルーキー");
  await assert.rejects(load(), /503/);
  for (const data of [{}, [null], [[]], ["invalid"]]) {
    fetch.mock.mockImplementation(async () => Response.json(data));
    await assert.rejects(load(), /unexpected sheet response/);
  }
  const config = CONFIG.videosheets;
  const id = config.spreadsheetId;
  t.after(() => { config.spreadsheetId = id; });
  config.spreadsheetId = "";
  await assert.rejects(load(), /not configured/);
  assert.equal(fetch.mock.callCount(), 5);
});

function video(n) {
  const r = row(n);
  return { title: r.title, author: r.user_name, videoUrl: r.video_url,
    thumbnailUrl: r.thumbnail_url, publishedAt: r.posted_at };
}

// SSR の再レンダリングで実際のイベントハンドラーを順番に実行する。
function replay(videos, ...actions) {
  function Scenario() {
    const [step, advance] = useState(0);
    const tree = VideoList({ videos, emptyMessage: "該当なし" });
    if (step < actions.length) {
      const [type, value] = actions[step];
      const control = find(tree, type);
      if (type === "button") control.props.onClick();
      else control.props.onChange({ target: { value } });
      advance(step + 1);
    }
    return tree;
  }
  return render(createElement(Scenario));
}

const titles = html => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map(match => match[1]);

test("タイトル・投稿者の部分一致、大小文字、日本語、未入力", () => {
  const items = [
    { ...video(1), title: "Blue 星", author: "初音P" },
    { ...video(2), title: "赤い月", author: "JazzBand" },
    { ...video(3), title: "", author: "" },
  ];
  for (const q of ["Blue 星", "lUE", "星", "初音P", "初音"])
    assert.deepEqual(titles(replay(items, ["input", q])), ["Blue 星"]);
  for (const q of ["jazzband", "BAND", "い月"])
    assert.deepEqual(titles(replay(items, ["input", q])), ["赤い月"]);
  assert.match(replay(items, ["input", "存在しない"]), /該当なし/);
  assert.match(replay(items, ["input", "  "]), /3件/);
});

test("投稿日時、同日時の順序、検索後のシャッフルと解除", t => {
  const items = [video(1), video(3), { ...video(2), publishedAt: "2000-01-01T09:03:00+09:00" },
    { ...video(4), publishedAt: "" }];
  const newest = ["星の歌 3", "星の歌 2", "星の歌 1", "星の歌 4"];
  assert.deepEqual(titles(replay(items)), newest);
  assert.deepEqual(titles(replay(items, ["select", "old"])), ["星の歌 4", "星の歌 1", "星の歌 3", "星の歌 2"]);
  t.mock.method(Math, "random", () => 0);
  assert.deepEqual(titles(replay(items, ["input", "歌 1"], ["button"])), ["星の歌 1"]);
  assert.deepEqual(titles(replay(items, ["input", "星"], ["button"])),
    ["星の歌 3", "星の歌 2", "星の歌 4", "星の歌 1"]);
  assert.deepEqual(titles(replay(items, ["button"], ["select", "new"])), newest);
  assert.deepEqual(titles(replay(items, ["button"], ["input", "歌 2"])), ["星の歌 2"]);
});

test("大規模一覧の初期表示と未表示範囲の検索", () => {
  const items = Array.from({ length: 501 }, (_, i) => video(i));
  const html = replay(items);
  assert.match(html, /501件/);
  assert.equal(titles(html).length, 24);
  assert.equal(titles(html)[0], "星の歌 500");
  assert.deepEqual(titles(replay(items, ["input", "星の歌 0"])), ["星の歌 0"]);
});

test("単体カードとスケルトンの画像・テーマ・レイアウト", () => {
  const item = video(5);
  const card = render(createElement(VideoCard, { video: item }));
  for (const value of [item.title, item.author, item.videoUrl, item.thumbnailUrl,
    "noopener noreferrer", "aspect-video", "text-foreground", "text-muted", "line-clamp-2"])
    assert.ok(card.includes(value));
  const skeleton = render(createElement(Skeleton));
  assert.match(skeleton, /aria-hidden="true"/);
  assert.match(skeleton, /aspect-video/);
  assert.equal(skeleton.match(/video-placeholder/g).length, 4);
  const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  assert.match(css, /\[data-theme="dark"\]\s*\{[^}]*--color-video-shadow-hover:/);
  assert.match(css, /--color-card-background: var\(--color-base-100\)/);
  assert.match(css, /prefers-reduced-motion: no-preference/);
});
