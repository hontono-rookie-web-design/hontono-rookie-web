"use client";

import { useRouter } from "next/navigation";

/* =========================
   グループをランダムに選んで遷移するボタン
   クライアントにはグループ番号とパスのみを渡す
========================= */
export default function RandomGroupButton({
  basePath,
  groups,
  label,
}: {
  basePath: string;
  groups: number[];
  label: string;
}) {
  const router = useRouter();

  const selectRandomGroup = () => {
    if (groups.length === 0) return;

    const randomIndex = Math.floor(Math.random() * groups.length);
    router.push(`${basePath}/${groups[randomIndex]}`, { scroll: false });
  };

  return (
    <button
      type="button"
      disabled={groups.length === 0}
      onClick={selectRandomGroup}
      className="
        text-xs py-1 px-3
        rounded-md border border-primary/30
        bg-primary/10 text-foreground
        enabled:hover:bg-primary/20 enabled:active:bg-primary/30
        disabled:cursor-not-allowed disabled:opacity-50
        font-semibold
      "
    >
      {label}
      をランダムに選ぶ
    </button>
  );
}
