import type { CommitmentStatus, SponsorshipMemo } from "../types/memo";

export const PROGRAM_OPTIONS = [
  "Buletin Utama (TV3)",
  "Malaysia Hari Ini (TV3)",
  "Majalah 3 (TV3)",
] as const;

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
  const completed = allItems.filter((item) => item.status === "Selesai").length;
  const percent = Math.round((completed / total) * 100);
  return { completed, total, percent };
}

export function getMemoOverallStatus(memo: SponsorshipMemo): CommitmentStatus {
  const allItems = [...memo.tvBenefits, ...memo.productionItems];
  if (allItems.length === 0) return "Belum Siar";
  const allDone = allItems.every((item) => item.status === "Selesai");
  if (allDone) return "Selesai";
  const anyStartedOrDone = allItems.some(
    (item) => item.status === "Sedang Berjalan" || item.status === "Selesai"
  );
  return anyStartedOrDone ? "Sedang Berjalan" : "Belum Siar";
}

export function getStatusBadgeClasses(status: CommitmentStatus): string {
  if (status === "Sedang Berjalan") {
    return "bg-tertiary-fixed text-on-tertiary-fixed-variant";
  }
  if (status === "Selesai") {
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
