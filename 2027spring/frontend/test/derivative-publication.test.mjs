import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { registerFrontend } from "./frontend-loader.mjs";

registerFrontend();
process.env.SPREADSHEET_ID_DERIVATIVE = "fixture";
const { fetchDerivativeSheet } = await import("@/lib/fetchSheet");
const { default: arrangements } = await import("@/app/derivative/arrangements/page");

const work = {
  category: "アレンジ", derivative_title: "承認済み作品", creator_name: "作者",
  derivative_url: "https://example.invalid/art", posted_service: "その他",
};
const hidden = [0, "0", -1, "却下", undefined, null, "", true, false, "01", " 1", "TRUE", 2]
  .map(check => ({ ...work, derivative_title: "非公開", check }));

test("only explicit approval crosses the page boundary, including duplicate URLs", async t => {
  t.mock.method(globalThis, "fetch", async () => Response.json([
    ...hidden, { ...work, check: "1", private_field: "秘密" },
    { ...work, check: 1, deleted: "TRUE", derivative_title: "削除" },
    { category: "イラスト", check: 1 },
  ]));
  const page = await arrangements();
  assert.doesNotMatch(JSON.stringify(page.props.children.props), /秘密|非公開|削除/);
  const html = renderToStaticMarkup(page);
  assert.match(html, /承認済み作品/);
  assert.match(html, /作者/);
  assert.doesNotMatch(html, /秘密|非公開|削除/);
  assert.equal((await fetchDerivativeSheet("アレンジ")).length, 1);
  const illustrations = await fetchDerivativeSheet("イラスト");
  assert.deepEqual(illustrations.map(row => row.title), [""]);
});

test("no approved rows yields an empty derivative list", async t => {
  t.mock.method(globalThis, "fetch", async () => Response.json(hidden));
  assert.deepEqual(await fetchDerivativeSheet("アレンジ"), []);
});
