import { parsePositiveInteger } from "./parsePositiveInteger";

export type VoteCount = {
  group: number;
  count: number | null;
};

export type VoteCountsSheet = {
  voteCounts: VoteCount[];
  updatedAt?: string;
};

type SheetRow = Record<string, unknown>;

const GROUP_COLUMN = "グループID";

function toNumber(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) return null;
  const number = Number(text.replaceAll(",", ""));
  return Number.isSafeInteger(number) ? number : null;
}

// 数字だけの列名や存在しない日付を集計日時と誤認しない。時差のない日時は日本時間。
function timestamp(header: string) {
  const match =
    /^(\d{4})([/-])(\d{1,2})\2(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/i.exec(
      header.trim(),
    );
  if (!match) return NaN;
  const [
    ,
    year,
    ,
    month,
    day,
    hour = "0",
    minute = "00",
    second = "00",
    fraction = "",
    zone = "+09:00",
  ] = match;
  const date = [year, month.padStart(2, "0"), day.padStart(2, "0")].join("-");
  const midnight = Date.parse(date);
  if (
    !Number.isFinite(midnight) ||
    new Date(midnight).toISOString().slice(0, 10) !== date ||
    Number(hour) > 23
  )
    return NaN;
  return Date.parse(
    date + "T" + hour.padStart(2, "0") + ":" + minute + ":" + second + fraction + zone,
  );
}

export function parseVoteCounts(data: unknown): VoteCountsSheet {
  if (!Array.isArray(data)) {
    throw new Error("Invalid vote counts response");
  }

  const rows = data.filter(
    (row): row is SheetRow => typeof row === "object" && row !== null && !Array.isArray(row),
  );

  const headers = new Set(rows.flatMap((row) => Object.keys(row)));
  headers.delete(GROUP_COLUMN);

  let latestColumn: string | undefined;
  let latestTime = -Infinity;
  let duplicateLatest = false;

  for (const header of headers) {
    const time = timestamp(header);

    if (Number.isFinite(time) && time > latestTime) {
      latestColumn = header;
      latestTime = time;
      duplicateLatest = false;
    } else if (time === latestTime) {
      duplicateLatest = true;
    }
  }

  // 異なるタイムゾーン表記でも同じ取得時刻なら、列順で公開値を決めない。
  if (duplicateLatest) throw new Error("Duplicate vote count timestamp");
  if (!latestColumn) {
    return { voteCounts: [] };
  }

  const voteCounts = rows
    .map((row) => ({
      group: parsePositiveInteger(row[GROUP_COLUMN]) ?? 0,
      count: toNumber(row[latestColumn]),
    }))
    .filter((item) => Number.isInteger(item.group) && item.group > 0)
    .sort((a, b) => a.group - b.group);

  if (voteCounts.some((item, index) => item.group === voteCounts[index - 1]?.group)) {
    throw new Error("Duplicate vote count group");
  }

  return {
    voteCounts,
    updatedAt: latestColumn,
  };
}
