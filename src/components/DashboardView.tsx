import { useMemo, useState } from "react";
import type { CommitmentStatus, SponsorshipMemo } from "../types/memo";
import {
  formatRM,
  formatShortRM,
  getMemoGrandTotalTv,
  getMemoOverallStatus,
  getMemoProductionTotal,
  getMemoProgress,
  getProgramAirtimeForMemo,
  getProgramMediaValueForMemo,
  getShortProgramLabel,
  getStatusBadgeClasses,
  memoIncludesProgram,
} from "../utils/formatters";

interface DashboardViewProps {
  memos: SponsorshipMemo[];
  activeProgram: string;
  onViewMemoDetails: (memoId: string) => void;
  onStartUpload: () => void;
}

type StatusFilter = "Semua" | CommitmentStatus;

const FILTER_OPTIONS: StatusFilter[] = [
  "Semua",
  "Belum Siar",
  "Sedang Berjalan",
  "Selesai",
];

export function DashboardView({
  memos,
  activeProgram,
  onViewMemoDetails,
  onStartUpload,
}: DashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("Semua");

  const programMemos = useMemo(
    () => memos.filter((m) => memoIncludesProgram(m, activeProgram)),
    [memos, activeProgram]
  );

  const kpis = useMemo(() => {
    const airtimeInvestment = programMemos.reduce(
      (sum, m) => sum + getProgramAirtimeForMemo(m, activeProgram),
      0
    );
    const productionCost = programMemos.reduce(
      (sum, m) => sum + getMemoProductionTotal(m),
      0
    );
    const totalMediaValue = programMemos.reduce(
      (sum, m) => sum + getProgramMediaValueForMemo(m, activeProgram),
      0
    );
    const totalCampaigns = programMemos.length;
    const actionNeeded = programMemos.filter(
      (m) => getMemoOverallStatus(m) !== "Selesai"
    ).length;

    return {
      airtimeInvestment,
      productionCost,
      totalMediaValue,
      totalCampaigns,
      actionNeeded,
    };
  }, [programMemos, activeProgram]);

  const filteredMemos = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return programMemos.filter((memo) => {
      const status = getMemoOverallStatus(memo);
      const matchesStatus = statusFilter === "Semua" || status === statusFilter;
      const matchesQuery =
        !q ||
        memo.klien.toLowerCase().includes(q) ||
        memo.kodMemo.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [programMemos, searchQuery, statusFilter]);

  const shortProgram = getShortProgramLabel(activeProgram);

  return (
    <main className="flex-1 p-6 space-y-6 max-w-[1440px] w-full mx-auto">
      {/* Top Section: 4 KPI Summary Cards */}
      <section
        aria-label={`Ringkasan KPI ${shortProgram}`}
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
              Komitmen Aktif
            </span>
            <span className="material-symbols-outlined text-primary text-[20px] shrink-0">
              campaign
            </span>
          </div>
          <div className="text-[22px] font-semibold tracking-[-0.015em] text-on-surface flex flex-wrap items-center gap-1.5">
            <span className="tabular-nums">{kpis.totalCampaigns} Kempen</span>
            {kpis.actionNeeded > 0 && (
              <span className="text-[12px] font-medium text-on-tertiary-fixed-variant bg-tertiary-fixed px-2 py-0.5 rounded-full whitespace-nowrap">
                ({kpis.actionNeeded} Perlu Tindakan)
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Middle Toolbar: Search & Filter Pills */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative w-full md:w-96">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama klien atau kod memo..."
            className="w-full pl-10 pr-4 py-2 bg-surface-container-lowest border border-outline-variant rounded-lg text-[14px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container-low"
          />
        </div>

        <div
          aria-label="Penapis Status"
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
                  Kod Memo
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Klien &amp; Program Ditaja
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Tempoh Siaran
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant text-right whitespace-nowrap">
                  Investment (Program Ini)
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant text-right whitespace-nowrap">
                  Total Memo TV
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Kemajuan
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Status
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant text-right whitespace-nowrap">
                  Tindakan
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
                        Tiada rekod memo ditemui untuk {activeProgram}
                      </p>
                      <p className="text-[13px] text-on-surface-variant">
                        Cuba tukar penapis status, padam carian, atau muat naik
                        Sponsorship Memo baharu.
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        {(searchQuery || statusFilter !== "Semua") && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery("");
                              setStatusFilter("Semua");
                            }}
                            className="px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-[13px] font-medium text-on-surface hover:bg-surface-container-low"
                          >
                            Tetap Semula Penapis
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
                        <div className="text-[14px] font-semibold text-on-surface">
                          {memo.klien}
                        </div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant text-[12px]">
                          {memo.tvBenefits.length} Program TV: {programList}
                        </span>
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
                        {progress.completed}/{progress.total} Selesai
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
                          <span>Lihat Butiran</span>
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
