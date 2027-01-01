"use client";

import { CONFIG } from "@/config/config";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type Item = {
  creator: string;
  service: string;
  workUrl: string;
  title: string;
  imageUrl: string;
  originalUrl: string;
  publishedAt?: string;
};


const PAGE_SIZE = 24;

/* =========================
   Content
========================= */
export default function ArrangementContent({ initialData }: { initialData: Item[] }) {
  const [data] = useState<Item[]>(initialData);
  const [displayData, setDisplayData] = useState<Item[]>(initialData);

  const [ready, setReady] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTimeout(() => setReady(true), 50);
  }, []);

  /* =========================
     検索
  ========================= */
  useEffect(() => {
    let filtered = [...data];

    if (searchText.trim()) {
      const q = searchText.toLowerCase();

      filtered = filtered.filter((item) => (item.title + item.creator).toLowerCase().includes(q));
    }

    setDisplayData(filtered);
    setVisibleCount(PAGE_SIZE);
  }, [searchText, data]);

  /* 無限スクロール */
  useEffect(() => {
    if (!loadMoreRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, displayData.length));
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(loadMoreRef.current);

    return () => observer.disconnect();
  }, [displayData]);

  const visibleItems = displayData.slice(0, visibleCount);

  return (
    <div className="p-4 sm:p-6 flex flex-col items-center">
      {/* ヘッダー */}

      <div className="text-center mb-8 w-full max-w-[760px]">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold">二次創作（アレンジ）</h1>

        <p className="text-xs sm:text-sm text-muted mt-2">
          「{CONFIG.event.name}
          」の二次創作アレンジ作品を掲載しています。
        </p>

        <div className="mt-4 border-b border-border w-full" />
      </div>
      {/* 検索 */}

      <div className="w-full max-w-[760px] mb-4 flex">
        <input
          type="text"
          aria-label="検索"
          placeholder="検索"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className="w-40 sm:w-56 border rounded px-2 py-1 text-sm"
        />
      </div>
      {/* EMPTY */}

      {displayData.length === 0 && (
        <div className="text-center py-20 text-muted w-full max-w-[760px]">
          二次創作（アレンジ）はまだありません。
        </div>
      )}
      {/* CONTENT */}

      {displayData.length > 0 && (
        <div
          className={`flex flex-col gap-4 sm:gap-6 items-center w-full transition-opacity duration-300 ${
            ready ? "opacity-100" : "opacity-0"
          }`}
        >
          {visibleItems.map((item, i) => {
            const img = item.imageUrl?.trim() ? item.imageUrl : CONFIG.images.defaultIllustration;

            return (
              <div
                key={i}
                className="group w-full max-w-[760px] rounded-xl bg-card-background p-3 sm:p-4 shadow-sm hover:shadow-md transition"
              >
                <div className="flex gap-3 sm:gap-4 w-full">
                  {/* サムネ */}

                  <a
                    href={item.workUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-32 sm:w-44 h-20 sm:h-28 flex-shrink-0 overflow-hidden rounded-lg"
                  >
                    <div className="w-full h-full relative">
                      <Image
                        src={img}
                        alt={item.title}
                        fill
                        sizes="(max-width: 640px) 128px, 176px"
                        className="object-cover group-hover:scale-105 transition"
                        unoptimized
                      />
                    </div>
                  </a>
                  {/* テキスト */}

                  <div className="flex flex-col justify-between flex-1 min-w-0">
                    <div className="min-w-0">
                      <a href={item.workUrl} target="_blank" rel="noopener noreferrer">
                        <h2 className="text-sm sm:text-base md:text-lg font-bold leading-snug line-clamp-2 h-[2.6em] overflow-hidden group-hover:underline">
                          {item.title}
                        </h2>
                      </a>

                      <div className="flex items-center justify-between mt-1 gap-2">
                        <p className="text-xs sm:text-sm text-foreground font-medium truncate">
                          {item.creator}
                        </p>

                        {item.service && item.service !== "その他" && (
                          <span className="text-xs px-2 py-1 rounded-full bg-base-200 text-foreground shrink-0">
                            {item.service}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 sm:mt-3 flex flex-col gap-2 w-full">
                      {item.originalUrl && (
                        <div className="bg-base-200 px-3 py-2 rounded-lg text-xs text-muted w-full min-w-0">
                          <a
                            href={item.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block truncate underline hover:text-foreground"
                          >
                            元作品を見る
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {/* 無限スクロール監視用 */}
      {displayData.length > visibleCount && <div ref={loadMoreRef} className="h-10 w-full" />}
    </div>
  );
}
