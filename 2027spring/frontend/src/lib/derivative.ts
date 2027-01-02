import { CONFIG } from "@/config/config";
import { getCurrentPhase, getCurrentPhaseSp } from "@/config/phase";
import { fetchDerivativeSheet, fetchNoteSheet } from "@/lib/fetchSheet";

// 開催前に未設定のシートだけ取得を省略する。設定済みの通信エラーは呼び出し元に伝える。
function skipUnconfiguredSheet(id: string) {
  return getCurrentPhase() === "before" && getCurrentPhaseSp() === "before" &&
    (!id || /^<.*>$/.test(id));
}

async function getCategory(category: string) {
  if (skipUnconfiguredSheet(CONFIG.derivativesheets.spreadsheetId)) return [];
  return fetchDerivativeSheet(category);
}

export async function getDerivativeArrangements() {
  return getCategory(CONFIG.derivativesheets.arrangements.name);
}

export async function getDerivativeCoverSongs() {
  return getCategory(CONFIG.derivativesheets.coversongs.name);
}

export async function getDerivativeIllustrations() {
  return getCategory(CONFIG.derivativesheets.illustrations.name);
}

export async function getDerivativeOthers() {
  return getCategory(CONFIG.derivativesheets.others.name);
}

export async function getDerivativeStreams() {
  return getCategory(CONFIG.derivativesheets.streams.name);
}

export async function getDerivativeArchives() {
  return getCategory(CONFIG.derivativesheets.archive.name);
}

export async function getDerivativeArticles() {
  if (skipUnconfiguredSheet(CONFIG.notesheets.spreadsheetId)) return [];
  return fetchNoteSheet();
}
