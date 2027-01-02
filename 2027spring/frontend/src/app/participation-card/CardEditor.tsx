"use client";

import { CARD_DRAWING, CARD_OPTIONS, CARD_TEMPLATE, type CardOptionValue } from "@/config/participationCard";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

// Preview and export share the template's native resolution.
// プレビューとPNG出力にはテンプレートの原寸を使う。
const { width: CARD_WIDTH, height: CARD_HEIGHT, src: TEMPLATE_SRC } = CARD_TEMPLATE;

type TextAppearance = {
  color: string;
  fontFamily: string;
  sizeScale: number;
  colorCustomized: boolean;
};

function getCardColor(variable: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;

  const color = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();

  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : fallback;
}

const DEFAULT_TEXT_APPEARANCE: TextAppearance = {
  color: "#42210b",
  fontFamily: "sans-serif",
  sizeScale: 1,
  colorCustomized: false,
};
type CardValues = {
  name: string;
  profileImage: string | null;
  activityHistory: string;
  vocaloid: string;
  genre: string;
  favoriteArtist: string;
  participationStatus: CardOptionValue<"participationStatus"> | "";
  obGeneration: string;
  selectedSNS: CardOptionValue<"sns">[];
  selectedRoles: CardOptionValue<"roles">[];
  selectedActivities: CardOptionValue<"activities">[];
  selectedCategories: CardOptionValue<"categories">[];
  otherCategory: string;
  iconicLine: string;
  textAppearance: TextAppearance;
};

// イベントごとの初期文字色をglobals.cssから取得する
function getDefaultTextColor() {
  return getCardColor("--color-card-default-text", DEFAULT_TEXT_APPEARANCE.color);
}

function getServerDefaultTextColor() {
  return DEFAULT_TEXT_APPEARANCE.color;
}

// 描画色はイベントごとに固定されるため、変更監視は不要
function subscribeCardColor() {
  return () => {};
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("画像を読み込めませんでした。"));
    image.src = src;
  });
}

function loadCachedImage(
  src: string,
  cache: Map<string, Promise<HTMLImageElement>>,
): Promise<HTMLImageElement> {
  const cached = cache.get(src);
  if (cached) return cached;

  const pending = loadImage(src).catch((error: unknown) => {
    cache.delete(src);
    throw error;
  });

  cache.set(src, pending);
  return pending;
}

function drawProfileImage(ctx: CanvasRenderingContext2D, image: HTMLImageElement) {
  const { centerX, centerY, radius } = CARD_DRAWING.profile;
  const diameter = radius * 2;
  const sourceSize = Math.min(image.width, image.height);
  const sourceX = (image.width - sourceSize) / 2;
  const sourceY = (image.height - sourceSize) / 2;

  // Crop the central square before fitting it into the circular frame.
  // 中央の正方形を切り出し、縦横比を保ったまま円形の枠に収める。
  ctx.save();
  try {
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(
      image, sourceX, sourceY, sourceSize, sourceSize,
      centerX - radius, centerY - radius, diameter, diameter,
    );
  } finally {
    ctx.restore();
  }
}

function drawCheck(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  const { lineWidth, lineCap, lineJoin, path } = CARD_DRAWING.checkmark;
  ctx.save();
  try {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = lineCap;
    ctx.lineJoin = lineJoin;
    ctx.beginPath();
    path.forEach(([dx, dy], index) => {
      if (index === 0) ctx.moveTo(x + dx, y + dy);
      else ctx.lineTo(x + dx, y + dy);
    });
    ctx.stroke();
  } finally {
    ctx.restore();
  }
}

// Reserve space for the ellipsis without splitting a surrogate pair.
// サロゲートペアを分割せず、省略記号も含めて欄内に収める。
function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText("…").width > maxWidth) return "";
  const chars = Array.from(text);
  while (chars.length && ctx.measureText(chars.join("") + "…").width > maxWidth) {
    chars.pop();
  }
  return chars.join("") + "…";
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  layout: (typeof CARD_DRAWING.text)[keyof typeof CARD_DRAWING.text],
  appearance: TextAppearance,
) {
  if (!text.trim()) return;
  const { x, y, maxWidth, fontSize, align, fontWeight } = layout;
  // Allow extra shrinking below the 70% slider minimum for narrow fields.
  // 狭い欄ではスライダーの下限（70%）より小さくしてから省略する。
  const minSize = Math.round(fontSize * 0.6);

  ctx.save();
  try {
    ctx.fillStyle = appearance.color;
    ctx.textAlign = align;
    ctx.textBaseline = CARD_DRAWING.textBaseline;

    // Shrink the font first. At the minimum size, truncate without horizontal scaling.
    // まずフォントを縮小し、最小サイズでも収まらない場合は横に圧縮せず省略する。
    let size = Math.max(minSize, Math.round(fontSize * appearance.sizeScale));
    let line = text;
    for (; size >= minSize; size--) {
      ctx.font = `${fontWeight} ${size}px ${appearance.fontFamily}`;
      if (ctx.measureText(text).width <= maxWidth) break;
      if (size === minSize) line = ellipsize(ctx, text, maxWidth);
    }
    const left = align === "left" ? x : x - maxWidth / 2;
    ctx.beginPath();
    ctx.rect(left, 0, maxWidth, ctx.canvas.height);
    ctx.clip();
    ctx.fillText(line, x, y);
  } finally {
    ctx.restore();
  }
}

function limitLines(ctx: CanvasRenderingContext2D, lines: string[], maxLines: number, maxWidth: number) {
  if (lines.length <= maxLines) return lines;
  const visible = lines.slice(0, maxLines);
  visible[maxLines - 1] = ellipsize(ctx, visible[maxLines - 1], maxWidth);
  return visible;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const char of Array.from(paragraph)) {
      const candidate = line + char;
      if (line && ctx.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = char;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines;
}

// Keep the first line and row spacing fixed as the user changes font size.
// 文字サイズを変更しても、ひとこと欄の1行目の位置と行間は固定する。
function drawIconicLine(ctx: CanvasRenderingContext2D, iconicLine: string, appearance: TextAppearance) {
  if (!iconicLine.trim()) return;
  const { centerX, startY, maxWidth, fontSize, fontWeight, align, lineHeight, maxLines } =
    CARD_DRAWING.iconicLine;

  ctx.save();
  try {
    ctx.fillStyle = appearance.color;
    ctx.textAlign = align;
    ctx.textBaseline = CARD_DRAWING.textBaseline;
    const size = Math.min(lineHeight, Math.round(fontSize * appearance.sizeScale));
    ctx.font = `${fontWeight} ${size}px ${appearance.fontFamily}`;
    const lines = wrapLines(ctx, iconicLine, maxWidth);
    const visible = limitLines(ctx, lines, maxLines, maxWidth);

    ctx.beginPath();
    ctx.rect(centerX - maxWidth / 2, startY - lineHeight / 2, maxWidth, lineHeight * maxLines);
    ctx.clip();
    visible.forEach((line, index) => {
      ctx.fillText(line, centerX, startY + index * lineHeight);
    });
  } finally {
    ctx.restore();
  }
}

async function renderCard(
  canvas: HTMLCanvasElement,
  values: CardValues,
  imageCache: Map<string, Promise<HTMLImageElement>>,
  isCancelled: () => boolean = () => false,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvasを使用できませんでした。");

  // Wait for all images/fonts before drawing, including on download.
  // 描画の前に、すべての画像やフォントが（ダウンロードを含め）揃うのを待つ。
  const [template, profile] = await Promise.all([
    loadCachedImage(TEMPLATE_SRC, imageCache),
    values.profileImage ? loadCachedImage(values.profileImage, imageCache) : Promise.resolve(null),
    document.fonts?.ready ?? Promise.resolve(),
  ]);

  if (isCancelled()) return;

  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  ctx.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.drawImage(template, 0, 0, CARD_WIDTH, CARD_HEIGHT);

  if (profile) drawProfileImage(ctx, profile);

  const markColor = values.textAppearance.colorCustomized
    ? values.textAppearance.color
    : getCardColor("--color-card-default-mark", "#c34732");

  const { text } = CARD_DRAWING;
  drawFittedText(ctx, values.name, text.name, values.textAppearance);
  drawFittedText(ctx, values.activityHistory, text.activityHistory, values.textAppearance);
  drawFittedText(ctx, values.vocaloid, text.vocaloid, values.textAppearance);
  drawFittedText(ctx, values.genre, text.genre, values.textAppearance);
  drawFittedText(ctx, values.favoriteArtist, text.favoriteArtist, values.textAppearance);

  // Hidden inputs keep their drafts but never appear on the card.
  // 非表示の入力欄は値を保持し、カードには描画しない。
  if (values.participationStatus === "ob") {
    drawFittedText(ctx, values.obGeneration, text.obGeneration, values.textAppearance);
  }
  if (values.selectedCategories.includes("other")) {
    drawFittedText(ctx, values.otherCategory, text.otherCategory, values.textAppearance);
  }

  const drawSelections = <T extends string,>(
    options: readonly { value: T; x: number; y: number }[],
    selected: readonly NoInfer<T>[],
  ) => {
    for (const option of options) {
      if (selected.includes(option.value)) drawCheck(ctx, option.x, option.y, markColor);
    }
  };

  const status = CARD_OPTIONS.participationStatus.find(
    (option) => option.value === values.participationStatus,
  );
  if (status) drawCheck(ctx, status.x, status.y, markColor);
  drawSelections(CARD_OPTIONS.roles, values.selectedRoles);
  drawSelections(CARD_OPTIONS.activities, values.selectedActivities);
  drawSelections(CARD_OPTIONS.categories, values.selectedCategories);
  drawSelections(CARD_OPTIONS.sns, values.selectedSNS);
  drawIconicLine(ctx, values.iconicLine, values.textAppearance);
}

const fieldClass =
  "min-w-0 w-full rounded-lg border border-base-content/30 bg-base-100 px-3 py-2.5 text-base text-base-content";

const sectionClass = "grid min-w-0 grid-cols-1 gap-2";

const choiceClass = "flex cursor-pointer items-center gap-2";

const fieldsetClass = "grid min-w-0 grid-cols-1 gap-2 rounded-lg border border-base-300 p-3.5";

const smallButtonClass =
  "w-fit cursor-pointer rounded-lg border border-base-content/30 bg-base-100 px-3 py-2.5 text-base text-base-content hover:bg-base-200";

function CheckboxGroup<T extends string>({
  legend, options, selected, setSelected, children,
}: {
  legend: string;
  options: readonly { value: T; label: string }[];
  selected: NoInfer<T>[];
  setSelected: React.Dispatch<React.SetStateAction<NoInfer<T>[]>>;
  children?: React.ReactNode;
}) {
  function toggle(value: T) {
    setSelected((previous) =>
      previous.includes(value) ? previous.filter((item) => item !== value) : [...previous, value],
    );
  }

  return (
    <fieldset className={fieldsetClass}>
      <legend className="font-bold">{legend}（複数選択可）</legend>
      <div className="flex flex-wrap gap-x-[22px] gap-y-3">
        {options.map(({ value, label }) => (
          <label key={value} className={choiceClass}>
            <input
              type="checkbox"
              className="accent-primary"
              value={value}
              checked={selected.includes(value)}
              onChange={() => toggle(value)}
            />
            {label}
          </label>
        ))}
      </div>
      {children}
    </fieldset>
  );
}

export default function CardEditor({ eventName }: { eventName: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageCacheRef = useRef(new Map<string, Promise<HTMLImageElement>>());
  const [name, setName] = useState("");
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [activityHistory, setActivityHistory] = useState("");
  const [vocaloid, setVocaloid] = useState("");
  const [genre, setGenre] = useState("");
  const [favoriteArtist, setFavoriteArtist] = useState("");
  const [participationStatus, setParticipationStatus] = useState<CardValues["participationStatus"]>("");
  const [obGeneration, setObGeneration] = useState("");
  const [selectedSNS, setSelectedSNS] = useState<CardValues["selectedSNS"]>([]);
  const [selectedRoles, setSelectedRoles] = useState<CardValues["selectedRoles"]>([]);
  const [selectedActivities, setSelectedActivities] = useState<CardValues["selectedActivities"]>([]);
  const [selectedCategories, setSelectedCategories] = useState<CardValues["selectedCategories"]>([]);
  const [otherCategory, setOtherCategory] = useState("");
  const [iconicLine, setIconicLine] = useState("");
  const defaultColor = useSyncExternalStore(
    subscribeCardColor,
    getDefaultTextColor,
    getServerDefaultTextColor,
  );

  const [customTextColor, setTextColor] = useState<string | null>(null);
  const [customHexInput, setHexInput] = useState<string | null>(null);

  const textColor = customTextColor ?? defaultColor;
  const hexInput = customHexInput ?? defaultColor;
  const [colorCustomized, setColorCustomized] = useState(false);

  const [textFont, setTextFont] = useState(DEFAULT_TEXT_APPEARANCE.fontFamily);

  const [textSize, setTextSize] = useState(100);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const isHexValid = /^#[0-9a-fA-F]{6}$/.test(hexInput);

  const values = useMemo<CardValues>(
    () => ({
      name,
      profileImage,
      activityHistory,
      vocaloid,
      genre,
      favoriteArtist,
      participationStatus,
      obGeneration,
      selectedSNS,
      selectedRoles,
      selectedActivities,
      selectedCategories,
      otherCategory,
      iconicLine,
      textAppearance: {
        color: textColor,
        fontFamily: textFont,
        sizeScale: textSize / 100,
        colorCustomized,
      },
    }),
    [
      name,
      profileImage,
      activityHistory,
      vocaloid,
      genre,
      favoriteArtist,
      participationStatus,
      obGeneration,
      selectedSNS,
      selectedRoles,
      selectedActivities,
      selectedCategories,
      otherCategory,
      iconicLine,
      textColor,
      textFont,
      textSize,
      colorCustomized,
    ],
  );

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderCard(canvas, values, imageCacheRef.current, () => cancelled).catch((err: unknown) => {
      if (!cancelled) {
        console.error("Preview rendering failed:", err);
        setError("プレビューを表示できませんでした。画像ファイルの配置を確認してください。");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [values]);

  useEffect(() => {
    if (!profileImage) return;

    const cache = imageCacheRef.current;
    const objectUrl = profileImage;

    return () => {
      cache.delete(objectUrl);
      URL.revokeObjectURL(objectUrl);
    };
  }, [profileImage]);

  function handleImageUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("PNG、JPG、WebP画像を選択してください。");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("画像サイズは5MB以下にしてください。");
      event.target.value = "";
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setProfileImage(objectUrl);
  }

  async function downloadCard() {
    setError("");
    setExporting(true);
    try {
      // Render again from current React state, not a potentially stale preview.
      // 古くなっている可能性があるプレビューではなく、現在のReact状態から再レンダリングする。
      const exportCanvas = document.createElement("canvas");
      // Match the preview's language for font fallback on the detached canvas.
      // DOM外の保存用キャンバスでもプレビューと同じ言語で代替フォントを選ぶ。
      exportCanvas.lang = document.documentElement.lang;
      await renderCard(exportCanvas, values, imageCacheRef.current);
      const blob = await new Promise<Blob>((resolve, reject) => {
        exportCanvas.toBlob((result) => {
          if (result) resolve(result);
          else reject(new Error("PNG画像を生成できませんでした。"));
        }, "image/png");
      });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = CARD_TEMPLATE.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err) {
      console.error("PNG export failed:", err);
      setError("PNG画像を保存できませんでした。");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-[760px] px-4 pb-16 pt-8 text-inherit">
      <h1 className="mb-2 text-[26px] font-bold">{eventName} 参加表明カードメーカー</h1>
      <p className="mb-3 rounded-lg bg-base-200 p-3 font-semibold">{CARD_TEMPLATE.notice}</p>
      <p className="mb-[22px]">情報を入力して、参加表明カードをPNG画像として保存できます。</p>

      <canvas
        ref={canvasRef}
        width={CARD_WIDTH}
        height={CARD_HEIGHT}
        role="img"
        aria-label="参加表明カードのプレビュー"
        className="mb-7 block h-auto w-full rounded-lg border border-base-300"
      />

      <div className="grid min-w-0 grid-cols-1 gap-[22px]">
        <label className={sectionClass}>
          <strong>名前 / よみかた（最大40文字）</strong>
          <input
            className={fieldClass}
            type="text"
            value={name}
            maxLength={40}
            onChange={(event) => setName(event.target.value)}
            placeholder="名前 / よみかたを入力"
          />
        </label>

        <div className={sectionClass}>
          <label htmlFor="card-avatar">
            <strong>プロフィール画像</strong>
          </label>
          <input
            id="card-avatar"
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleImageUpload}
            className="min-w-0 w-full cursor-pointer rounded-lg border-2 border-base-content/30 bg-base-100 p-2 text-sm file:mr-4 file:cursor-pointer file:rounded-md file:border file:border-primary/40 file:bg-primary/10 file:px-4 file:py-2 file:font-semibold file:text-base-content hover:border-primary/70"
          />
          <small>PNG / JPG / WebP（最大5MB）</small>
          {profileImage && (
            <button
              type="button"
              onClick={() => {
                setError("");
                setProfileImage(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              className={smallButtonClass}
            >
              画像を削除
            </button>
          )}
        </div>

        <CheckboxGroup
          legend="参加タイプ"
          options={CARD_OPTIONS.roles}
          selected={selectedRoles}
          setSelected={setSelectedRoles}
        />
        <CheckboxGroup
          legend="対応可能な活動"
          options={CARD_OPTIONS.activities}
          selected={selectedActivities}
          setSelected={setSelectedActivities}
        />
        <CheckboxGroup
          legend="活動カテゴリー"
          options={CARD_OPTIONS.categories}
          selected={selectedCategories}
          setSelected={setSelectedCategories}
        >
          {selectedCategories.includes("other") && (
            <label className={sectionClass}>
              <span>その他の活動（最大20文字）</span>
              <input
                className={fieldClass}
                type="text"
                value={otherCategory}
                maxLength={20}
                onChange={(event) => setOtherCategory(event.target.value)}
              />
            </label>
          )}
        </CheckboxGroup>

        <fieldset className={fieldsetClass}>
          <legend className="font-bold">参加区分</legend>
          <div className="flex flex-wrap items-center gap-x-[22px] gap-y-3">
            {CARD_OPTIONS.participationStatus.map(({ value, label }) => (
              <label key={value} className={choiceClass}>
                <input
                  type="radio"
                  className="accent-primary"
                  name="participation-status"
                  value={value}
                  checked={participationStatus === value}
                  onChange={() => setParticipationStatus(value)}
                />
                {label}
              </label>
            ))}
            <button
              type="button"
              onClick={() => {
                setParticipationStatus("");
                setObGeneration("");
              }}
              className={smallButtonClass}
            >
              選択を解除
            </button>
          </div>
          {participationStatus === "ob" && (
            <label className={sectionClass}>
              <span>OBの期数（半角数字3桁まで）</span>
              <input
                className={fieldClass}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={3}
                value={obGeneration}
                onChange={(event) => setObGeneration(event.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
              />
            </label>
          )}
        </fieldset>

        <CheckboxGroup
          legend="SNS"
          options={CARD_OPTIONS.sns}
          selected={selectedSNS}
          setSelected={setSelectedSNS}
        />

        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
          <label className={sectionClass}>
            <strong>活動歴（最大30文字）</strong>
            <input
              className={fieldClass}
              type="text"
              value={activityHistory}
              maxLength={30}
              onChange={(event) => setActivityHistory(event.target.value)}
              placeholder="例：2年"
            />
          </label>
          <label className={sectionClass}>
            <strong>使用ボカロ（最大30文字）</strong>
            <input
              className={fieldClass}
              type="text"
              value={vocaloid}
              maxLength={30}
              onChange={(event) => setVocaloid(event.target.value)}
              placeholder="例：初音ミク"
            />
          </label>
          <label className={sectionClass}>
            <strong>ジャンル（最大30文字）</strong>
            <input
              className={fieldClass}
              type="text"
              value={genre}
              maxLength={30}
              onChange={(event) => setGenre(event.target.value)}
              placeholder="例：ロック"
            />
          </label>
          <label className={sectionClass}>
            <strong>好きなアーティスト（最大30文字）</strong>
            <input
              className={fieldClass}
              type="text"
              value={favoriteArtist}
              maxLength={30}
              onChange={(event) => setFavoriteArtist(event.target.value)}
              placeholder="好きなアーティスト名"
            />
          </label>
        </div>

        <label className={sectionClass}>
          <strong>Iconic Line（ひとこと）</strong>
          <textarea
            className={`${fieldClass} min-h-[110px] resize-y`}
            value={iconicLine}
            maxLength={100}
            rows={CARD_DRAWING.iconicLine.maxLines}
            onChange={(event) => setIconicLine(event.target.value)}
            placeholder="あなたらしい一言を入力してください"
          />
          <small>{iconicLine.length}/100文字・自動改行（表示は最大{CARD_DRAWING.iconicLine.maxLines}行）</small>
        </label>

        <fieldset className={fieldsetClass}>
          <legend className="font-bold">文字のカスタマイズ</legend>

          {/* Font family */}
          <label className={sectionClass}>
            <span>フォント</span>
            <select
              className={fieldClass}
              value={textFont}
              onChange={(event) => setTextFont(event.target.value)}
            >
              <option value="sans-serif">ゴシック体</option>
              <option value="serif">明朝体</option>
              <option value="monospace">等幅フォント</option>
            </select>
          </label>

          {/* Text color */}
          <div className={sectionClass}>
            <label htmlFor="card-text-color">文字・マークの色</label>

            <div className="flex flex-wrap items-center gap-3">
              <input
                id="card-text-color"
                type="color"
                value={textColor}
                onChange={(event) => {
                  const color = event.target.value;
                  setTextColor(color);
                  setHexInput(color.toUpperCase());
                  setColorCustomized(true);
                }}
                className="h-10 w-16 cursor-pointer rounded-lg border border-base-content/30 bg-base-100 p-1"
              />

              <input
                type="text"
                aria-label="HEXカラーコード"
                aria-invalid={!isHexValid}
                aria-describedby={!isHexValid ? "card-hex-error" : undefined}
                value={hexInput}
                maxLength={7}
                placeholder="#FF69B4"
                onChange={(event) => {
                  const value = event.target.value;
                  setHexInput(value);

                  if (/^#[0-9a-fA-F]{6}$/.test(value)) {
                    setTextColor(value);
                    setColorCustomized(true);
                  }
                }}
                className={`${fieldClass} w-40 font-mono`}
              />
            </div>

            {!isHexValid && (
              <small id="card-hex-error" role="alert" className="text-error">
                有効なHEXカラーコードを入力してください（例：#FF69B4）。
              </small>
            )}

            <small className="opacity-70">HEXカラーコード（例：#FF69B4）を直接入力できます。</small>
          </div>

          {/* Font size */}
          <div className={sectionClass}>
            <label htmlFor="card-text-size">文字サイズ：{textSize}%</label>
            <input
              id="card-text-size"
              type="range"
              min={70}
              max={130}
              step={5}
              value={textSize}
              onChange={(event) => setTextSize(Number(event.target.value))}
              className="w-full cursor-pointer accent-primary"
            />
            <div className="flex justify-between text-xs opacity-70">
              <span>70%</span>
              <span>100%</span>
              <span>130%</span>
            </div>
          </div>

          {/* Reset */}
          <button
            type="button"
            onClick={() => {
              setTextColor(null);
              setHexInput(null);
              setColorCustomized(false);
              setTextFont(DEFAULT_TEXT_APPEARANCE.fontFamily);
              setTextSize(100);
            }}
            className={smallButtonClass}
          >
            文字設定をリセット
          </button>

          <small className="opacity-70">
            文字サイズは元のサイズを基準とし、長い文章は枠内に収まるよう自動調整されます。
          </small>
        </fieldset>

        <button
          type="button"
          onClick={downloadCard}
          disabled={exporting}
          className={`w-full rounded-lg bg-success px-5 py-3.5 text-[17px] font-bold text-success-content transition-opacity hover:opacity-90 ${
            exporting ? "cursor-wait opacity-65" : "cursor-pointer"
          }`}
        >
          {exporting ? "PNG画像を作成中…" : "仮デザインのPNG画像を保存"}
        </button>

        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
        <p className="-mt-3 text-[13px] opacity-75">
          画像と入力内容はブラウザ内で処理され、サーバーには送信されません。
        </p>
      </div>
    </div>
  );
}
