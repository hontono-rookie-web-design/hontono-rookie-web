import { CONFIG } from "@/config/config";
import { EVENT_PHASES, EVENT_PHASES_SP, getCurrentPhase, getCurrentPhaseSp } from "@/config/phase";

/* =========================
   表示フェーズ定義（安全化）
========================= */
export const VIEW_PHASE = {
  BEFORE: "before",
  DURING: "during",
  AFTER: "after",
  COUNTING: "counting",
} as const;

// 公開対象として明示したフェーズ以外は、準決勝・準決勝集計中も含めて公開前とする。
export const VOTE_CONFIG = {
  preliminaries: {
    discLabel: "Disc",
    phaseLabel: "予選",
    basePath: "/submissions/vote/preliminaries",
    videoStatus: CONFIG.videosheets.status.rookie.name,
    videoStage: CONFIG.videosheets.stage.preliminaries,
    voteSheet: CONFIG.voteformssheets.preliminaries.name,
    cutoff: CONFIG.ranking.prelim_cutoff,
    getViewPhase() {
      switch (getCurrentPhase()) {
        case EVENT_PHASES.PRELIM:
          return VIEW_PHASE.DURING;

        case EVENT_PHASES.PRELIM_COUNTING:
          return VIEW_PHASE.COUNTING;

        case EVENT_PHASES.FINAL:
        case EVENT_PHASES.FINAL_COUNTING:
        case EVENT_PHASES.AFTER:
          return VIEW_PHASE.AFTER;

        default:
          return VIEW_PHASE.BEFORE;
      }
    },
  },
  finals: {
    discLabel: "Best",
    phaseLabel: "決勝",
    basePath: "/submissions/vote/finals",
    videoStatus: CONFIG.videosheets.status.rookie.name,
    videoStage: CONFIG.videosheets.stage.finals,
    voteSheet: CONFIG.voteformssheets.finals.name,
    cutoff: CONFIG.ranking.final_cutoff,
    getViewPhase() {
      switch (getCurrentPhase()) {
        case EVENT_PHASES.FINAL:
          return VIEW_PHASE.DURING;

        case EVENT_PHASES.FINAL_COUNTING:
          return VIEW_PHASE.COUNTING;

        case EVENT_PHASES.AFTER:
          return VIEW_PHASE.AFTER;

        default:
          return VIEW_PHASE.BEFORE;
      }
    },
  },
  special: {
    discLabel: "SP",
    phaseLabel: "SPステージ",
    basePath: "/submissions/vote/special",
    videoStatus: CONFIG.videosheets.status.sp.name,
    videoStage: CONFIG.videosheets.stage.sp,
    voteSheet: CONFIG.voteformssheets.sp.name,
    cutoff: CONFIG.ranking.special_cutoff,
    getViewPhase() {
      switch (getCurrentPhaseSp()) {
        case EVENT_PHASES_SP.VOTING:
          return VIEW_PHASE.DURING;

        case EVENT_PHASES_SP.COUNTING:
          return VIEW_PHASE.COUNTING;

        case EVENT_PHASES_SP.AFTER:
          return VIEW_PHASE.AFTER;

        default:
          return VIEW_PHASE.BEFORE;
      }
    },
  },
} as const;

export type VoteStage = keyof typeof VOTE_CONFIG;
