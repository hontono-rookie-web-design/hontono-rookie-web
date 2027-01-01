import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import ts from "typescript";

export function registerFrontend(overrides = {}) {
  const src = new URL("../src/", import.meta.url);
  const mocks = {
    "next/navigation": 'export const usePathname=()=>"/", useRouter=()=>({}), unstable_rethrow=()=>{}, notFound=()=>{throw Error("404")}',
    "next/link": 'import {createElement} from "react"; export default ({href,children})=>createElement("a",{href},children)',
    "next/image": "export default ()=>null",
    "next/script": "export default ()=>null",
    "next/font/google": 'export const Noto_Sans_JP=()=>({variable:""})',
    "./globals.css": "",
    ...overrides,
  };

  registerHooks({
    resolve(id, context, next) {
      if (Object.hasOwn(mocks, id)) return { shortCircuit: true, url: src.href + id + ".mock" };
      if (id.startsWith("@/") || (context.parentURL?.startsWith(src.href) && id.startsWith("."))) {
        const base = id.startsWith("@/") ? new URL(id.slice(2), src) : new URL(id, context.parentURL);
        for (const ext of [".ts", ".tsx"]) {
          const url = new URL(base.href + ext);
          if (existsSync(url)) return { shortCircuit: true, url: url.href };
        }
      }
      return next(id, context);
    },
    load(url, context, next) {
      if (!url.startsWith(src.href)) return next(url, context);
      const mock = Object.keys(mocks).find(id => url === src.href + id + ".mock");
      const source = mock ? mocks[mock] : ts.transpileModule(readFileSync(new URL(url), "utf8"), {
        fileName: url,
        compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
      }).outputText;
      return { shortCircuit: true, format: "module", source };
    },
  });
}
