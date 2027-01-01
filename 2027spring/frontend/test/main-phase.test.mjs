// Node 24 で実行。実際のページとシート変換を使い、外部通信と Next の実行環境のみ差し替える。
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup as render } from "react-dom/server";
import { registerFrontend } from "./frontend-loader.mjs";

registerFrontend();

const calls = [];
const videos = [1, 2, 3, 4].map(rank => ({
  status: "ルーキー", video_id: "sm" + rank, title: "Song" + rank,
  prelim_group_id: 1, final_group_id: 1, prelim_rank: rank, final_rank: rank,
}));
videos.push({ status: "EX", video_id: "ex", title: "ExtraSong" });
const forms = ["予選", "決勝"].map((stage, i) => ({
  stage, group_id: 1, form_url: "https://docs.google.com/forms/d/e/form-" + i + "/viewform",
}));
Object.assign(process.env, {
  SPREADSHEET_ID_VIDEOS: "videos", SPREADSHEET_ID_VOTEFORM: "forms",
  SPREADSHEET_ID_VOTECOUNTS: "counts", NEXT_PUBLIC_GOOGLE_ANALYTICS_ID: "",
});
globalThis.fetch = async url => {
  const path = decodeURIComponent(new URL(url).pathname);
  calls.push(path);
  if (path === "/videos/1") return Response.json(videos);
  if (path === "/forms/1") return Response.json(forms);
  if (/^\/counts\/(予選|決勝)$/.test(path))
    return Response.json([{ グループID: 1, "2000-01-01T00:00:00+09:00": 1234 }]);
  throw Error(path);
};

const { EVENT_PHASES: P, EVENT_PHASES_SP, getCurrentPhaseSp } = await import("@/config/phase");
const { VOTE_CONFIG } = await import("@/components/vote/voteConfig");
const { canPublishCounts } = await import("@/config/voteCounts");
const { fetchVoteCountsSheet } = await import("@/lib/fetchSheet");
const { default: Layout } = await import("@/app/layout");
const { default: Home } = await import("@/app/page");
const songs = "/submissions/songs/";
const vote = "/submissions/vote/";
const stages = ["preliminaries", "finals"];

// ページ、部門別ラッパー、共通の非同期サーバーコンポーネントの順に解決する。
async function votingPage(page, group) {
  const wrapper = await page({ params: Promise.resolve({ group }) });
  const shared = wrapper.type(wrapper.props);
  return render(await shared.type(shared.props));
}

// フェーズ、ホームの遷移先、ルーキー・EX の公開有無、予選・決勝の表示
const matrix = [
  [P.BEFORE, "#rules", false, false, "before", "before"],
  [P.EXTRA, songs + "extra", false, true, "before", "before"],
  [P.ROOKIE, songs + "rookie", true, true, "before", "before"],
  [P.PRELIM, vote + "preliminaries", true, true, "during", "before"],
  [P.PRELIM_COUNTING, songs + "rookie", true, true, "counting", "before"],
  [P.SEMIFINAL, null, true, true, "before", "before"],
  [P.SEMIFINAL_COUNTING, null, true, true, "before", "before"],
  [P.FINAL, vote + "finals", true, true, "after", "during"],
  [P.FINAL_COUNTING, songs + "rookie", true, true, "after", "counting"],
  [P.AFTER, vote + "finals", true, true, "after", "after"],
];
assert.deepEqual(matrix.map(row => row[0]), Object.values(P));

for (const [phase, cta, rookie, extra, prelim, final] of matrix) {
  test(phase, async () => {
    process.env.EVENT_PHASE = phase;
    process.env.EVENT_PHASE_SP = EVENT_PHASES_SP.VOTING;

    const home = render(Home());
    assert.ok(home.includes('id="rules"'));
    const hero = home.split("</section>")[0];
    assert.equal(hero.match(/href="([#/][^"]*)"/)?.[1] ?? null, cta);
    const nav = render(Layout({ children: null }));
    for (const path of [songs + "rookie", songs + "extra", ...stages.map(s => vote + s)])
      assert.ok(nav.includes('href="' + path + '"'));

    for (const [key, visible] of [["rookie", rookie], ["extra", extra]]) {
      const page = await import("@/app" + songs + key + "/page");
      calls.length = 0;
      const html = render(await page.default());
      assert.equal(html.includes("現在準備中"), !visible);
      assert.equal(html.includes(key === "rookie" ? "Song1" : "ExtraSong"), visible);
      assert.deepEqual(calls, visible ? ["/videos/1"] : []);
    }

    for (const [i, stage] of stages.entries()) {
      const state = [prelim, final][i];
      const route = "@/app" + vote + stage;
      const index = await import(route + "/page");
      const group = await import(route + "/[group]/page");
      calls.length = 0;
      assert.equal(group.dynamicParams, false);
      assert.deepEqual(await group.generateStaticParams(), state === "before" ? [] : [{ group: "1" }]);
      const html = await votingPage(index.default);
      assert.equal(html.includes("現在準備中"), state === "before");
      assert.equal(html.includes("ただいま集計中"), state === "counting");
      assert.deepEqual(html.match(/form-\d/g) ?? [], state === "during" ? ["form-" + i] : []);
      assert.equal(html.includes("人気投票結果"), state === "after");
      if (state === "after") {
        const ranking = html.split("人気投票結果")[1].split('class="flex flex-wrap')[0];
        assert.ok(ranking.includes("Song3"));
        assert.equal(ranking.includes("Song4"), stage === "finals");
      }
      for (const bad of ["0", "-1", "01", "1.5", "abc", "9007199254740992"])
        await assert.rejects(votingPage(group.default, bad), /404/);
      // 非公開グループは生成対象外。実際の 404 は dynamicParams=false で制御する。
      if (state === "before") assert.deepEqual(calls, []);
      else assert.equal(await votingPage(group.default, "1"), html);
      if (state === "during" || state === "after")
        await assert.rejects(votingPage(group.default, "99"), /404/);
    }

    const counts = await import("@/app/submissions/vote/counts/page");
    const active = prelim === "during" ? "予選" : final === "during" ? "決勝" : null;
    calls.length = 0;
    const html = render(await counts.default());
    assert.equal(nav.includes(vote + "counts"), !!active);
    assert.equal(html.includes("現在、公開中の投票数はありません"), !active);
    assert.equal(html.includes("途中経過"), !!active);
    for (const stage of [...stages, "special"]) {
      if (VOTE_CONFIG[stage].phaseLabel !== active)
        await assert.rejects(fetchVoteCountsSheet(stage), /not public/);
    }
    assert.deepEqual(calls, active ? ["/counts/" + active] : []);
  });
}

test("本戦の切り替えは SP の公開判定に影響しない", () => {
  for (const sp of Object.values(EVENT_PHASES_SP)) {
    process.env.EVENT_PHASE_SP = sp;
    const expected = { voting: "during", counting: "counting", after: "after" }[sp] ?? "before";
    for (const phase of Object.values(P)) {
      process.env.EVENT_PHASE = phase;
      assert.equal(getCurrentPhaseSp(), sp);
      assert.equal(VOTE_CONFIG.special.getViewPhase(), expected);
      assert.equal(canPublishCounts("special"), false);
    }
  }
});

// SP の公開範囲を、各本戦フェーズでページの出力と取得先の両方から確認する。
const spSongs = await import("@/app/submissions/songs/special/page");
const spVote = await import("@/app/submissions/vote/special/page");
const spGroup = await import("@/app/submissions/vote/special/[group]/page");
const countPage = await import("@/app/submissions/vote/counts/page");

for (const sp of Object.values(EVENT_PHASES_SP)) {
  for (const main of Object.values(P)) {
    test("SP " + sp + " / " + main, async t => {
      process.env.EVENT_PHASE = main;
      process.env.EVENT_PHASE_SP = sp;
      const videoLength = videos.length;
      const formLength = forms.length;
      t.after(() => {
        videos.length = videoLength;
        forms.length = formLength;
      });
      // 本戦と同じ番号の組、欠番、公開対象外の行を混在させる。
      for (const rank of [4, 2, 1, 3]) {
        videos.push({
          status: "SP", video_id: "sp" + rank, title: "Special" + rank,
          sp_group_id: 1, sp_rank: rank, sp_score: "private-score",
          prelim_group_id: 8, final_group_id: 9, prelim_rank: 1, final_rank: 1,
        });
      }
      videos.push(
        { status: "SP", video_id: "sp5", title: "OtherGroup", sp_group_id: 3, sp_rank: 1 },
        { status: "SP", title: "Excluded", sp_group_id: 2, excluded: "TRUE" },
        { status: "SP", title: "Deleted", sp_group_id: 2, deleted: true },
      );
      for (const id of [1, 3]) {
        forms.push({ stage: "SP", group_id: id, form_url: "https://docs.google.com/forms/d/e/special-" + id + "/viewform" });
      }

      const voting = sp === EVENT_PHASES_SP.VOTING;
      const counting = sp === EVENT_PHASES_SP.COUNTING;
      const results = sp === EVENT_PHASES_SP.AFTER;
      const published = voting || counting || results;
      const nav = render(Layout({ children: null }));
      assert.ok(nav.includes('href="/submissions/songs/special"'));
      assert.ok(nav.includes('href="/submissions/vote/special"'));

      calls.length = 0;
      const list = render(await spSongs.default());
      const open = sp !== EVENT_PHASES_SP.BEFORE;
      assert.deepEqual(calls, open ? ["/videos/1"] : []);
      assert.equal(list.includes("現在準備中"), !open);
      assert.equal(list.includes("Special4"), open);
      assert.doesNotMatch(list, /Excluded|Deleted|Song1|ExtraSong|private-score/);

      calls.length = 0;
      assert.equal(spGroup.dynamicParams, false);
      assert.deepEqual(await spGroup.generateStaticParams(), published ? [{ group: "1" }, { group: "3" }] : []);
      const html = await votingPage(spVote.default);
      assert.equal(html.includes("現在準備中"), !published);
      assert.equal(html.includes("ただいま集計中"), counting);
      assert.equal(html.includes("人気投票結果"), results);
      assert.equal(html.includes("Special4"), voting || results);
      assert.doesNotMatch(html, /private-score|OtherGroup|Song1|ExtraSong|Excluded|Deleted/);
      assert.deepEqual(html.match(/\/d\/e\/[\w-]+/g) ?? [], voting ? ["/d/e/special-1"] : []);
      if (results) {
        const ranking = html.split("人気投票結果")[1].split('class="flex flex-wrap')[0];
        assert.deepEqual(ranking.match(/Special\d/g), ["Special1", "Special2", "Special3"]);
      }

      await assert.rejects(votingPage(spGroup.default, "0"), /404/);
      if (!published) {
        assert.deepEqual(calls, []);
      } else {
        assert.equal(await votingPage(spGroup.default, "1"), html);
        const other = await votingPage(spGroup.default, "3");
        assert.equal(other.includes("OtherGroup"), !counting);
        assert.equal(other.includes("ただいま集計中"), counting);
        assert.deepEqual(other.match(/\/d\/e\/[\w-]+/g) ?? [], voting ? ["/d/e/special-3"] : []);
        if (!counting) await assert.rejects(votingPage(spGroup.default, "2"), /404/);
      }

      calls.length = 0;
      await assert.rejects(fetchVoteCountsSheet("special"), /not public/);
      assert.deepEqual(calls, []);
      const counts = render(await countPage.default());
      const tab = main === P.PRELIM ? "予選" : main === P.FINAL ? "決勝" : null;
      assert.equal(nav.includes(vote + "counts"), !!tab);
      assert.doesNotMatch(counts, /SPステージ/);
      assert.deepEqual(calls, tab ? ["/counts/" + tab] : []);
    });
  }
}
