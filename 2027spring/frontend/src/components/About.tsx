import { Music, Star, Users } from "lucide-react";

export default function About() {
  return (
    <section id="about" className="w-full py-14 md:py-24 bg-base-100">
      <div className="max-w-5xl mx-auto px-6">
        <div className="text-center mb-16">
          <h2 className="text-sm font-bold tracking-widest text-secondary uppercase mb-2">About</h2>
          <h3 className="text-3xl md:text-4xl font-bold text-base-content">
            本当のルーキー祭りとは？
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          <div className="flex flex-col items-center text-center p-6 bg-base-100 rounded-3xl shadow-sm border border-base-300 transition-transform hover:-translate-y-1 duration-300">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-6 text-primary">
              <Users size={32} />
            </div>

            <h4 className="text-xl font-bold text-base-content mb-4">初心者の方のための投稿祭です</h4>

            <p className="text-base-content/80 leading-relaxed text-sm">
              このイベントは、
              <strong>“これからのボカロP”が新しい一歩を踏み出すきっかけ</strong>
              になることを大切にしています。
            </p>
          </div>

          <div className="flex flex-col items-center text-center p-6 bg-base-100 rounded-3xl shadow-sm border border-base-300 transition-transform hover:-translate-y-1 duration-300">
            <div className="w-16 h-16 rounded-full bg-secondary/10 flex items-center justify-center mb-6 text-secondary">
              <Music size={32} />
            </div>

            <h4 className="text-xl font-bold text-base-content mb-4">
              楽曲を聴いて楽しむ企画
            </h4>

            <p className="text-base-content/80 leading-relaxed text-sm">
              これまでの開催では、<strong>投稿作品の紹介配信</strong>や
              <strong>人気投票</strong>を実施してきました。
              投稿者以外の方も投票に参加できました。
            </p>
          </div>

          <div className="flex flex-col items-center text-center p-6 bg-base-100 rounded-3xl shadow-sm border border-base-300 transition-transform hover:-translate-y-1 duration-300">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-6 text-primary">
              <Star size={32} />
            </div>

            <h4 className="text-xl font-bold text-base-content mb-4">二次創作を強く歓迎しています</h4>

            <p className="text-base-content/80 leading-relaxed text-sm">
              <strong>歌ってみた、弾いてみた、踊ってみた、ファンアート、紹介配信など</strong>
              、さまざまな形で作品の魅力を伝える活動も大切にしています。
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
