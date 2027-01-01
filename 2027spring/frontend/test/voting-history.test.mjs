import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup as render } from "react-dom/server";
import { registerFrontend } from "./frontend-loader.mjs";

registerFrontend();
Object.assign(process.env, {
  SPREADSHEET_ID_VIDEOS: "private-videos",
  SPREADSHEET_ID_VOTEFORM: "private-forms",
  SPREADSHEET_ID_VOTECOUNTS: "private-counts",
});
const { CONFIG } = await import("@/config/config");
const { fetchVoteCountsSheet } = await import("@/lib/fetchSheet");
const { parseVoteCounts } = await import("@/lib/parseVoteCounts");
const { default: Counts } = await import("@/app/submissions/vote/counts/page");
const { EVENT_PHASES: P, EVENT_PHASES_SP: S } = await import("@/config/phase");

const stages = [
  ["preliminaries", "予選", "prelim", P.PRELIM, P.PRELIM_COUNTING, P.FINAL],
  ["finals", "決勝", "final", P.FINAL, P.FINAL_COUNTING, P.AFTER],
  ["special", "SP", "sp", S.VOTING, S.COUNTING, S.AFTER],
];
const secret = /private-|respondent@|internal-score|calculation-only/;
const internal = {
  email: "respondent@example.invalid", answers: "private-answer", form_id: "private-form-id",
  score: "internal-score", average_score: "calculation-only",
};

function sheets(t, videos, forms, counts = []) {
  return t.mock.method(globalThis, "fetch", async url => {
    const path = decodeURIComponent(new URL(url).pathname);
    if (path === "/private-videos/1") return Response.json(videos);
    if (path === "/private-forms/1") return Response.json(forms);
    if (/^\/private-counts\/(予選|決勝)$/.test(path)) return Response.json(counts);
    throw Error("Unexpected request");
  });
}

async function markup(page, group) {
  const wrapper = await page({ params: Promise.resolve({ group }) });
  const shared = wrapper.type(wrapper.props);
  return render(await shared.type(shared.props));
}

for (const [slug, label, key, voting, counting, results] of stages) {
  const route = "@/app/submissions/vote/" + slug;
  const index = await import(route + "/page");
  const direct = await import(route + "/[group]/page");
  function phase(value) {
    process.env.EVENT_PHASE = key === "sp" ? P.BEFORE : value;
    process.env.EVENT_PHASE_SP = key === "sp" ? value : S.BEFORE;
  }
  function song(title, group, rank) {
    return {
      ...internal, title, video_id: title, status: key === "sp" ? "SP" : "ルーキー",
      prelim_group_id: 7, final_group_id: 8, sp_group_id: 9,
      [key + "_group_id"]: group, [key + "_rank"]: rank,
    };
  }
  function form(group, stage = label) {
    return { ...internal, stage, group_id: group, form_url: "https://docs.google.com/forms/d/e/" + (stage === label ? key : "wrong") + "-" + group + "/viewform" };
  }

  test(slug + " 組番号と直接アクセス", async t => {
    phase(voting);
    const invalid = ["", "0", "-1", "01", "2.5", "1e2", "9007199254740992"];
    const rows = [
      song("Ten", 10), song("Two", "2"), song("Second", 2),
      { ...song("Excluded", 3), excluded: true }, { ...song("Deleted", 4), deleted: "TRUE" },
      ...invalid.map((id, i) => song("Bad" + i, id)),
    ];
    sheets(t, rows, [form(2, "wrong"), form(10), form(3), form(2)]);
    assert.equal(direct.dynamicParams, false);
    assert.deepEqual(await direct.generateStaticParams(), [{ group: "2" }, { group: "10" }]);
    const html = await markup(index.default);
    assert.equal(html, await markup(direct.default, "2"));
    assert.match(html, /Two.*Second/s);
    assert.ok(html.includes(form(2).form_url));
    assert.doesNotMatch(html, /wrong|Excluded|Deleted|Bad|人気投票結果/);
    assert.doesNotMatch(html, secret);
    const other = await markup(direct.default, "10");
    assert.ok(other.includes(form(10).form_url));
    assert.doesNotMatch(other, /Two|Second/);
    for (const id of [...invalid, "3", "4", "999"]) {
      await assert.rejects(markup(direct.default, id), /404/);
    }
    rows.length = 0;
    assert.deepEqual(await direct.generateStaticParams(), []);
    assert.doesNotMatch(await markup(index.default), /docs\.google\.com/);
  });

  test(slug + " 公開時期・同順位・不正な順位", async t => {
    const ranks = [3, 1, 4, 3, 2, null, "", "bad", -1, 0, "1.5", true, "1e1", "9007199254740992"];
    const fetch = sheets(t, ranks.map((r, i) => song("Entry" + i, 2, r)), [form(2)]);
    phase("before");
    assert.deepEqual(await direct.generateStaticParams(), []);
    assert.match(await markup(index.default), /現在準備中/);
    assert.equal(fetch.mock.callCount(), 0);
    phase(voting);
    const live = await markup(direct.default, "2");
    assert.ok(live.includes(form(2).form_url));
    assert.doesNotMatch(live, /人気投票結果/);
    assert.doesNotMatch(live, secret);
    phase(counting);
    assert.deepEqual(await direct.generateStaticParams(), [{ group: "2" }]);
    const waiting = await markup(direct.default, "2");
    assert.match(waiting, /ただいま集計中/);
    assert.doesNotMatch(waiting, /人気投票結果|Entry|docs\.google\.com/);
    phase(results);
    const html = await markup(direct.default, "2");
    assert.doesNotMatch(html, secret);
    assert.doesNotMatch(html, /docs\.google\.com/);
    const ranking = html.split("人気投票結果")[1].split('class="flex flex-wrap')[0];
    const expected = ["Entry1", "Entry4", "Entry0", "Entry3"];
    if (key === "final") expected.push("Entry2");
    assert.deepEqual(ranking.match(/Entry\d+/g), expected);
  });

  test(slug + " 重複したフォームの誤掲載を防ぐ", async t => {
    phase(voting);
    sheets(t, [song("Test", 2)], [form(2), { ...form(2), form_url: "https://docs.google.com/forms/d/e/other/viewform" }]);
    await assert.rejects(markup(index.default), /Duplicate voting form group/);
  });
}

const latest = "2000-01-02T00:01:00+09:00";
const previous = "2000-01-01T15:00:00Z";
const history = [
  { グループID: "11", [latest]: "9,007,199,254,740,991", [previous]: "102", ...internal },
  { グループID: 2, [latest]: "0", [previous]: "103" },
  { グループID: "1", [latest]: "", [previous]: "104" },
  { グループID: "3", [previous]: "105" },
];

test("最新列・日本時間・欠損とゼロの区別", () => {
  assert.deepEqual(parseVoteCounts(history), {
    updatedAt: latest, voteCounts: [
      { group: 1, count: null }, { group: 2, count: 0 },
      { group: 3, count: null }, { group: 11, count: Number.MAX_SAFE_INTEGER },
    ],
  });
  const local = "2000/1/2 00:01";
  const row = { グループID: 1, [local]: 1, [previous]: 2, "2000-02-31": 3, "2000/2/1 25:00": 4, "2028": 5, "2001/01-01": 6 };
  assert.equal(parseVoteCounts([row]).updatedAt, local);
  assert.equal(parseVoteCounts([{ ...row, "2000-01-01T15:02Z": 6 }]).voteCounts[0].count, 6);
  assert.deepEqual(parseVoteCounts([]), { voteCounts: [] });
  assert.deepEqual(parseVoteCounts([{ グループID: 1, invalid: 2 }]), { voteCounts: [] });
  assert.throws(() => parseVoteCounts({}), /Invalid/);
  assert.throws(() => parseVoteCounts([history[0], history[0]]), /Duplicate/);
});

test("無効な組番号や票数は集計値として表示しない", () => {
  const ids = [null, 0, -1, "01", "1.5", true, "bad", "9007199254740992"];
  assert.deepEqual(parseVoteCounts(ids.map(id => ({ グループID: id, [latest]: 1 }))).voteCounts, []);
  for (const value of [true, -1, 1.5, "12,34", "9007199254740992", "ERROR", null]) {
    assert.equal(parseVoteCounts([{ グループID: 1, [latest]: value }]).voteCounts[0].count, null);
  }
});

test("同一時刻に異なる値がある場合は列順で決めない", () => {
  assert.throws(() => parseVoteCounts([
    { グループID: 1, [latest]: 3, "2000-01-01T15:01:00Z": 4 },
  ]), /Duplicate vote count timestamp/);
});

for (const [main, label] of [[P.PRELIM, "予選"], [P.FINAL, "決勝"]]) {
  test(label + " 途中票数の公開範囲と表示", async t => {
    process.env.EVENT_PHASE = main;
    process.env.EVENT_PHASE_SP = S.VOTING;
    const fetch = sheets(t, [], [], history);
    const html = render(await Counts());
    assert.match(html, /2000\/01\/02 00:01/);
    assert.match(html, /9,007,199,254,740,991/);
    assert.match(html, />0</);
    assert.equal(html.match(/—/g).length, 2);
    assert.equal(html.match(/<table/g).length, 2);
    assert.doesNotMatch(html, secret);
    assert.doesNotMatch(html, /SPステージ/);
    assert.equal(decodeURIComponent(fetch.mock.calls[0].arguments[0]).split("/").at(-1), label);
    await assert.rejects(fetchVoteCountsSheet("special"), /not public/);
    assert.equal(fetch.mock.callCount(), 1);
  });
}

test("公開対象外・不明なステージは取得前に拒否", async t => {
  process.env.EVENT_PHASE = P.AFTER;
  const fetch = sheets(t, [], []);
  for (const stage of ["finals", "preliminaries", "special", "unknown", "constructor"])
    await assert.rejects(fetchVoteCountsSheet(stage), /not public/);
  assert.equal(fetch.mock.callCount(), 0);
});

test("空シートと取得エラーを区別する", async t => {
  process.env.EVENT_PHASE = P.PRELIM;
  const fetch = sheets(t, [], []);
  const config = CONFIG.votecountssheets;
  const id = config.spreadsheetId;
  t.after(() => { config.spreadsheetId = id; });
  config.spreadsheetId = "";
  await assert.rejects(Counts(), /not configured/);
  assert.equal(fetch.mock.callCount(), 0);
  config.spreadsheetId = id;
  assert.match(render(await Counts()), /集計データはまだありません/);
  for (const [response, error] of [
    [new Response(null, { status: 503 }), /503/],
    [new Response("invalid"), SyntaxError],
    [Response.json([null]), /unexpected sheet response/],
    [Response.json([{ グループID: 1 }]), /no vote counts/],
  ]) {
    fetch.mock.mockImplementation(async () => response);
    await assert.rejects(Counts(), error);
  }
  fetch.mock.mockImplementation(async () => { throw Error("offline"); });
  await assert.rejects(Counts(), /offline/);
});

test("公開 ID を含む HTTPS の回答用 URL だけを投票ボタンに使う", async t => {
  process.env.EVENT_PHASE = P.PRELIM;
  const page = await import("@/app/submissions/vote/preliminaries/page");
  const form = { stage: "予選", group_id: 1, form_url: "" };
  sheets(t, [{ status: "ルーキー", video_id: "sm1", prelim_group_id: 1 }], [form]);
  const path = "/forms/d/e/Public_1-id/viewform";
  const valid = "https://docs.google.com" + path;
  for (const url of [valid, valid + "?usp=sharing", valid.replace("/forms/", "/forms/u/0/") + "/"]) {
    form.form_url = " \t" + url + "\n";
    assert.ok((await markup(page.default)).includes('href="' + url + '"'));
  }
  for (const url of [
    "", null, [valid], "private-id", "https://docs.google.com/forms/d/private-id/edit",
    "https://docs.google.com/forms/u/0/d/private-id/edit#responses", valid + "/edit",
    "https://forms.gle/public", "https://example.invalid" + path,
    "https://docs.google.com.example.invalid" + path, "https://docs.google.com@example.invalid" + path,
    "https://user@docs.google.com" + path, "https://docs.google.com:444" + path,
    "https://docs.google.com/document/d/id", valid.replace("https:", "http:"),
    "javascript:alert(1)", "data:text/html,test", "ftp://docs.google.com" + path,
    valid.replace("Public", "Pub lic"), valid.replace("Public", "Pub\nlic"),
  ]) {
    form.form_url = url;
    assert.doesNotMatch(await markup(page.default), /の人気投票はこちら|private-id/);
  }
});
