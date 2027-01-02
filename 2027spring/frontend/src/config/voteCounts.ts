import { CONFIG } from "./config";
import { VIEW_PHASE, VOTE_CONFIG, type VoteStage } from "@/components/vote/voteConfig";

// SPの投票数公開は運営の確認が取れるまで無効にする。
const publishSpecial = false;

export const countSheets = {
  preliminaries: CONFIG.votecountssheets.preliminaries.name,
  finals: CONFIG.votecountssheets.finals.name,
  special: CONFIG.votecountssheets.sp.name,
} satisfies Record<VoteStage, string>;

export function canPublishCounts(stage: VoteStage) {
  return (
    Object.hasOwn(VOTE_CONFIG, stage) &&
    (stage !== "special" || publishSpecial) &&
    VOTE_CONFIG[stage].getViewPhase() === VIEW_PHASE.DURING
  );
}

export function publishedCountStages() {
  return (Object.keys(countSheets) as VoteStage[]).filter(canPublishCounts);
}
