import { getDerivativeArrangements } from "@/lib/derivative";
import { Suspense } from "react";
import ArrangementContent from "./ArrangementContent";

// Enable static rendering for the derivative work list.
// 二次創作一覧を静的レンダリングの対象とする。
export const dynamic = "force-static";

export default async function Page() {
  const data = await getDerivativeArrangements();

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ArrangementContent initialData={data} />
    </Suspense>
  );
}
