import { useEffect, useMemo, useState } from "react";
import type {
  ActivityLogEntry,
  CommitmentStatus,
  ProductionItem,
  SponsorshipMemo,
  TvBenefitItem,
} from "../types/memo";
import {
  formatNowTimestamp,
  formatRM,
  getMemoAirtimeTotal,
  getMemoMediaValueTotal,
  getMemoProductionTotal,
  getShortProgramLabel,
  getStatusBadgeClasses,
} from "../utils/formatters";

interface CommitmentTrackingViewProps {
  memo: SponsorshipMemo;
  allMemos: SponsorshipMemo[];
  onSelectMemo: (memoId: string) => void;
  onBackToDashboard: () => void;
  onUpdateMemo: (updated: SponsorshipMemo) => void;
}

const STATUS_OPTIONS: CommitmentStatus[] = [
  "Belum Siar",
  "Sedang Berjalan",
  "Selesai",
];

export function CommitmentTrackingView({
  memo,
  allMemos,
  onSelectMemo,
  onBackToDashboard,
  onUpdateMemo,
}: CommitmentTrackingViewProps) {
  const [draftBenefits, setDraftBenefits] = useState<TvBenefitItem[]>(
    memo.tvBenefits
  );
  const [draftProductions, setDraftProductions] = useState<ProductionItem[]>(
    memo.productionItems
  );
  const [draftLogs, setDraftLogs] = useState<ActivityLogEntry[]>(
    memo.activityLogs
  );

  useEffect(() => {
    setDraftBenefits(memo.tvBenefits);
    setDraftProductions(memo.productionItems);
    setDraftLogs(memo.activityLogs);
  }, [memo]);

  const totalAirtime = useMemo(
    () => getMemoAirtimeTotal({ ...memo, tvBenefits: draftBenefits }),
    [memo, draftBenefits]
  );
  const totalProduction = useMemo(
    () =>
      getMemoProductionTotal({ ...memo, productionItems: draftProductions }),
    [memo, draftProductions]
  );
  const totalMediaValue = useMemo(
    () => getMemoMediaValueTotal({ ...memo, tvBenefits: draftBenefits }),
    [memo, draftBenefits]
  );

  const progress = useMemo(() => {
    const allItems = [...draftBenefits, ...draftProductions];
    const total = allItems.length;
    const completed = allItems.filter((i) => i.status === "Selesai").length;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { completed, total, percent };
  }, [draftBenefits, draftProductions]);

  const updateBenefitField = <K extends keyof TvBenefitItem>(
    id: string,
    key: K,
    value: TvBenefitItem[K]
  ) => {
    setDraftBenefits((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [key]: value } : item))
    );
  };

  const handleUnitDelta = (id: string, delta: number) => {
    setDraftBenefits((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextUnits = Math.max(
          0,
          Math.min(item.unitsTotal, item.unitsCompleted + delta)
        );
        return { ...item, unitsCompleted: nextUnits };
      })
    );
  };

  const updateProductionField = <K extends keyof ProductionItem>(
    id: string,
    key: K,
    value: ProductionItem[K]
  ) => {
    setDraftProductions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [key]: value } : item))
    );
  };

  const handleSaveStatusUpdates = () => {
    const nowTs = formatNowTimestamp();
    const newEntries: ActivityLogEntry[] = [];

    draftBenefits.forEach((nextItem) => {
      const prevItem = memo.tvBenefits.find((b) => b.id === nextItem.id);
      if (!prevItem) return;
      if (
        prevItem.status !== nextItem.status ||
        prevItem.unitsCompleted !== nextItem.unitsCompleted ||
        prevItem.notes !== nextItem.notes ||
        prevItem.actualAirDate !== nextItem.actualAirDate
      ) {
        const changes: string[] = [];
        if (prevItem.status !== nextItem.status) {
          changes.push(`status ditukar kepada ${nextItem.status}`);
        }
        if (prevItem.unitsCompleted !== nextItem.unitsCompleted) {
          changes.push(
            `unit dikemas kini (${nextItem.unitsCompleted}/${nextItem.unitsTotal} ${nextItem.unitLabel})`
          );
        }
        if (prevItem.notes !== nextItem.notes && nextItem.notes.trim()) {
          changes.push(nextItem.notes.trim());
        } else if (
          prevItem.actualAirDate !== nextItem.actualAirDate &&
          nextItem.actualAirDate
        ) {
          changes.push(`tarikh siaran ${nextItem.actualAirDate}`);
        }

        newEntries.push({
          id: `log-${Date.now()}-${nextItem.id}`,
          subject: nextItem.programme,
          message: `${changes.join("; ")}.`,
          highlightStatus:
            prevItem.status !== nextItem.status ? nextItem.status : undefined,
          timestamp: nowTs,
        });
      }
    });

    draftProductions.forEach((nextProd) => {
      const prevProd = memo.productionItems.find((p) => p.id === nextProd.id);
      if (!prevProd) return;
      if (
        prevProd.status !== nextProd.status ||
        prevProd.notes !== nextProd.notes ||
        prevProd.completedDate !== nextProd.completedDate
      ) {
        const changes: string[] = [];
        if (prevProd.status !== nextProd.status) {
          changes.push(`status ditukar kepada ${nextProd.status}`);
        }
        if (prevProd.notes !== nextProd.notes && nextProd.notes.trim()) {
          changes.push(nextProd.notes.trim());
        }
        newEntries.push({
          id: `log-${Date.now()}-${nextProd.id}`,
          subject: `Produksi TV (${nextProd.productionType})`,
          message: `${changes.join("; ")}.`,
          highlightStatus:
            prevProd.status !== nextProd.status ? nextProd.status : undefined,
          timestamp: nowTs,
        });
      }
    });

    if (newEntries.length === 0) {
      newEntries.push({
        id: `log-${Date.now()}`,
        subject: memo.klien,
        message: "Semakan rekod komitmen disimpan tanpa perubahan status.",
        timestamp: nowTs,
      });
    }

    const updatedLogs = [...newEntries, ...draftLogs];
    setDraftLogs(updatedLogs);

    onUpdateMemo({
      ...memo,
      tvBenefits: draftBenefits,
      productionItems: draftProductions,
      activityLogs: updatedLogs,
    });
  };

  return (
    <main className="flex-1 p-6 max-w-7xl w-full mx-auto flex flex-col gap-6">
      {/* Top Breadcrumb + Memo Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToDashboard}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-on-surface-variant hover:text-primary transition-colors"
        >
          <span>← Kembali ke Dashboard</span>
        </button>

        {allMemos.length > 1 && (
          <div className="flex items-center gap-2">
            <label
              htmlFor="memo-switcher"
              className="text-[12px] font-medium text-on-surface-variant"
            >
              Tukar Memo:
            </label>
            <select
              id="memo-switcher"
              value={memo.id}
              onChange={(e) => onSelectMemo(e.target.value)}
              className="bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-1.5 text-[13px] font-medium text-on-surface focus:outline-none focus:border-secondary"
            >
              {allMemos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.klien} ({m.kodMemo})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Client Header Card */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-[22px] font-semibold tracking-[-0.015em] text-on-surface">
                {memo.klien}
              </h2>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-surface-container-low border border-outline-variant text-[11px] font-semibold text-on-surface-variant font-mono">
                Kod Memo: {memo.kodMemo}
              </span>
            </div>
          </div>

          {/* Financial Pills */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-[12px] font-medium text-on-surface tabular-nums">
              Total TV Airtime:{" "}
              <span className="font-semibold text-primary">
                {formatRM(totalAirtime)}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-[12px] font-medium text-on-surface tabular-nums">
              TV Production:{" "}
              <span className="font-semibold text-primary">
                {formatRM(totalProduction)}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-primary-fixed border border-primary-fixed-dim text-[12px] font-medium text-primary tabular-nums">
              Total Media Value:{" "}
              <span className="font-semibold">{formatRM(totalMediaValue)}</span>
            </div>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="pt-2 border-t border-outline-variant flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-on-surface-variant">
              Kemajuan Keseluruhan Komitmen
            </span>
            <span className="text-[13px] font-semibold text-primary tabular-nums">
              {progress.percent}% Selesai - {progress.completed}/
              {progress.total} Item
            </span>
          </div>
          <div className="w-full h-2.5 bg-surface-container-low rounded-full overflow-hidden border border-outline-variant">
            <div
              className="h-full bg-primary-container rounded-full transition-all duration-300"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      </section>

      {/* Summary Card: Pecahan Program Ditaja dalam Memo Ini */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between">
          <h3 className="text-[16px] font-semibold text-on-surface">
            Pecahan Program Ditaja dalam Memo Ini
          </h3>
          <span className="text-[12px] font-medium text-on-surface-variant">
            {draftBenefits.length} Program Aktif
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface border-b border-outline-variant">
                <th className="px-6 py-3 text-[12px] font-medium text-on-surface-variant">
                  Program
                </th>
                <th className="px-6 py-3 text-[12px] font-medium text-on-surface-variant">
                  Tempoh
                </th>
                <th className="px-6 py-3 text-[12px] font-medium text-on-surface-variant text-right">
                  TV Investment
                </th>
                <th className="px-6 py-3 text-[12px] font-medium text-on-surface-variant text-right">
                  Media Value
                </th>
                <th className="px-6 py-3 text-[12px] font-medium text-on-surface-variant text-right">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {draftBenefits.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-surface-container-low transition-colors"
                >
                  <td className="px-6 py-3.5 text-[14px] font-semibold text-on-surface">
                    {item.programme}
                  </td>
                  <td className="px-6 py-3.5 text-[14px] text-on-surface-variant tabular-nums">
                    {item.period}
                  </td>
                  <td className="px-6 py-3.5 text-[14px] text-on-surface text-right tabular-nums">
                    {formatRM(item.tvInvestment)}
                  </td>
                  <td className="px-6 py-3.5 text-[14px] text-on-surface text-right tabular-nums">
                    {formatRM(item.mediaValue)}
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold ${getStatusBadgeClasses(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-surface border-t border-outline-variant">
                <td
                  colSpan={5}
                  className="px-6 py-3 text-right text-[14px] font-semibold text-primary tabular-nums"
                >
                  Jumlah TV Airtime Investment: {formatRM(totalAirtime)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Detailed Interactive Tracking Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {draftBenefits.map((item, idx) => (
          <article
            key={item.id}
            className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-outline-variant">
                <h4 className="text-[14px] font-semibold text-primary">
                  Program {idx + 1}: {getShortProgramLabel(item.programme)} TV3
                  — {formatRM(item.tvInvestment)}
                </h4>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-medium text-on-surface-variant">
                  Komitmen
                </span>
                <p className="text-[13px] font-semibold text-on-surface">
                  {item.deliverable}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                <div>
                  <label
                    htmlFor={`status-${item.id}`}
                    className="block text-[12px] font-medium text-on-surface-variant mb-1"
                  >
                    Status Pelaksanaan
                  </label>
                  <select
                    id={`status-${item.id}`}
                    value={item.status}
                    onChange={(e) =>
                      updateBenefitField(
                        item.id,
                        "status",
                        e.target.value as CommitmentStatus
                      )
                    }
                    className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`date-${item.id}`}
                    className="block text-[12px] font-medium text-on-surface-variant mb-1"
                  >
                    Tarikh Siaran Sebenar
                  </label>
                  <input
                    id={`date-${item.id}`}
                    type="text"
                    value={item.actualAirDate}
                    onChange={(e) =>
                      updateBenefitField(
                        item.id,
                        "actualAirDate",
                        e.target.value
                      )
                    }
                    className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container"
                  />
                </div>
              </div>

              {/* Unit Counter */}
              <div className="flex items-center justify-between bg-surface-container-low border border-outline-variant rounded-lg px-3 py-2">
                <span className="text-[12px] font-medium text-on-surface tabular-nums">
                  {item.unitsCompleted} / {item.unitsTotal} {item.unitLabel}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Kurangkan unit"
                    onClick={() => handleUnitDelta(item.id, -1)}
                    className="w-7 h-7 rounded bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container-high"
                  >
                    -
                  </button>
                  <button
                    type="button"
                    aria-label="Tambahkan unit"
                    onClick={() => handleUnitDelta(item.id, 1)}
                    className="w-7 h-7 rounded bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container-high"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor={`notes-${item.id}`}
                  className="block text-[12px] font-medium text-on-surface-variant mb-1"
                >
                  Catatan
                </label>
                <textarea
                  id={`notes-${item.id}`}
                  rows={3}
                  value={item.notes}
                  onChange={(e) =>
                    updateBenefitField(item.id, "notes", e.target.value)
                  }
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container"
                />
              </div>
            </div>
          </article>
        ))}

        {draftProductions.map((prod) => (
          <article
            key={prod.id}
            className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-outline-variant">
                <h4 className="text-[14px] font-semibold text-primary">
                  Produksi TV ({prod.property}) — {formatRM(prod.actualCost)}
                </h4>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-medium text-on-surface-variant">
                  Item Produksi
                </span>
                <p className="text-[13px] font-semibold text-on-surface">
                  {prod.productionType}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                <div>
                  <label
                    htmlFor={`status-${prod.id}`}
                    className="block text-[12px] font-medium text-on-surface-variant mb-1"
                  >
                    Status Pelaksanaan
                  </label>
                  <select
                    id={`status-${prod.id}`}
                    value={prod.status}
                    onChange={(e) =>
                      updateProductionField(
                        prod.id,
                        "status",
                        e.target.value as CommitmentStatus
                      )
                    }
                    className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`date-${prod.id}`}
                    className="block text-[12px] font-medium text-on-surface-variant mb-1"
                  >
                    Tarikh Selesai
                  </label>
                  <input
                    id={`date-${prod.id}`}
                    type="text"
                    value={prod.completedDate}
                    onChange={(e) =>
                      updateProductionField(
                        prod.id,
                        "completedDate",
                        e.target.value
                      )
                    }
                    className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={`notes-${prod.id}`}
                  className="block text-[12px] font-medium text-on-surface-variant mb-1"
                >
                  Catatan
                </label>
                <textarea
                  id={`notes-${prod.id}`}
                  rows={3}
                  value={prod.notes}
                  onChange={(e) =>
                    updateProductionField(prod.id, "notes", e.target.value)
                  }
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container"
                />
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* Bottom Section: Log Aktiviti & Kemas Kini */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-outline-variant">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">
              history
            </span>
            <h3 className="text-[16px] font-semibold text-on-surface">
              Log Aktiviti &amp; Kemas Kini
            </h3>
          </div>

          <button
            type="button"
            onClick={handleSaveStatusUpdates}
            className="inline-flex items-center justify-center gap-2 bg-primary-container text-on-primary hover:bg-secondary px-5 py-2.5 rounded-lg text-[13px] font-medium transition-all duration-150 active:scale-95 whitespace-nowrap"
          >
            <span>Kemas Kini Status</span>
          </button>
        </div>

        <ol className="relative border-l border-outline-variant ml-2.5 flex flex-col gap-4">
          {draftLogs.map((entry, idx) => (
            <li key={entry.id} className="ml-5">
              <span
                className={`absolute -left-1.5 mt-1.5 w-3 h-3 rounded-full border-2 border-surface-container-lowest ${
                  idx === 0
                    ? "bg-primary-container"
                    : idx === 1
                    ? "bg-secondary"
                    : "bg-outline"
                }`}
              />
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <p className="text-[14px] text-on-surface">
                  <span className="font-semibold">{entry.subject}:</span>{" "}
                  {entry.message}
                </p>
                <time className="text-[12px] text-on-surface-variant tabular-nums shrink-0">
                  {entry.timestamp}
                </time>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
