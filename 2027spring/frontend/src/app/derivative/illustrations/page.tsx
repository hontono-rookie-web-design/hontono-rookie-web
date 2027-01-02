import { getDerivativeIllustrations } from "@/lib/derivative";
import { Suspense } from "react";
import IllustrationsContent from "./IllustrationsContent";

// Enable static rendering for the derivative work list.
// 二次創作一覧を静的レンダリングの対象とする。
export const dynamic = "force-static";

export default async function Page() {
  const items = await getDerivativeIllustrations();

  return (
    <Suspense fallback={<div className="p-4">Loading...</div>}>
      <IllustrationsContent initialItems={items} />
    </Suspense>
  );
}
