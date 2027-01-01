"use client";

import { CONFIG } from "@/config/config";
import { Home, ImagePlus, Menu, Music, Star, Vote, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

// 本戦とSPの公開判定はそれぞれの遷移先で行う。
const sections = [
  {
    title: "イベント",
    icon: Home,
    links: [
      ["/", "トップページ"],
      ["/#rules", "参加ルール"],
      ["/#schedule", "スケジュール"],
    ],
  },
  {
    title: "投稿作品",
    icon: Music,
    links: [
      ["/submissions/songs/rookie", "楽曲一覧 ルーキー"],
      ["/submissions/songs/extra", "楽曲一覧 exステージ"],
      ["/submissions/songs/special", "楽曲一覧 SPステージ"],
    ],
  },
  {
    title: "人気投票",
    icon: Vote,
    links: [
      ["/submissions/vote/preliminaries", "人気投票 予選"],
      ["/submissions/vote/finals", "人気投票 決勝"],
      ["/submissions/vote/special", "人気投票 SPステージ"],
      ["/submissions/vote/counts", "人気投票 投票数"],
    ],
  },
  {
    title: "参加表明カード",
    icon: ImagePlus,
    links: [["/participation-card", "参加表明カードメーカー"]],
  },
  {
    title: "二次創作",
    icon: Star,
    links: [
      ["/derivative/streams", "紹介配信"],
      ["/derivative/articles", "note記事"],
      ["/derivative/illustrations", "二次創作 イラスト"],
      ["/derivative/arrangements", "二次創作 アレンジ"],
      ["/derivative/coversongs", "二次創作 歌ってみた"],
      ["/derivative/others", "二次創作 その他"],
    ],
  },
  {
    title: "提出フォーム",
    links: [
      ["/derivative/Postingform", "二次創作 提出フォーム"],
      ["/nfrs", "ボカナイト音源提出フォーム"],
    ],
  },
] as const;

export default function Navigation({
  children,
  showVoteCounts = false,
}: {
  children: React.ReactNode;
  showVoteCounts?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();
  const opener = useRef<HTMLButtonElement>(null);
  const closer = useRef<HTMLButtonElement>(null);

  const closeDrawer = () => {
    setIsOpen(false);
    if (isOpen) opener.current?.focus();
  };

  return (
    <div
      className="drawer lg:drawer-open"
      onKeyDown={(event) => {
        if (isOpen && event.key === "Escape") closeDrawer();
      }}
    >
      <input
        id="main-drawer"
        type="checkbox"
        className="drawer-toggle"
        checked={isOpen}
        readOnly
        hidden
      />

      <div className="drawer-content flex min-h-screen min-w-0 flex-col relative">
        <div className="navbar sticky top-0 z-50 gap-2 bg-base-100/80 px-4 backdrop-blur-md">
          <button
            ref={opener}
            type="button"
            aria-label="メニューを開く"
            aria-controls="main-menu"
            aria-expanded={isOpen}
            className="btn btn-square btn-ghost text-secondary lg:hidden"
            onClick={() => {
              setIsOpen(true);
              requestAnimationFrame(() => closer.current?.focus());
            }}
          >
            <Menu size={24} aria-hidden="true" />
          </button>
          <Link
            href="/"
            prefetch={false}
            className="text-lg font-extrabold tracking-tight text-secondary sm:text-xl lg:ml-4"
          >
            本当のルーキー祭り
          </Link>
        </div>
        <main className="flex flex-1 flex-col">{children}</main>
      </div>

      {/* 開く時は visibility の遅延をなくし、閉じるボタンにフォーカスできるようにする。 */}
      <div className={`drawer-side z-[100] ${isOpen ? "transition-opacity" : ""}`}>
        <button
          type="button"
          tabIndex={-1}
          aria-label="メニューを閉じる"
          className="drawer-overlay"
          onClick={closeDrawer}
        />
        <nav
          id="main-menu"
          aria-label="メインメニュー"
          className="min-h-full w-72 max-w-[90vw] border-r border-primary/10 bg-base-100 p-4 text-base-content shadow-sm"
        >
          <div className="flex items-start justify-between gap-2 px-2 pt-2">
            <h2 className="text-xl font-bold leading-snug text-base-content lg:text-2xl">
              {CONFIG.event.name}
            </h2>
            <button
              ref={closer}
              type="button"
              aria-label="メニューを閉じる"
              className="btn btn-ghost btn-sm btn-square lg:hidden"
              onClick={closeDrawer}
            >
              <X aria-hidden="true" size={20} />
            </button>
          </div>

          {sections.map((section) => {
            const Icon = "icon" in section ? section.icon : null;
            return (
              <ul key={section.title} className="menu w-full p-0">
                <li className="menu-title mt-4 text-xs font-bold tracking-widest text-secondary">
                  {section.title}
                </li>
                {section.links.map(([href, label]) => {
                  if (href === "/submissions/vote/counts" && !showVoteCounts) return null;
                  const current =
                    pathname === href || (href !== "/" && pathname?.startsWith(href + "/"));
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        prefetch={false}
                        onClick={closeDrawer}
                        aria-current={current ? "page" : undefined}
                        className="gap-3 py-2 hover:bg-hover active:bg-active aria-[current=page]:bg-primary/15 aria-[current=page]:font-semibold focus-visible:outline-secondary"
                      >
                        {Icon && (
                          <Icon aria-hidden="true" className="h-4 w-4 text-base-content/60" />
                        )}
                        {label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
