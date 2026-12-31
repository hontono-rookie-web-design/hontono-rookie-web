import { Link as LinkIcon } from "lucide-react";
import Image from "next/image";

export default function PastEventLink() {
  const events = [
    {
      title: "本当のルーキー祭り2026秋",
      image: "/images/2026autumn_ogp.png",
      url: "https://2026autumn.hontono-rookie-web.workers.dev/",
    },
    {
      title: "本当のルーキー祭り2026春",
      image: "/images/eventFourth.jpg",
      url: "https://hontono-rookie-web-2026spring.vercel.app/",
    },
    {
      title: "本当のルーキー祭り2025秋",
      image: "/images/eventThird.jpg",
      url: "https://hontono-rookie2025autum.onrender.com/index.html",
    },
    {
      title: "本当のルーキー祭り2025",
      image: "/images/eventSecond.jpg",
      url: "https://huyu5masora.wixsite.com/my-site-2",
    },
    {
      title: "本当のルーキー祭り2024",
      image: "/images/eventFirst.jpg",
      url: "https://twipla.jp/events/604493",
    },
  ];

  return (
    <section className="w-full py-12 bg-base-200">
      <div className="max-w-4xl mx-auto px-6">
        {/* タイトル */}

        <div className="flex items-center gap-3 mb-8">
          <LinkIcon className="text-primary w-8 h-8" />
          <h3 className="text-2xl md:text-3xl font-bold text-base-content">過去イベント</h3>
        </div>
        {/* グリッド */}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {events.map((event) => (
            <a
              key={event.url}
              href={event.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group block rounded-2xl overflow-hidden border border-base-300 shadow-sm hover:shadow-md transition-all"
            >
              <div className="relative">
                <Image
                  src={event.image}
                  alt=""
                  width={800}
                  height={320}
                  sizes="(max-width: 640px) 100vw, 50vw"
                  className="w-full h-40 object-cover"
                />
                {/* ホバー演出 */}

                <div className="absolute inset-0 flex items-center justify-center">
                  {/* 背景 */}

                  <div className="absolute inset-0 bg-black/60 transition-all duration-300 group-hover:bg-black/70" />

                  {/* テキストまとめて中央固定 */}

                  <div className="relative flex flex-col items-center justify-center text-center">
                    {/* タイトル */}

                    <span className="text-white text-lg md:text-xl font-bold transition-all duration-300 group-hover:opacity-0 group-hover:-translate-y-2">
                      {event.title}
                    </span>
                    {/* 詳細 */}

                    <span className="absolute text-white text-lg md:text-xl font-bold opacity-0 translate-y-2 transition-all duration-300 group-hover:opacity-100 group-hover:translate-y-0">
                      詳細を見る
                    </span>
                  </div>
                </div>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
