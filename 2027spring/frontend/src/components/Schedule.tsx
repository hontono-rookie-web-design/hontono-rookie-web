import { CONFIG } from "@/config/config";
export default function Schedule() {
  const scheduleItems = [
    {
      title: "エキシビジョンステージ(ex)",
      date: "日程未定",
      color: "step-primary",
    },
    {
      title: "作品投稿期間",
      date: "日程未定",
      color: "step-primary",
    },
    {
      title: "予選(Disc)",
      date: "日程未定",
      color: "step-accent",
    },
    {
      title: "決勝(Best)",
      date: "日程未定",
      color: "step-accent",
    },
    {
      title: "結果発表",
      date: "日程未定",
      color: "step-secondary",
    },
  ];

  return (
    <section
      id="schedule"
      className="scroll-mt-16 w-full py-14 md:py-24 bg-base-100 relative overflow-hidden"
    >
      {/* うっすらとした背景装飾 */}

      <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

      <div className="absolute bottom-0 left-0 w-80 h-80 bg-secondary/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2" />

      <div className="max-w-4xl mx-auto px-6 relative z-10">
        <div className="text-center mb-16">
          <h2 className="text-sm font-bold tracking-widest text-secondary uppercase mb-2">
            Schedule
          </h2>
          <h3 className="text-3xl md:text-4xl font-bold text-base-content mb-3">スケジュール</h3>
          <p className="text-base-content/70 text-sm font-medium">
            {CONFIG.event.name}の開催日程は未定です。以下は前回の進行を参考にした仮の構成です。
          </p>
        </div>

        <div className="flex justify-center w-full">
          <ul className="steps steps-vertical lg:steps-horizontal w-full font-medium text-base-content/80">
            {scheduleItems.map((item, index) => (
              <li key={index} className={`step ${item.color} leading-relaxed`}>
                <div className="mt-4 lg:mt-6 text-left lg:text-center p-4">
                  <h4 className="text-lg font-bold text-base-content mb-1">{item.title}</h4>
                  <p className="text-sm text-secondary font-semibold tracking-wide mb-3">
                    {item.date}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        {/* exステージ・SPステージの付記 */}

        <div className="mt-16 p-6 md:p-5 sm:p-8 bg-base-200/80 backdrop-blur-sm rounded-2xl border border-base-300 shadow-sm max-w-3xl mx-auto">
          <h4 className="text-lg font-extrabold text-base-content mb-6 text-center">
            併催ステージ
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-base-100 p-5 rounded-xl border border-primary/10 shadow-sm">
              <h5 className="font-bold text-secondary text-xl tracking-wide mb-2">exステージ</h5>
              <p className="text-xs text-base-content/70 font-semibold mb-3">日程未定</p>

              <p className="text-sm text-base-content/80 leading-relaxed">
                前回は人気投票に参加せず、楽曲を聴き合うための投稿期間を設けました。
              </p>
            </div>

            <div className="bg-base-100 p-5 rounded-xl border border-accent/10 shadow-sm">
              <h5 className="font-bold text-secondary text-xl tracking-wide mb-2">SPステージ</h5>
              <p className="text-xs text-base-content/70 font-semibold mb-3">日程未定</p>
              <p className="text-sm text-base-content/80 leading-relaxed">
                前回は二次創作参加作品を対象に開催しました。今回の参加条件と投稿締切は未定です。
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
