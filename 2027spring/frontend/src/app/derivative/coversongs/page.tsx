import { getDerivativeCoverSongs } from "@/lib/derivative";
import { Suspense } from "react";
import CoverSongsContent from "./CoverSongsContent";

// Enable static rendering for the derivative work list.
// 二次創作一覧を静的レンダリングの対象とする。
export const dynamic = "force-static";

export default async function Page() {
  const data = await getDerivativeCoverSongs();

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CoverSongsContent initialData={data} />
    </Suspense>
  );
}
