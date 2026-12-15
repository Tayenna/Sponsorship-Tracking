import { useMemo, useState } from "react";
import type { SponsorshipMemo } from "../types/memo";
import {
  formatRM,
  getAvailableYears,
  getMemoProductionTotal,
  getMemoProgress,
  getMemoYear,
  getShortProgramLabel,
  getStatusBadgeClasses,
  normalizeProgramName,
  normalizeStatus,
} from "../utils/formatters";

interface ClientAnnualPanelProps {
  clientName: string;
  allClientNames: string[];
  memos: SponsorshipMemo[];
  activeProgram: string;
  selectedYear: number | "all";
  onChangeYear: (year: number | "all") => void;
  onSelectClient: (clientName: string) => void;
  onClose: () => void;
  onViewMemoDetails: (memoId: string) => void;
}

export function ClientAnnualPanel({
  clientName,
  allClientNames,
  memos,
  activeProgram,
  selectedYear,
  onChangeYear,
  onSelectClient,
  onClose,
  onViewMemoDetails,
}: ClientAnnualPanelProps) {
  const [programScope, setProgramScope] = useState<"all" | "active">("all");
  const availableYears = useMemo(() => getAvailableYears(), []);

  const clientMemos = useMemo(
    () => memos.filter((m) => m.klien === clientName),
    [memos, clientName]
  );

  // Build annual breakdown for every year from 2021 to current year
  const annualRows = useMemo(() => {
    return availableYears.map((year) => {
      const yearMemos = clientMemos.filter((m) => getMemoYear(m) === year);
      let memoCount = 0;
      let airtime = 0;
      let production = 0;
      let mediaValue = 0;
      let completed = 0;
      let totalItems = 0;

      yearMemos.forEach((memo) => {
        const benefits =
          programScope === "active"
            ? memo.tvBenefits.filter(
                (b) =>
                  normalizeProgramName(b.programme) ===
                  normalizeProgramName(activeProgram)
              )
            : memo.tvBenefits;

        if (programScope === "active" && benefits.length === 0) return;

        memoCount += 1;
        airtime += benefits.reduce((s, b) => s + b.tvInvestment, 0);
        mediaValue += benefits.reduce((s, b) => s + b.mediaValue, 0);
        production += getMemoProductionTotal(memo);

        if (programScope === "all") {
          const prog = getMemoProgress(memo);
          completed += prog.completed;
          totalItems += prog.total;
        } else {
          completed += benefits.filter(
            (b) => normalizeStatus(b.status) === "Completed"
          ).length;
          totalItems += benefits.length;
        }
      });

      return {
        year,
        memoCount,
        airtime,
        production,
        totalInvestment: airtime + production,
        mediaValue,
        completed,
        totalItems,
      };
    });
  }, [availableYears, clientMemos, programScope, activeProgram]);

  const maxAnnualInvestment = useMemo(
    () => Math.max(1, ...annualRows.map((r) => r.totalInvestment)),
    [annualRows]
  );

  const filteredSummary = useMemo(() => {
    const targetRows =
      selectedYear === "all"
        ? annualRows
        : annualRows.filter((r) => r.year === selectedYear);

    return targetRows.reduce(
      (acc, r) => ({
        memoCount: acc.memoCount + r.memoCount,
        airtime: acc.airtime + r.airtime,
        production: acc.production + r.production,
        totalInvestment: acc.totalInvestment + r.totalInvestment,
        mediaValue: acc.mediaValue + r.mediaValue,
      }),
      {
        memoCount: 0,
        airtime: 0,
        production: 0,
        totalInvestment: 0,
        mediaValue: 0,
      }
    );
  }, [annualRows, selectedYear]);

  const commitmentRows = useMemo(() => {
    return clientMemos
      .filter(
        (memo) =>
          selectedYear === "all" || getMemoYear(memo) === selectedYear
      )
      .flatMap((memo) => {
        const year = getMemoYear(memo);
        const benefits =
          programScope === "active"
            ? memo.tvBenefits.filter(
                (b) =>
                  normalizeProgramName(b.programme) ===
                  normalizeProgramName(activeProgram)
              )
            : memo.tvBenefits;

        return benefits.map((b) => ({
          memoId: memo.id,
          kodMemo: memo.kodMemo,
          year,
          benefit: b,
        }));
      })
      .sort((a, b) => b.year - a.year);
  }, [clientMemos, selectedYear, programScope, activeProgram]);

  return (
    <section
      aria-label={`Annual Investment Profile for ${clientName}`}
      className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 space-y-6"
    >
      {/* Top Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-outline-variant">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-on-surface-variant hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">
                arrow_back
              </span>
              <span>All Clients</span>
            </button>
            <span className="text-outline-variant">/</span>
            <h2 className="text-[20px] font-semibold text-on-surface tracking-[-0.01em]">
              {clientName}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-[11px] font-semibold text-primary tabular-nums">
              {filteredSummary.memoCount}{" "}
              {filteredSummary.memoCount === 1 ? "Memo" : "Memos"} (
              {selectedYear === "all"
                ? `${availableYears[availableYears.length - 1]}–${availableYears[0]}`
                : selectedYear}
              )
            </span>
          </div>
          <p className="text-[13px] text-on-surface-variant">
            Annual TV investment and broadcast commitment records from 2021 to{" "}
            {availableYears[0]}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick Client Switcher */}
          <select
            aria-label="Select client"
            value={clientName}
            onChange={(e) => onSelectClient(e.target.value)}
            className="bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-1.5 text-[13px] font-medium text-on-surface focus:outline-none focus:border-secondary"
          >
            {allClientNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          {/* Program Scope Toggle */}
          <div className="inline-flex items-center bg-surface-container-low border border-outline-variant rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setProgramScope("all")}
              className={`px-3 py-1 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap ${
                programScope === "all"
                  ? "bg-surface-container-lowest text-primary font-semibold shadow-xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              All TV Programs
            </button>
            <button
              type="button"
              onClick={() => setProgramScope("active")}
              className={`px-3 py-1 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap ${
                programScope === "active"
                  ? "bg-surface-container-lowest text-primary font-semibold shadow-xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {getShortProgramLabel(activeProgram)} Only
            </button>
          </div>

          {/* Year Filter */}
          <select
            aria-label="Filter by year"
            value={selectedYear === "all" ? "all" : String(selectedYear)}
            onChange={(e) =>
              onChangeYear(
                e.target.value === "all" ? "all" : Number(e.target.value)
              )
            }
            className="bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-1.5 text-[13px] font-medium text-primary focus:outline-none focus:border-secondary"
          >
            <option value="all">All Years (2021–{availableYears[0]})</option>
            {availableYears.map((yr) => (
              <option key={yr} value={String(yr)}>
                Year {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 Financial Summary Cards for Selected Client & Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-container-low/60 border border-outline-variant rounded-lg p-4">
          <div className="text-[12px] font-medium text-on-surface-variant">
            TV Airtime Investment
          </div>
          <div className="text-[18px] font-semibold text-on-surface tabular-nums mt-1">
            {formatRM(filteredSummary.airtime)}
          </div>
        </div>
        <div className="bg-surface-container-low/60 border border-outline-variant rounded-lg p-4">
          <div className="text-[12px] font-medium text-on-surface-variant">
            TV Production Cost
          </div>
          <div className="text-[18px] font-semibold text-on-surface tabular-nums mt-1">
            {formatRM(filteredSummary.production)}
          </div>
        </div>
        <div className="bg-primary-fixed/50 border border-primary-fixed-dim rounded-lg p-4">
          <div className="text-[12px] font-medium text-primary">
            Total TV Investment
          </div>
          <div className="text-[18px] font-semibold text-primary tabular-nums mt-1">
            {formatRM(filteredSummary.totalInvestment)}
          </div>
        </div>
        <div className="bg-surface-container-low/60 border border-outline-variant rounded-lg p-4">
          <div className="text-[12px] font-medium text-on-surface-variant">
            Total Media Value
          </div>
          <div className="text-[18px] font-semibold text-on-surface tabular-nums mt-1">
            {formatRM(filteredSummary.mediaValue)}
          </div>
        </div>
      </div>

      {/* Annual Investment Breakdown (2021 - Current Year) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Visual Annual Comparison */}
        <div className="xl:col-span-5 border border-outline-variant rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-on-surface">
              Annual Investment Trend (2021–{availableYears[0]})
            </h3>
            {selectedYear !== "all" && (
              <button
                type="button"
                onClick={() => onChangeYear("all")}
                className="text-[12px] font-medium text-secondary hover:underline"
              >
                Show All Years
              </button>
            )}
          </div>

          <div className="space-y-2.5 pt-1">
            {[...annualRows].reverse().map((row) => {
              const pct =
                row.totalInvestment > 0
                  ? Math.max(
                      6,
                      Math.round(
                        (row.totalInvestment / maxAnnualInvestment) * 100
                      )
                    )
                  : 0;
              const isSelected = selectedYear === row.year;
              return (
                <button
                  key={row.year}
                  type="button"
                  onClick={() =>
                    onChangeYear(isSelected ? "all" : row.year)
                  }
                  className={`w-full text-left p-2 rounded-lg border transition-colors ${
                    isSelected
                      ? "bg-surface-container-low border-secondary"
                      : "bg-surface-container-lowest border-transparent hover:bg-surface-container-low/60"
                  }`}
                >
                  <div className="flex items-center justify-between text-[12px] mb-1">
                    <span
                      className={`font-semibold tabular-nums ${
                        isSelected ? "text-primary" : "text-on-surface"
                      }`}
                    >
                      {row.year}{" "}
                      <span className="font-normal text-on-surface-variant">
                        ({row.memoCount}{" "}
                        {row.memoCount === 1 ? "memo" : "memos"})
                      </span>
                    </span>
                    <span className="font-semibold text-on-surface tabular-nums">
                      {formatRM(row.totalInvestment)}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-surface-container-low rounded-full overflow-hidden border border-outline-variant/60">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isSelected ? "bg-secondary" : "bg-primary-container"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Annual Table */}
        <div className="xl:col-span-7 border border-outline-variant rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-surface-container-low border-b border-outline-variant flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-on-surface">
              Yearly Summary
            </h3>
            <span className="text-[12px] text-on-surface-variant">
              Click a year to filter commitments
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface border-b border-outline-variant text-[12px] font-medium text-on-surface-variant">
                  <th className="py-2.5 px-3">Year</th>
                  <th className="py-2.5 px-3 text-center">Memos</th>
                  <th className="py-2.5 px-3 text-right">TV Airtime</th>
                  <th className="py-2.5 px-3 text-right">TV Production</th>
                  <th className="py-2.5 px-3 text-right">Total TV</th>
                  <th className="py-2.5 px-3 text-right">Media Value</th>
                  <th className="py-2.5 px-3 text-right">Commitments</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant text-[13px]">
                {annualRows.map((row) => {
                  const isSelected = selectedYear === row.year;
                  return (
                    <tr
                      key={row.year}
                      onClick={() =>
                        onChangeYear(isSelected ? "all" : row.year)
                      }
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-surface-container-low font-semibold"
                          : "hover:bg-surface-container-low/50"
                      }`}
                    >
                      <td className="py-2.5 px-3 tabular-nums text-primary font-semibold">
                        {row.year}
                      </td>
                      <td className="py-2.5 px-3 text-center tabular-nums text-on-surface-variant">
                        {row.memoCount}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {formatRM(row.airtime)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-on-surface-variant">
                        {formatRM(row.production)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-on-surface">
                        {formatRM(row.totalInvestment)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-on-surface-variant">
                        {formatRM(row.mediaValue)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {row.totalItems > 0 ? (
                          <span>
                            {row.completed}/{row.totalItems} Completed
                          </span>
                        ) : (
                          <span className="text-on-surface-variant">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Commitment Items List for Selected Client & Year */}
      <div className="border border-outline-variant rounded-lg overflow-hidden">
        <div className="px-4 py-3 bg-surface-container-low border-b border-outline-variant flex items-center justify-between">
          <h3 className="text-[14px] font-semibold text-on-surface">
            TV Program Commitments — {clientName}
          </h3>
          <span className="text-[12px] text-on-surface-variant tabular-nums">
            {commitmentRows.length}{" "}
            {commitmentRows.length === 1 ? "commitment item" : "commitment items"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface border-b border-outline-variant text-[12px] font-medium text-on-surface-variant">
                <th className="py-2.5 px-3">Year</th>
                <th className="py-2.5 px-3">Memo Code</th>
                <th className="py-2.5 px-3">TV Program</th>
                <th className="py-2.5 px-3">Commitment / Deliverable</th>
                <th className="py-2.5 px-3 text-right">TV Investment</th>
                <th className="py-2.5 px-3">Units</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant text-[13px]">
              {commitmentRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 px-4 text-center text-on-surface-variant"
                  >
                    No commitments recorded for {clientName} with the selected
                    year and program filter.
                  </td>
                </tr>
              ) : (
                commitmentRows.map(({ memoId, kodMemo, year, benefit }) => (
                  <tr
                    key={`${memoId}-${benefit.id}`}
                    className="hover:bg-surface-container-low/40 transition-colors"
                  >
                    <td className="py-3 px-3 font-semibold tabular-nums text-primary">
                      {year}
                    </td>
                    <td className="py-3 px-3 font-mono text-[12px] text-on-surface-variant whitespace-nowrap">
                      {kodMemo}
                    </td>
                    <td className="py-3 px-3 font-semibold text-on-surface whitespace-nowrap">
                      {benefit.programme}
                    </td>
                    <td className="py-3 px-3 text-on-surface-variant">
                      <div>{benefit.deliverable}</div>
                      <div className="text-[11px] text-outline tabular-nums">
                        {benefit.period}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-semibold whitespace-nowrap">
                      {formatRM(benefit.tvInvestment)}
                    </td>
                    <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                      {benefit.unitsCompleted}/{benefit.unitsTotal}{" "}
                      {benefit.unitLabel}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClasses(
                          benefit.status
                        )}`}
                      >
                        {normalizeStatus(benefit.status)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onViewMemoDetails(memoId)}
                        className="inline-flex items-center px-2.5 py-1 rounded-lg border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-[12px] font-medium text-on-surface"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
