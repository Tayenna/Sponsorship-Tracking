import type { CommitmentStatus, SponsorshipMemo } from "../types/memo";

export const PROGRAM_OPTIONS = [
  "Buletin Utama (TV3)",
  "Malaysia Hari Ini (TV3)",
  "Majalah 3 (TV3)",
] as const;

export function normalizeStatus(status: string): CommitmentStatus {
  if (status === "Selesai" || status === "Completed") return "Completed";
  if (status === "Sedang Berjalan" || status === "In Progress")
    return "In Progress";
  return "Not Aired";
}

export function normalizeUnitLabel(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes("kapsul")) return "Capsules Aired";
  if (lower.includes("segmen")) return "Segments Aired";
  if (lower.includes("slot")) return "Slots Aired";
  return label;
}

export function normalizeProgramName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("buletin utama")) return "Buletin Utama (TV3)";
  if (lower.includes("malaysia hari ini") || lower.includes("mhi"))
    return "Malaysia Hari Ini (TV3)";
  if (lower.includes("majalah 3")) return "Majalah 3 (TV3)";
  return name.trim();
}

export function getShortProgramLabel(name: string): string {
  const normalized = normalizeProgramName(name);
  if (normalized === "Buletin Utama (TV3)") return "Buletin Utama";
  if (normalized === "Malaysia Hari Ini (TV3)") return "Malaysia Hari Ini";
  if (normalized === "Majalah 3 (TV3)") return "Majalah 3";
  return normalized.replace(/\s*\(TV3\)\s*$/i, "");
}

export function formatRM(amount: number): string {
  return (
    "RM " +
    amount.toLocaleString("en-MY", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function formatShortRM(amount: number): string {
  if (amount >= 1000 && amount % 1000 === 0) {
    return `RM ${amount / 1000}k`;
  }
  return formatRM(amount);
}

export function getMemoAirtimeTotal(memo: SponsorshipMemo): number {
  return memo.tvBenefits.reduce((sum, item) => sum + item.tvInvestment, 0);
}

export function getMemoProductionTotal(memo: SponsorshipMemo): number {
  return memo.productionItems.reduce((sum, item) => sum + item.actualCost, 0);
}

export function getMemoMediaValueTotal(memo: SponsorshipMemo): number {
  return memo.tvBenefits.reduce((sum, item) => sum + item.mediaValue, 0);
}

export function getMemoGrandTotalTv(memo: SponsorshipMemo): number {
  return getMemoAirtimeTotal(memo) + getMemoProductionTotal(memo);
}

export function getProgramAirtimeForMemo(
  memo: SponsorshipMemo,
  activeProgram: string
): number {
  return memo.tvBenefits
    .filter(
      (b) => normalizeProgramName(b.programme) === normalizeProgramName(activeProgram)
    )
    .reduce((sum, b) => sum + b.tvInvestment, 0);
}

export function getProgramMediaValueForMemo(
  memo: SponsorshipMemo,
  activeProgram: string
): number {
  return memo.tvBenefits
    .filter(
      (b) => normalizeProgramName(b.programme) === normalizeProgramName(activeProgram)
    )
    .reduce((sum, b) => sum + b.mediaValue, 0);
}

export function memoIncludesProgram(
  memo: SponsorshipMemo,
  activeProgram: string
): boolean {
  return memo.tvBenefits.some(
    (b) => normalizeProgramName(b.programme) === normalizeProgramName(activeProgram)
  );
}

export function getMemoProgress(memo: SponsorshipMemo): {
  completed: number;
  total: number;
  percent: number;
} {
  const allItems = [...memo.tvBenefits, ...memo.productionItems];
  const total = allItems.length;
  if (total === 0) return { completed: 0, total: 0, percent: 0 };
  const completed = allItems.filter(
    (item) => normalizeStatus(item.status) === "Completed"
  ).length;
  const percent = Math.round((completed / total) * 100);
  return { completed, total, percent };
}

export function getMemoOverallStatus(memo: SponsorshipMemo): CommitmentStatus {
  const allItems = [...memo.tvBenefits, ...memo.productionItems];
  if (allItems.length === 0) return "Not Aired";
  const allDone = allItems.every(
    (item) => normalizeStatus(item.status) === "Completed"
  );
  if (allDone) return "Completed";
  const anyStartedOrDone = allItems.some((item) => {
    const s = normalizeStatus(item.status);
    return s === "In Progress" || s === "Completed";
  });
  return anyStartedOrDone ? "In Progress" : "Not Aired";
}

export function getStatusBadgeClasses(status: CommitmentStatus): string {
  const normalized = normalizeStatus(status);
  if (normalized === "In Progress") {
    return "bg-tertiary-fixed text-on-tertiary-fixed-variant";
  }
  if (normalized === "Completed") {
    return "bg-secondary-fixed text-on-secondary-fixed-variant";
  }
  return "bg-surface-container-low text-on-surface-variant";
}

export function formatNowTimestamp(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy}, ${hh}:${min}`;
}

export const MIN_FILTER_YEAR = 2021;

export function getAvailableYears(): number[] {
  const currentYear = Math.max(MIN_FILTER_YEAR, new Date().getFullYear());
  const years: number[] = [];
  for (let y = currentYear; y >= MIN_FILTER_YEAR; y -= 1) {
    years.push(y);
  }
  return years;
}

export function getMemoYear(memo: SponsorshipMemo): number {
  const sources = [
    memo.displayTempohSiaran,
    memo.tempohKempen,
    memo.kodMemo,
    memo.createdAt,
  ];
  for (const src of sources) {
    if (!src) continue;
    const match = src.match(/\b(202[0-9]|203[0-9])\b/);
    if (match) {
      return Number(match[1]);
    }
  }
  return new Date().getFullYear();
}

export interface ClientDirectorySummary {
  klien: string;
  memoCount: number;
  airtimeInvestment: number;
  productionCost: number;
  totalInvestment: number;
  mediaValue: number;
  programmes: string[];
  latestYear: number;
  completedItems: number;
  totalItems: number;
}

export function buildClientDirectory(
  memos: SponsorshipMemo[],
  yearFilter: number | "all",
  programFilter?: string
): ClientDirectorySummary[] {
  const map = new Map<string, ClientDirectorySummary>();

  memos.forEach((memo) => {
    const memoYear = getMemoYear(memo);
    if (yearFilter !== "all" && memoYear !== yearFilter) return;

    const matchingBenefits = programFilter
      ? memo.tvBenefits.filter(
          (b) =>
            normalizeProgramName(b.programme) ===
            normalizeProgramName(programFilter)
        )
      : memo.tvBenefits;

    if (programFilter && matchingBenefits.length === 0) return;

    const airtime = matchingBenefits.reduce(
      (sum, b) => sum + b.tvInvestment,
      0
    );
    const mediaValue = matchingBenefits.reduce(
      (sum, b) => sum + b.mediaValue,
      0
    );
    const prod = getMemoProductionTotal(memo);
    const progress = getMemoProgress(memo);

    const existing = map.get(memo.klien);
    if (!existing) {
      map.set(memo.klien, {
        klien: memo.klien,
        memoCount: 1,
        airtimeInvestment: airtime,
        productionCost: prod,
        totalInvestment: airtime + prod,
        mediaValue,
        programmes: Array.from(
          new Set(matchingBenefits.map((b) => getShortProgramLabel(b.programme)))
        ),
        latestYear: memoYear,
        completedItems: progress.completed,
        totalItems: progress.total,
      });
    } else {
      existing.memoCount += 1;
      existing.airtimeInvestment += airtime;
      existing.productionCost += prod;
      existing.totalInvestment += airtime + prod;
      existing.mediaValue += mediaValue;
      existing.latestYear = Math.max(existing.latestYear, memoYear);
      existing.completedItems += progress.completed;
      existing.totalItems += progress.total;
      matchingBenefits.forEach((b) => {
        const label = getShortProgramLabel(b.programme);
        if (!existing.programmes.includes(label)) {
          existing.programmes.push(label);
        }
      });
    }
  });

  return Array.from(map.values()).sort(
    (a, b) => b.totalInvestment - a.totalInvestment
  );
}
