import { useMemo, useState } from "react";
import type { CommitmentStatus, SponsorshipMemo } from "../types/memo";
import {
  buildClientDirectory,
  formatRM,
  formatShortRM,
  getAvailableYears,
  getMemoGrandTotalTv,
  getMemoOverallStatus,
  getMemoProductionTotal,
  getMemoProgress,
  getMemoYear,
  getProgramAirtimeForMemo,
  getProgramMediaValueForMemo,
  getShortProgramLabel,
  getStatusBadgeClasses,
  memoIncludesProgram,
} from "../utils/formatters";
import { ClientAnnualPanel } from "./ClientAnnualPanel";

interface DashboardViewProps {
  memos: SponsorshipMemo[];
  activeProgram: string;
  onViewMemoDetails: (memoId: string) => void;
  onStartUpload: () => void;
}

type StatusFilter = "All" | CommitmentStatus;

const FILTER_OPTIONS: StatusFilter[] = [
  "All",
  "Not Aired",
  "In Progress",
  "Completed",
];

export function DashboardView({
  memos,
  activeProgram,
  onViewMemoDetails,
  onStartUpload,
}: DashboardViewProps) {
  const availableYears = useMemo(() => getAvailableYears(), []);
  const [selectedYear, setSelectedYear] = useState<number | "all">(
    () => availableYears[0]
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [selectedClient, setSelectedClient] = useState<string | null>(null);
  const [clientDirectoryScope, setClientDirectoryScope] = useState<
    "program" | "all"
  >("all");

  const programYearMemos = useMemo(
    () =>
      memos.filter(
        (m) =>
          memoIncludesProgram(m, activeProgram) &&
          (selectedYear === "all" || getMemoYear(m) === selectedYear)
      ),
    [memos, activeProgram, selectedYear]
  );

  const kpis = useMemo(() => {
    const airtimeInvestment = programYearMemos.reduce(
      (sum, m) => sum + getProgramAirtimeForMemo(m, activeProgram),
      0
    );
    const productionCost = programYearMemos.reduce(
      (sum, m) => sum + getMemoProductionTotal(m),
      0
    );
    const totalMediaValue = programYearMemos.reduce(
      (sum, m) => sum + getProgramMediaValueForMemo(m, activeProgram),
      0
    );
    const totalCampaigns = programYearMemos.length;
    const actionNeeded = programYearMemos.filter(
      (m) => getMemoOverallStatus(m) !== "Completed"
    ).length;

    return {
      airtimeInvestment,
      productionCost,
      totalMediaValue,
      totalCampaigns,
      actionNeeded,
    };
  }, [programYearMemos, activeProgram]);

  const allClientNames = useMemo(
    () => Array.from(new Set(memos.map((m) => m.klien))).sort(),
    [memos]
  );

  const clientDirectory = useMemo(
    () =>
      buildClientDirectory(
        memos,
        selectedYear,
        clientDirectoryScope === "program" ? activeProgram : undefined
      ),
    [memos, selectedYear, clientDirectoryScope, activeProgram]
  );

  const filteredMemos = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return programYearMemos.filter((memo) => {
      const status = getMemoOverallStatus(memo);
      const matchesStatus = statusFilter === "All" || status === statusFilter;
      const matchesQuery =
        !q ||
        memo.klien.toLowerCase().includes(q) ||
        memo.kodMemo.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [programYearMemos, searchQuery, statusFilter]);

  const shortProgram = getShortProgramLabel(activeProgram);
  const yearLabel =
    selectedYear === "all"
      ? `2021–${availableYears[0]}`
      : String(selectedYear);

  if (selectedClient) {
    return (
      <main className="flex-1 p-6 space-y-6 max-w-[1440px] w-full mx-auto">
        <ClientAnnualPanel
          clientName={selectedClient}
          allClientNames={allClientNames}
          memos={memos}
          activeProgram={activeProgram}
          selectedYear={selectedYear}
          onChangeYear={setSelectedYear}
          onSelectClient={setSelectedClient}
          onClose={() => setSelectedClient(null)}
          onViewMemoDetails={onViewMemoDetails}
        />
      </main>
    );
  }

  return (
    <main className="flex-1 p-6 space-y-6 max-w-[1440px] w-full mx-auto">
      {/* Top Section: 4 KPI Summary Cards */}
      <section
        aria-label={`${shortProgram} KPI Summary (${yearLabel})`}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-on-surface-variant">
              TV Airtime Investment ({shortProgram})
            </span>
            <span className="material-symbols-outlined text-primary text-[20px] shrink-0">
              payments
            </span>
          </div>
          <div className="text-[22px] font-semibold tracking-[-0.015em] text-on-surface tabular-nums">
            {formatRM(kpis.airtimeInvestment)}
          </div>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-on-surface-variant">
              TV Production Cost
            </span>
            <span className="material-symbols-outlined text-primary text-[20px] shrink-0">
              videocam
            </span>
          </div>
          <div className="text-[22px] font-semibold tracking-[-0.015em] text-on-surface tabular-nums">
            {formatRM(kpis.productionCost)}
          </div>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-on-surface-variant">
              Total Media Value
            </span>
            <span className="material-symbols-outlined text-primary text-[20px] shrink-0">
              trending_up
            </span>
          </div>
          <div className="text-[22px] font-semibold tracking-[-0.015em] text-on-surface tabular-nums">
            {formatRM(kpis.totalMediaValue)}
          </div>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-on-surface-variant">
              Active Commitments ({yearLabel})
            </span>
            <span className="material-symbols-outlined text-primary text-[20px] shrink-0">
              campaign
            </span>
          </div>
          <div className="text-[22px] font-semibold tracking-[-0.015em] text-on-surface flex flex-wrap items-center gap-1.5">
            <span className="tabular-nums">
              {kpis.totalCampaigns}{" "}
              {kpis.totalCampaigns === 1 ? "Campaign" : "Campaigns"}
            </span>
            {kpis.actionNeeded > 0 && (
              <span className="text-[12px] font-medium text-on-tertiary-fixed-variant bg-tertiary-fixed px-2 py-0.5 rounded-full whitespace-nowrap">
                ({kpis.actionNeeded} Action Needed)
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Client Directory Section: Click client for annual commitment & investment */}
      <section
        aria-label="Client Directory and Annual Investments"
        className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-on-surface">
              Client Directory &amp; Investments ({yearLabel})
            </h2>
            <p className="text-[12px] text-on-surface-variant">
              Click any client name to view their annual commitments and
              investments from 2021 to {availableYears[0]}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center bg-surface-container-low border border-outline-variant rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setClientDirectoryScope("all")}
                className={`px-3 py-1 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap ${
                  clientDirectoryScope === "all"
                    ? "bg-surface-container-lowest text-primary font-semibold shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                All Programs
              </button>
              <button
                type="button"
                onClick={() => setClientDirectoryScope("program")}
                className={`px-3 py-1 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap ${
                  clientDirectoryScope === "program"
                    ? "bg-surface-container-lowest text-primary font-semibold shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {shortProgram}
              </button>
            </div>

            <select
              aria-label="Filter client investment by year"
              value={selectedYear === "all" ? "all" : String(selectedYear)}
              onChange={(e) =>
                setSelectedYear(
                  e.target.value === "all" ? "all" : Number(e.target.value)
                )
              }
              className="bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-1.5 text-[13px] font-medium text-primary focus:outline-none focus:border-secondary"
            >
              <option value="all">
                All Years (2021–{availableYears[0]})
              </option>
              {availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  Year {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {clientDirectory.length === 0 ? (
          <div className="py-6 text-center text-[13px] text-on-surface-variant border border-dashed border-outline-variant rounded-lg">
            No client investment records found for {yearLabel}.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {clientDirectory.map((client) => (
              <button
                key={client.klien}
                type="button"
                onClick={() => setSelectedClient(client.klien)}
                className="text-left p-4 rounded-lg border border-outline-variant bg-surface hover:bg-surface-container-low hover:border-secondary transition-all duration-150 flex flex-col justify-between gap-3 group"
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-primary group-hover:text-secondary truncate">
                      {client.klien}
                    </div>
                    <div className="text-[12px] text-on-surface-variant mt-0.5 truncate">
                      {client.memoCount}{" "}
                      {client.memoCount === 1 ? "Memo" : "Memos"} ·{" "}
                      {client.programmes.join(", ")}
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant group-hover:text-secondary shrink-0">
                    chevron_right
                  </span>
                </div>

                <div className="pt-2.5 border-t border-outline-variant/70 flex items-end justify-between gap-2 w-full">
                  <div>
                    <div className="text-[11px] text-on-surface-variant">
                      Total TV Investment
                    </div>
                    <div className="text-[15px] font-semibold text-on-surface tabular-nums">
                      {formatRM(client.totalInvestment)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-on-surface-variant">
                      Commitments
                    </div>
                    <div className="text-[12px] font-medium text-on-surface tabular-nums">
                      {client.completedItems}/{client.totalItems} Completed
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Middle Toolbar: Search, Year Selector & Status Filter Pills */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full lg:w-auto">
          <div className="relative w-full sm:w-80">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search client name or memo code..."
              className="w-full pl-10 pr-4 py-2 bg-surface-container-lowest border border-outline-variant rounded-lg text-[14px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container-low"
            />
          </div>

          <select
            aria-label="Filter table by year"
            value={selectedYear === "all" ? "all" : String(selectedYear)}
            onChange={(e) =>
              setSelectedYear(
                e.target.value === "all" ? "all" : Number(e.target.value)
              )
            }
            className="bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[13px] font-medium text-on-surface focus:outline-none focus:border-secondary"
          >
            <option value="all">All Years (2021–{availableYears[0]})</option>
            {availableYears.map((yr) => (
              <option key={yr} value={String(yr)}>
                Year {yr}
              </option>
            ))}
          </select>
        </div>

        <div
          aria-label="Status Filter"
          role="group"
          className="flex flex-wrap items-center gap-2"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setStatusFilter(opt)}
                className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-primary-container text-on-primary"
                    : "bg-surface-container-lowest text-on-surface-variant border border-outline-variant hover:bg-surface-container-low"
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Content: Structured Data Table */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant">
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Memo Code
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Client &amp; Sponsored Programs
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Broadcast Period
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant text-right whitespace-nowrap">
                  Investment (This Program)
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant text-right whitespace-nowrap">
                  Total TV Memo
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Progress
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Status
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {filteredMemos.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center">
                    <div className="flex flex-col items-center gap-3 max-w-md mx-auto">
                      <span className="material-symbols-outlined text-on-surface-variant text-[32px]">
                        inbox
                      </span>
                      <p className="text-[14px] font-semibold text-on-surface">
                        No memo records found for {activeProgram} ({yearLabel})
                      </p>
                      <p className="text-[13px] text-on-surface-variant">
                        Try changing the year or status filter, clearing the
                        search query, or uploading a new Sponsorship Memo.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                        {(searchQuery ||
                          statusFilter !== "All" ||
                          selectedYear !== "all") && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery("");
                              setStatusFilter("All");
                              setSelectedYear("all");
                            }}
                            className="px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-[13px] font-medium text-on-surface hover:bg-surface-container-low"
                          >
                            Show All Years &amp; Filters
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onStartUpload}
                          className="px-4 py-2 rounded-lg bg-primary-container hover:bg-secondary text-on-primary text-[13px] font-medium"
                        >
                          + Upload Memo
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredMemos.map((memo) => {
                  const programInvestment = getProgramAirtimeForMemo(
                    memo,
                    activeProgram
                  );
                  const totalMemoTv = getMemoGrandTotalTv(memo);
                  const prodCost = getMemoProductionTotal(memo);
                  const progress = getMemoProgress(memo);
                  const status = getMemoOverallStatus(memo);
                  const programList = memo.tvBenefits
                    .map((b) => getShortProgramLabel(b.programme))
                    .join(", ");

                  return (
                    <tr
                      key={memo.id}
                      className="hover:bg-surface-container-low/50 transition-colors"
                    >
                      <td className="py-4 px-4 text-[12px] font-medium text-primary whitespace-nowrap font-mono">
                        {memo.kodMemo}
                      </td>
                      <td className="py-4 px-4">
                        <button
                          type="button"
                          onClick={() => setSelectedClient(memo.klien)}
                          className="text-left text-[14px] font-semibold text-on-surface hover:text-secondary hover:underline transition-colors"
                          title={`View annual investment for ${memo.klien}`}
                        >
                          {memo.klien}
                        </button>
                        <div>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant text-[12px]">
                            {memo.tvBenefits.length}{" "}
                            {memo.tvBenefits.length === 1
                              ? "TV Program"
                              : "TV Programs"}
                            : {programList}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-[14px] text-on-surface whitespace-nowrap">
                        {memo.displayTempohSiaran}
                      </td>
                      <td className="py-4 px-4 text-[14px] font-semibold text-on-surface text-right tabular-nums whitespace-nowrap">
                        {formatRM(programInvestment)}
                      </td>
                      <td className="py-4 px-4 text-right tabular-nums whitespace-nowrap">
                        <div className="text-[14px] text-on-surface">
                          {formatRM(totalMemoTv)}
                        </div>
                        {prodCost > 0 && (
                          <div className="text-[12px] text-on-surface-variant">
                            (incl. {formatShortRM(prodCost)} Prod)
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 text-[14px] text-on-surface tabular-nums whitespace-nowrap">
                        {progress.completed}/{progress.total} Completed
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold ${getStatusBadgeClasses(
                            status
                          )}`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewMemoDetails(memo.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant hover:bg-surface-container-low text-on-surface text-[13px] font-medium transition-all duration-150 whitespace-nowrap"
                        >
                          <span>View Details</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
