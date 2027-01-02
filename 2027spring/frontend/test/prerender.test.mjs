import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const script = join(import.meta.dirname, "../scripts/validate-prerender.mjs");
const server = "dist/server";
const assets = ".cloudflare/output/v1/workers/default/assets/_vinext/static-cache";
const manifest = `${server}/vinext-prerender.json`;
const indexFile = `${assets}/index.json`;
const names = ["arrangements", "articles", "coversongs", "illustrations", "others"];
const route = (name) => `/derivative/${name}`;
const page = `${server}/prerendered-routes${route(names[0])}`;

// Run the CLI in a disposable build tree, isolated from real output.
// 実際のビルド出力に触れず、一時ディレクトリで検証コマンドを実行する。
function check(name, change, error) {
  test(name, (t) => {
    const cwd = mkdtempSync(join(tmpdir(), "prerender-"));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const routes = names.map((name) => ({ route: route(name), status: "rendered" }));
    const output = { buildId: "fixture", routes };
    const index = {};
    const files = {};
    for (const name of names) {
      for (const kind of ["html", "rsc"]) {
        const id = name + kind;
        index[id] = { kind, lastModified: 1 };
        files[`${server}/prerendered-routes${route(name)}.${kind}`] = id;
        files[`${assets}/${id}.${kind}`] = id;
      }
    }
    files[manifest] = output;
    files[indexFile] = index;
    change?.({ routes, files, index });
    mkdirSync(join(cwd, server, "prerendered-routes/derivative"), { recursive: true });
    mkdirSync(join(cwd, assets), { recursive: true });
    for (const [file, data] of Object.entries(files)) {
      writeFileSync(join(cwd, file), typeof data === "string" ? data : JSON.stringify(data));
    }
    const result = spawnSync(process.execPath, [script], { cwd, encoding: "utf8" });
    assert.equal(result.status, error ? 1 : 0, result.stderr);
    if (error) assert.match(result.stderr, error);
  });
}

check("valid output");
check("additional rendered route", ({ routes }) => routes.push({ route: "/extra", status: "rendered" }));
check("dynamic route", ({ routes }) => routes.push({ route: "/live", status: "skipped" }));
check("missing manifest", ({ files }) => delete files[manifest], /Missing.*vinext-prerender/);
check("invalid JSON", ({ files }) => { files[manifest] = "{"; }, /Invalid JSON/);
check("invalid structure", ({ files }) => { files[manifest] = {}; }, /Invalid buildId/);
check("missing route", ({ routes }) => routes.shift(), /Missing.*arrangements/);
check("skipped list", ({ routes }) => { routes[0].status = "skipped"; }, /unrendered.*arrangements/);
check("failed list", ({ routes }) => { routes[0].status = "error"; }, /error.*arrangements/);
check("other error", ({ routes }) => routes.push({ route: "/live", status: "error" }), /error.*live/);
for (const kind of ["html", "rsc"]) {
  check(`missing ${kind}`, ({ files }) => delete files[`${page}.${kind}`], /Missing.*arrangements/);
}
check("empty file", ({ files }) => { files[page + ".html"] = ""; }, /Empty.*arrangements/);
check("missing index", ({ files }) => delete files[indexFile], /Missing.*index.json/);
check("missing packaged file", ({ files }) => delete files[assets + "/articlesrsc.rsc"], /Missing.*articlesrsc/);
check("unindexed payload", ({ index }) => delete index.articleshtml, /No matching html.*articles/);
check("incorrect payload", ({ files }) => { files[assets + "/articlesrsc.rsc"] = "different"; }, /No matching rsc.*articles/);
