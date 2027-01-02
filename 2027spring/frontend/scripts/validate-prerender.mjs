import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const manifest = "dist/server/vinext-prerender.json";
const assets = ".cloudflare/output/v1/workers/default/assets/_vinext/static-cache";
const required = ["arrangements", "articles", "coversongs", "illustrations", "others"];

function read(file) {
  let data;
  try {
    data = readFileSync(file);
  } catch {
    throw new Error(`Missing or unreadable artifact: ${file}`);
  }
  if (!data.length) throw new Error(`Empty artifact: ${file}`);
  return data;
}

function json(file) {
  const data = read(file);
  try {
    return JSON.parse(data.toString("utf8"));
  } catch {
    throw new Error(`Invalid JSON: ${file}`);
  }
}

function digest(file) {
  return createHash("sha256").update(read(file)).digest("hex");
}

function validate() {
  const output = json(manifest);
  if (typeof output?.buildId !== "string" || !output.buildId.trim() || !Array.isArray(output.routes)) {
    throw new Error(`Invalid buildId or routes: ${manifest}`);
  }
  const rendered = new Set();
  for (const [i, entry] of output.routes.entries()) {
    if (typeof entry?.route !== "string" || !entry.route.startsWith("/")) {
      throw new Error(`Invalid route at entry ${i}: ${manifest}`);
    }
    const { route, status } = entry;
    if (status === "error") throw new Error(`Prerender error for ${route}: ${manifest}`);
    if (status === "rendered") rendered.add(route);
    else if (status !== "skipped") throw new Error(`Invalid status for ${route}: ${manifest}`);
  }

  // Match response bytes by kind without rebuilding Vinext's private cache keys.
  // Vinext の内部キーを再現せず、応答の種類ごとに内容を照合する。
  const indexFile = `${assets}/index.json`;
  const index = json(indexFile);
  if (!index || typeof index !== "object" || Array.isArray(index)) {
    throw new Error(`Invalid cache index: ${indexFile}`);
  }
  const packaged = new Map();
  for (const [id, meta] of Object.entries(index)) {
    if (!/^[\w-]+$/.test(id) || typeof meta?.kind !== "string" || !Number.isFinite(meta.lastModified)) {
      throw new Error(`Invalid cache entry: ${indexFile}`);
    }
    if (!["html", "rsc"].includes(meta.kind)) continue;
    const key = meta.kind + digest(`${assets}/${id}.${meta.kind}`);
    packaged.set(key, (packaged.get(key) ?? 0) + 1);
  }

  for (const name of required) {
    const route = `/derivative/${name}`;
    if (!rendered.has(route)) throw new Error(`Missing or unrendered ${route}: ${manifest}`);
    for (const kind of ["html", "rsc"]) {
      const key = kind + digest(`dist/server/prerendered-routes${route}.${kind}`);
      if (!packaged.get(key)) throw new Error(`No matching ${kind} for ${route}: ${assets}`);
      packaged.set(key, packaged.get(key) - 1);
    }
  }
}

try {
  validate();
  console.log("Validated derivative HTML and RSC artifacts.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
