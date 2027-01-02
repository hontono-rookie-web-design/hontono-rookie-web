// Recheck the drawing coordinates when the official Spring 2027 artwork replaces this Rookie template.
// 2027春の正式素材への差し替え時は描画座標も確認する。
export const CARD_TEMPLATE = {
  src: "/participation-card/template.png",
  width: 480,
  height: 639,
  filename: "rookie-participation-card-preview.png",
  notice: "現在は本当のルーキー祭り2026秋の参加カードを仮使用しています。保存した画像は2027春の正式なデザインではありません。",
} as const;

type CardOption = {
  value: string;
  label: string;
  x: number;
  y: number;
};

// Each option anchors its checkmark on the original 480 × 639 canvas.
// 各選択肢の座標は、原寸（480 × 639）のキャンバス上でチェックを描く基準点。
export const CARD_OPTIONS = {
  participationStatus: [
    { value: "first", label: "初参加", x: 78, y: 216 },
    { value: "ob", label: "OB", x: 78, y: 260 },
  ],
  roles: [
    { value: "poster", label: "投稿者", x: 270, y: 190 },
    { value: "derivative", label: "二次創作者", x: 341, y: 190 },
    { value: "supporter", label: "応援隊", x: 408, y: 190 },
  ],
  activities: [
    { value: "singing", label: "歌みた対応OK", x: 307, y: 214 },
    { value: "interaction", label: "絡まれOK", x: 380, y: 214 },
  ],
  categories: [
    { value: "vocaloidP", label: "ボカロP", x: 241, y: 240 },
    { value: "illustrator", label: "絵師", x: 290, y: 240 },
    { value: "singer", label: "歌い手", x: 335, y: 240 },
    { value: "other", label: "その他", x: 370, y: 240 },
  ],
  sns: [
    { value: "x", label: "X", x: 286, y: 286 },
    { value: "discord", label: "Discord", x: 334, y: 286 },
    { value: "niconico", label: "ニコニコ", x: 381, y: 286 },
    { value: "youtube", label: "YouTube", x: 307, y: 329 },
    { value: "other", label: "その他", x: 361, y: 329 },
  ],
} as const satisfies Record<string, readonly CardOption[]>;

export type CardOptionValue<Group extends keyof typeof CARD_OPTIONS> =
  (typeof CARD_OPTIONS)[Group][number]["value"];

type TextLayout = {
  x: number;
  y: number;
  maxWidth: number;
  fontSize: number;
  fontWeight: "normal" | "bold";
  align: CanvasTextAlign;
};

const detailStyle = { fontSize: 13, fontWeight: "normal", align: "left" } as const;

export const CARD_DRAWING = {
  profile: { centerX: 152, centerY: 231, radius: 62 },
  checkmark: {
    lineWidth: 4,
    lineCap: "round",
    lineJoin: "round",
    // Offsets from the option anchor, in drawing order.
    // 選択肢の基準点からの相対座標を描画順に並べる。
    path: [[-6, 0], [-1, 6], [8, -8]],
  },
  textBaseline: "middle",
  text: {
    // The Autumn card combines the name and reading on one line.
    // 秋版と同じく、名前とよみかたは同じ行に描く。
    name: { x: 70, y: 345, maxWidth: 195, fontSize: 18, fontWeight: "bold", align: "left" },
    activityHistory: { x: 149, y: 404, maxWidth: 82, ...detailStyle },
    vocaloid: { x: 347, y: 404, maxWidth: 78, ...detailStyle },
    genre: { x: 149, y: 446, maxWidth: 82, ...detailStyle },
    favoriteArtist: { x: 347, y: 446, maxWidth: 78, ...detailStyle },
    // Check these narrow fields visually with custom fonts and sizes.
    // OB選択時の期数と「その他」選択時の活動名は欄が狭いため、フォント・サイズ変更時の収まりを確認する。
    obGeneration: { x: 47, y: 255, maxWidth: 20, fontSize: 16, fontWeight: "bold", align: "center" },
    otherCategory: { x: 397, y: 237, maxWidth: 24, fontSize: 10, fontWeight: "normal", align: "left" },
  } satisfies Record<string, TextLayout>,
  // The first line is centered at y = 500. Verify wrapping after font changes.
  // 1行目の上下中央を y = 500 に合わせる。フォント変更後は折り返し位置を確認する。
  iconicLine: {
    centerX: 240,
    startY: 500,
    maxWidth: 300,
    fontSize: 15,
    fontWeight: "bold",
    align: "center",
    lineHeight: 22,
    maxLines: 4,
  },
} as const;
