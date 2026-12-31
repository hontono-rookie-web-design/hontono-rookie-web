const eventName = "本当のルーキー祭り2027春";

// 2026秋の仮画像。2027春の素材確定後にロゴとOGPのパス・寸法を更新する。
const logo = { src: "/images/2026autumn_logo.png", width: 2000, height: 1300 };

export const CONFIG = {
  event: {
    name: eventName,
    description: `ボカロPなどの新人クリエイターを対象とした楽曲投稿・投票イベント「${eventName}」の特設サイト`,
  },

  // 2026秋から引き継いだ暫定値。本番運用前に2027春の各ステージの通過条件を確認する。
  ranking: {
    prelim_cutoff: 3,
    final_cutoff: null,
    special_cutoff: 3,
  },

  derivativesheets: {
    spreadsheetId: process.env.SPREADSHEET_ID_DERIVATIVE!,
    streams: { name: "紹介配信予定" },
    archive: { name: "紹介配信アーカイブ" },
    illustrations: { name: "イラスト" },
    arrangements: { name: "アレンジ" },
    coversongs: { name: "歌ってみた" },
    others: { name: "その他" },
  },

  notesheets: {
    spreadsheetId: process.env.SPREADSHEET_ID_NOTES!,
  },

  videosheets: {
    spreadsheetId: process.env.SPREADSHEET_ID_VIDEOS!,
    status: {
      rookie: { name: "ルーキー" },
      ex: { name: "EX" },
      sp: { name: "SP" },
    },
    stage: {
      preliminaries: { group_id: "prelim_group_id", rank: "prelim_rank", name: "予選" },
      finals: { group_id: "final_group_id", rank: "final_rank", name: "決勝" },
      sp: { group_id: "sp_group_id", rank: "sp_rank", name: "sp" },
    },
  },

  voteformssheets: {
    spreadsheetId: process.env.SPREADSHEET_ID_VOTEFORM!,
    preliminaries: { name: "予選" },
    finals: { name: "決勝" },
    sp: { name: "SP" },
  },

  // 人気投票の投票数（途中経過）
  votecountssheets: {
    spreadsheetId: process.env.SPREADSHEET_ID_VOTECOUNTS!,
    preliminaries: { name: "予選" },
    finals: { name: "決勝" },
    // SPの投票数を公開するかは未確定。公開前にシート名も確認する。
    sp: { name: "SP" },
  },

  images: {
    logo,
    defaultIllustration: logo.src,
    // 2027春のOGP画像が確定するまで2026秋の画像を仮使用する。
    ogp: { src: "/images/2026autumn_ogp.png", width: 1280, height: 720 },
  },

  googleAnalyticsId: process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID || "",

  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "",
};
