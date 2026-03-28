import { counselProfileSeeds, GROWTH_STORAGE_KEY } from "./courtroomConstants";
import type { TranscriptItem } from "./reviewSnapshot";
import { extractReason, extractTactics, inferWinner, transcriptLastByNameIncludes } from "./reviewSnapshot";

export type GrowthSide = "plaintiff" | "defendant" | "judge";

export type GrowthRecord = {
  totalHearings: number;
  latestOutcome: "favored" | "unfavorable" | "unclear" | "no-hearing";
  latestReason: string;
  latestTactics: string[];
  archive: string[];
};

export type GrowthStore = Record<GrowthSide, GrowthRecord>;

function createDefaultGrowthRecord(): GrowthRecord {
  return {
    totalHearings: 0,
    latestOutcome: "no-hearing",
    latestReason: "",
    latestTactics: [],
    archive: [],
  };
}

export function loadGrowthStore(): GrowthStore {
  try {
    const raw = localStorage.getItem(GROWTH_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      plaintiff: { ...createDefaultGrowthRecord(), ...parsed.plaintiff },
      defendant: { ...createDefaultGrowthRecord(), ...parsed.defendant },
      judge: { ...createDefaultGrowthRecord(), ...parsed.judge },
    };
  } catch {
    return {
      plaintiff: createDefaultGrowthRecord(),
      defendant: createDefaultGrowthRecord(),
      judge: createDefaultGrowthRecord(),
    };
  }
}

export function saveGrowthStore(store: GrowthStore): void {
  localStorage.setItem(GROWTH_STORAGE_KEY, JSON.stringify(store));
}

export function recordGrowthSnapshot(transcript: TranscriptItem[], growthStore: GrowthStore): GrowthStore {
  const plaintiffAgent = transcriptLastByNameIncludes(transcript, "Plaintiff");
  const defendantAgent = transcriptLastByNameIncludes(transcript, "Defendant");
  const judgeAgent =
    transcript.find((item) => String(item.name || "").includes("裁判结果")) ||
    transcriptLastByNameIncludes(transcript, "Judge");

  const winner = inferWinner(String(judgeAgent?.content || ""));
  const judgeReason = extractReason(String(judgeAgent?.content || "")) || counselProfileSeeds.judge.fallbackReason;

  const next: GrowthStore = {
    plaintiff: { ...growthStore.plaintiff },
    defendant: { ...growthStore.defendant },
    judge: { ...growthStore.judge },
  };

  next.plaintiff.totalHearings += 1;
  next.defendant.totalHearings += 1;
  next.judge.totalHearings += 1;

  next.plaintiff.latestOutcome =
    winner === "plaintiff" ? "favored" : winner === "defendant" ? "unfavorable" : "unclear";
  next.defendant.latestOutcome =
    winner === "defendant" ? "favored" : winner === "plaintiff" ? "unfavorable" : "unclear";
  next.judge.latestOutcome = "unclear";

  next.plaintiff.latestReason = judgeReason;
  next.defendant.latestReason = judgeReason;
  next.judge.latestReason = judgeReason;

  next.plaintiff.latestTactics = extractTactics(
    String(plaintiffAgent?.content || ""),
    [...counselProfileSeeds.plaintiff.baselineTactics]
  );
  next.defendant.latestTactics = extractTactics(
    String(defendantAgent?.content || ""),
    [...counselProfileSeeds.defendant.baselineTactics]
  );
  next.judge.latestTactics = extractTactics(
    String(judgeAgent?.content || ""),
    [...counselProfileSeeds.judge.baselineTactics]
  );

  next.plaintiff.archive = [judgeReason, ...next.plaintiff.archive].filter(Boolean).slice(0, 4);
  next.defendant.archive = [judgeReason, ...next.defendant.archive].filter(Boolean).slice(0, 4);
  next.judge.archive = [judgeReason, ...next.judge.archive].filter(Boolean).slice(0, 4);

  saveGrowthStore(next);
  return next;
}

export function getProfileSnapshot(side: GrowthSide, growthStore: GrowthStore) {
  const seed = counselProfileSeeds[side];
  const dynamic = growthStore[side];

  return {
    version: seed.version,
    specialty: seed.specialty,
    totalHearings: dynamic.totalHearings,
    latestOutcome: dynamic.latestOutcome,
    latestReason: dynamic.latestReason || seed.fallbackReason,
    tactics: dynamic.latestTactics.length ? dynamic.latestTactics : [...seed.baselineTactics],
    archive: dynamic.archive.length ? dynamic.archive : [seed.fallbackReason],
  };
}
