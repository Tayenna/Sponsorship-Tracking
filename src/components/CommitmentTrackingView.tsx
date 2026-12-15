import { useEffect, useMemo, useRef, useState } from "react";
import {
  loadMemoSourceArchive,
  saveMemoSourceArchive,
  type MemoSourceArchiveView,
} from "../services/memoFirestore";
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
  normalizeStatus,
} from "../utils/formatters";
import { formatArchiveBytes } from "../utils/pdfArchive";
import { PdfCanvasViewer } from "./PdfCanvasViewer";

interface CommitmentTrackingViewProps {
  memo: SponsorshipMemo;
  allMemos: SponsorshipMemo[];
  userId: string;
  isAdmin?: boolean;
  loadingLogs?: boolean;
  onSelectMemo: (memoId: string) => void;
  onBackToDashboard: () => void;
  onUpdateMemo: (
    updated: SponsorshipMemo,
    newLogEntries: ActivityLogEntry[]
  ) => void;
  onArchiveSaved?: (message: string) => void;
}

const STATUS_OPTIONS: CommitmentStatus[] = [
  "Not Aired",
  "In Progress",
  "Completed",
];

export function CommitmentTrackingView({
  memo,
  allMemos,
  userId,
  isAdmin = false,
  loadingLogs = false,
  onSelectMemo,
  onBackToDashboard,
  onUpdateMemo,
  onArchiveSaved,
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

  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveSaving, setArchiveSaving] = useState(false);
  const [archiveData, setArchiveData] = useState<MemoSourceArchiveView | null>(
    null
  );
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [archiveTab, setArchiveTab] = useState<"pdf" | "text">("pdf");
  const [archiveZoom, setArchiveZoom] = useState(1);
  const reattachInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftBenefits(memo.tvBenefits);
    setDraftProductions(memo.productionItems);
    setDraftLogs(memo.activityLogs);
    setSourceModalOpen(false);
    setArchiveData(null);
    setArchiveError(null);
  }, [memo]);

  const handleOpenSourceArchive = async () => {
    setSourceModalOpen(true);
    setArchiveLoading(true);
    setArchiveError(null);
    try {
      const loaded = await loadMemoSourceArchive(memo.id, memo.filename);
      setArchiveData(loaded);
      if (loaded.pdfArrayBuffer) {
        setArchiveTab("pdf");
      } else if (loaded.extractedText) {
        setArchiveTab("text");
      } else {
        setArchiveTab("pdf");
      }
    } catch (err) {
      setArchiveError(
        err instanceof Error
          ? err.message
          : "Unable to load archived PDF source."
      );
    } finally {
      setArchiveLoading(false);
    }
  };

  const handleDownloadArchivedPdf = () => {
    if (!archiveData?.pdfArrayBuffer) return;
    const blob = new Blob([archiveData.pdfArrayBuffer], {
      type: "application/pdf",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = archiveData.filename || memo.filename || "memo.pdf";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleAttachPdfFile = async (file: File | undefined | null) => {
    if (!file) return;
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setArchiveError("Please choose a valid PDF file.");
      return;
    }
    setArchiveSaving(true);
    setArchiveError(null);
    try {
      const arrayBuffer = await file.arrayBuffer();
      let extractedText = archiveData?.extractedText ?? "";
      let totalPages = archiveData?.totalPages ?? 1;

      // Also parse text locally via /api/extract-memo if text archive is still empty
      if (!extractedText) {
        try {
          const bytes = new Uint8Array(arrayBuffer);
          const chunkSize = 0x8000;
          let binary = "";
          for (let i = 0; i < bytes.length; i += chunkSize) {
            binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
          }
          const resp = await fetch("/api/extract-memo", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: file.name,
              mimeType: "application/pdf",
              base64Data: btoa(binary),
            }),
          });
          if (resp.ok) {
            const parsed = await resp.json();
            if (typeof parsed?.extracted?.extractedText === "string") {
              extractedText = parsed.extracted.extractedText;
            }
            if (Number(parsed?.extracted?.totalPages) > 0) {
              totalPages = Number(parsed.extracted.totalPages);
            }
          }
        } catch {
          // Keep existing text if local text refresh fails
        }
      }

      const res = await saveMemoSourceArchive(userId, memo.id, {
        filename: file.name,
        totalPages,
        pdfArrayBuffer: arrayBuffer,
        extractedText,
      });

      const refreshed = await loadMemoSourceArchive(memo.id, file.name);
      setArchiveData(refreshed);
      setArchiveTab("pdf");
      onArchiveSaved?.(
        res.storedCloudBinary
          ? "Compact PDF & compressed text synced to Firebase."
          : "PDF cached locally + compressed text synced to Firebase."
      );
    } catch (err) {
      setArchiveError(
        err instanceof Error ? err.message : "Failed to archive PDF."
      );
    } finally {
      setArchiveSaving(false);
      if (reattachInputRef.current) {
        reattachInputRef.current.value = "";
      }
    }
  };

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
    const completed = allItems.filter(
      (i) => normalizeStatus(i.status) === "Completed"
    ).length;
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
          changes.push(`status updated to ${nextItem.status}`);
        }
        if (prevItem.unitsCompleted !== nextItem.unitsCompleted) {
          changes.push(
            `units updated (${nextItem.unitsCompleted}/${nextItem.unitsTotal} ${nextItem.unitLabel})`
          );
        }
        if (prevItem.notes !== nextItem.notes && nextItem.notes.trim()) {
          changes.push(nextItem.notes.trim());
        } else if (
          prevItem.actualAirDate !== nextItem.actualAirDate &&
          nextItem.actualAirDate
        ) {
          changes.push(`air date ${nextItem.actualAirDate}`);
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
          changes.push(`status updated to ${nextProd.status}`);
        }
        if (prevProd.notes !== nextProd.notes && nextProd.notes.trim()) {
          changes.push(nextProd.notes.trim());
        }
        newEntries.push({
          id: `log-${Date.now()}-${nextProd.id}`,
          subject: `TV Production (${nextProd.productionType})`,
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
        message: "Commitment review saved with no status changes.",
        timestamp: nowTs,
      });
    }

    const updatedLogs = [...newEntries, ...draftLogs];
    setDraftLogs(updatedLogs);

    onUpdateMemo(
      {
        ...memo,
        tvBenefits: draftBenefits,
        productionItems: draftProductions,
        activityLogs: updatedLogs,
      },
      newEntries
    );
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
          <span>← Back to Dashboard</span>
        </button>

        {allMemos.length > 1 && (
          <div className="flex items-center gap-2">
            <label
              htmlFor="memo-switcher"
              className="text-[12px] font-medium text-on-surface-variant"
            >
              Switch Memo:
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
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-[22px] font-semibold tracking-[-0.015em] text-on-surface">
                {memo.klien}
              </h2>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-surface-container-low border border-outline-variant text-[11px] font-semibold text-on-surface-variant font-mono">
                Memo Code: {memo.kodMemo}
              </span>
              <button
                type="button"
                onClick={handleOpenSourceArchive}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-surface-container-low border border-outline-variant hover:border-secondary hover:bg-surface-container text-[12px] font-medium text-primary transition-colors"
              >
                <span className="material-symbols-outlined text-[16px] text-error">
                  picture_as_pdf
                </span>
                <span>View Uploaded PDF</span>
              </button>
            </div>
            {memo.filename && (
              <span className="text-[12px] text-on-surface-variant">
                Source File: {memo.filename}
              </span>
            )}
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
              Overall Commitment Progress
            </span>
            <span className="text-[13px] font-semibold text-primary tabular-nums">
              {progress.percent}% Completed - {progress.completed}/
              {progress.total} {progress.total === 1 ? "Item" : "Items"}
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

      {/* Summary Card: Breakdown of Sponsored Programs in This Memo */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between">
          <h3 className="text-[16px] font-semibold text-on-surface">
            Breakdown of Sponsored Programs in This Memo
          </h3>
          <span className="text-[12px] font-medium text-on-surface-variant">
            {draftBenefits.length}{" "}
            {draftBenefits.length === 1 ? "Active Program" : "Active Programs"}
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
                  Period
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
                      {normalizeStatus(item.status)}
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
                  Total TV Airtime Investment: {formatRM(totalAirtime)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Detailed Interactive Tracking Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {draftBenefits.map((item, idx) => {
          const savedBenefit = memo.tvBenefits.find((b) => b.id === item.id);
          const isLocked =
            !isAdmin &&
            normalizeStatus(savedBenefit?.status ?? "Not Aired") === "Completed";

          return (
            <article
              key={item.id}
              className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-outline-variant">
                  <h4 className="text-[14px] font-semibold text-primary">
                    Program {idx + 1}: {getShortProgramLabel(item.programme)} TV3 —{" "}
                    {formatRM(item.tvInvestment)}
                  </h4>
                  {isLocked && (
                    <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed-variant text-[10px] font-semibold shrink-0">
                      Locked
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[12px] font-medium text-on-surface-variant">
                    Commitment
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
                      Execution Status
                    </label>
                    <select
                      id={`status-${item.id}`}
                      disabled={isLocked}
                      value={normalizeStatus(item.status)}
                      onChange={(e) =>
                        updateBenefitField(
                          item.id,
                          "status",
                          e.target.value as CommitmentStatus
                        )
                      }
                      className="w-full bg-surface-container-lowest disabled:opacity-60 border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container"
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
                      Actual Air Date
                    </label>
                    <input
                      id={`date-${item.id}`}
                      type="text"
                      disabled={isLocked}
                      value={item.actualAirDate}
                      onChange={(e) =>
                        updateBenefitField(
                          item.id,
                          "actualAirDate",
                          e.target.value
                        )
                      }
                      className="w-full bg-surface-container-lowest disabled:opacity-60 border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container"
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
                      disabled={isLocked}
                      aria-label="Decrease unit"
                      onClick={() => handleUnitDelta(item.id, -1)}
                      className="w-7 h-7 rounded bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container-high disabled:opacity-50"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      disabled={isLocked}
                      aria-label="Increase unit"
                      onClick={() => handleUnitDelta(item.id, 1)}
                      className="w-7 h-7 rounded bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container-high disabled:opacity-50"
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
                    Notes
                  </label>
                  <textarea
                    id={`notes-${item.id}`}
                    rows={3}
                    disabled={isLocked}
                    value={item.notes}
                    onChange={(e) =>
                      updateBenefitField(item.id, "notes", e.target.value)
                    }
                    className="w-full bg-surface-container-lowest disabled:opacity-60 border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container"
                  />
                </div>
              </div>
            </article>
          );
        })}

        {draftProductions.map((prod) => {
          const savedProd = memo.productionItems.find((p) => p.id === prod.id);
          const isProdLocked =
            !isAdmin &&
            normalizeStatus(savedProd?.status ?? "Not Aired") === "Completed";

          return (
            <article
              key={prod.id}
              className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-outline-variant">
                  <h4 className="text-[14px] font-semibold text-primary">
                    TV Production ({prod.property}) —{" "}
                    {formatRM(prod.actualCost)}
                  </h4>
                  {isProdLocked && (
                    <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed-variant text-[10px] font-semibold shrink-0">
                      Locked
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[12px] font-medium text-on-surface-variant">
                    Production Item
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
                      Execution Status
                    </label>
                    <select
                      id={`status-${prod.id}`}
                      disabled={isProdLocked}
                      value={normalizeStatus(prod.status)}
                      onChange={(e) =>
                        updateProductionField(
                          prod.id,
                          "status",
                          e.target.value as CommitmentStatus
                        )
                      }
                      className="w-full bg-surface-container-lowest disabled:opacity-60 border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container"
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
                      Completion Date
                    </label>
                    <input
                      id={`date-${prod.id}`}
                      type="text"
                      disabled={isProdLocked}
                      value={prod.completedDate}
                      onChange={(e) =>
                        updateProductionField(
                          prod.id,
                          "completedDate",
                          e.target.value
                        )
                      }
                      className="w-full bg-surface-container-lowest disabled:opacity-60 border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface tabular-nums focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`notes-${prod.id}`}
                    className="block text-[12px] font-medium text-on-surface-variant mb-1"
                  >
                    Notes
                  </label>
                  <textarea
                    id={`notes-${prod.id}`}
                    rows={3}
                    disabled={isProdLocked}
                    value={prod.notes}
                    onChange={(e) =>
                      updateProductionField(prod.id, "notes", e.target.value)
                    }
                    className="w-full bg-surface-container-lowest disabled:opacity-60 border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container"
                  />
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Bottom Section: Activity & Update Log */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-outline-variant">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">
              history
            </span>
            <h3 className="text-[16px] font-semibold text-on-surface">
              Activity &amp; Update Log
            </h3>
          </div>

          <button
            type="button"
            onClick={handleSaveStatusUpdates}
            className="inline-flex items-center justify-center gap-2 bg-primary-container text-on-primary hover:bg-secondary px-5 py-2.5 rounded-lg text-[13px] font-medium transition-all duration-150 active:scale-95 whitespace-nowrap"
          >
            <span>Update Status</span>
          </button>
        </div>

        {loadingLogs && draftLogs.length === 0 ? (
          <div className="py-4 text-[13px] text-on-surface-variant flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] animate-spin">
              progress_activity
            </span>
            <span>Loading activity logs...</span>
          </div>
        ) : draftLogs.length === 0 ? (
          <p className="text-[13px] text-on-surface-variant py-2">
            No execution updates recorded for this memo yet.
          </p>
        ) : (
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
        )}
      </section>

      {/* Lazy Source PDF / Compressed Text Modal */}
      {sourceModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Archived Sponsorship Memo PDF"
          className="fixed inset-0 z-50 bg-scrim/50 flex items-center justify-center p-4"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-2xl w-full max-w-4xl h-[86vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-outline-variant flex flex-wrap items-center justify-between gap-3 bg-surface">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="material-symbols-outlined text-error text-[22px] shrink-0">
                  picture_as_pdf
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold text-on-surface truncate">
                    {archiveData?.filename || memo.filename || memo.kodMemo}
                  </h3>
                  {archiveData && (
                    <p className="text-[11px] text-on-surface-variant truncate">
                      {archiveData.storedInCloudBinary
                        ? `Compact PDF & text synced to Firebase (~${formatArchiveBytes(archiveData.cloudBytesEstimate)})`
                        : archiveData.cachedLocally
                        ? `Space-saver: Original PDF cached locally (${formatArchiveBytes(archiveData.fileSizeBytes)}) + compressed text synced to Firebase (~${formatArchiveBytes(archiveData.cloudBytesEstimate)})`
                        : archiveData.extractedText
                        ? `Compressed text synced to Firebase (~${formatArchiveBytes(archiveData.cloudBytesEstimate)})`
                        : "No PDF copy attached to this memo yet"}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={reattachInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) =>
                    void handleAttachPdfFile(e.target.files?.[0])
                  }
                />

                {archiveData && (
                  <div className="flex items-center bg-surface-container-low rounded-lg p-0.5 border border-outline-variant">
                    <button
                      type="button"
                      onClick={() => setArchiveTab("pdf")}
                      className={`px-2.5 py-1 rounded text-[12px] font-semibold transition-colors ${
                        archiveTab === "pdf"
                          ? "bg-surface-container-lowest text-primary shadow-xs"
                          : "text-on-surface-variant"
                      }`}
                    >
                      Original PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => setArchiveTab("text")}
                      className={`px-2.5 py-1 rounded text-[12px] font-semibold transition-colors ${
                        archiveTab === "text"
                          ? "bg-surface-container-lowest text-primary shadow-xs"
                          : "text-on-surface-variant"
                      }`}
                    >
                      Extracted Text
                    </button>
                  </div>
                )}

                {archiveTab === "pdf" && archiveData?.pdfArrayBuffer && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setArchiveZoom((z) => Math.max(0.75, +(z - 0.1).toFixed(2)))
                      }
                      title="Zoom Out"
                      className="p-1.5 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-container-low"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        zoom_out
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setArchiveZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))
                      }
                      title="Zoom In"
                      className="p-1.5 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-container-low"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        zoom_in
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadArchivedPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-container hover:bg-secondary text-on-primary text-[12px] font-medium"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        download
                      </span>
                      <span>Download PDF</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled={archiveSaving}
                  onClick={() => reattachInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-[12px] font-medium text-on-surface disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    attach_file
                  </span>
                  <span>
                    {archiveSaving
                      ? "Saving..."
                      : archiveData?.pdfArrayBuffer
                      ? "Replace PDF"
                      : "Attach PDF"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSourceModalOpen(false)}
                  aria-label="Close PDF viewer"
                  className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    close
                  </span>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-hidden flex flex-col bg-surface-container-low/50">
              {archiveError && (
                <div className="m-4 bg-error-container/60 border border-error/30 rounded-lg p-3 text-[12px] text-on-error-container">
                  {archiveError}
                </div>
              )}

              {archiveLoading ? (
                <div className="flex-1 flex items-center justify-center gap-2 text-[14px] text-on-surface-variant">
                  <span className="material-symbols-outlined text-[22px] text-primary animate-spin">
                    progress_activity
                  </span>
                  <span>Loading archived document...</span>
                </div>
              ) : archiveTab === "pdf" && archiveData?.pdfArrayBuffer ? (
                <PdfCanvasViewer
                  arrayBuffer={archiveData.pdfArrayBuffer}
                  zoom={archiveZoom}
                />
              ) : archiveTab === "text" && archiveData?.extractedText ? (
                <div className="flex-1 overflow-y-auto p-5">
                  <pre className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 text-[12px] leading-relaxed text-on-surface whitespace-pre-wrap font-mono">
                    {archiveData.extractedText}
                  </pre>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3 max-w-md mx-auto">
                  <span className="material-symbols-outlined text-[40px] text-on-surface-variant">
                    folder_zip
                  </span>
                  <p className="text-[15px] font-semibold text-on-surface">
                    {archiveData?.extractedText
                      ? "Large PDF cached on original upload device"
                      : "No PDF binary stored on this device yet"}
                  </p>
                  <p className="text-[13px] text-on-surface-variant">
                    {archiveData?.extractedText
                      ? "To save Firebase database space, large PDFs are cached locally in the original browser while compressed text is synced in Firebase. Switch to Extracted Text to read the memo or attach the PDF here."
                      : "Attach the Sponsorship Memo PDF so you can view and check it anytime."}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                    {archiveData?.extractedText && (
                      <button
                        type="button"
                        onClick={() => setArchiveTab("text")}
                        className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-[13px] font-medium"
                      >
                        Read Extracted Text
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={archiveSaving}
                      onClick={() => reattachInputRef.current?.click()}
                      className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface text-[13px] font-medium hover:bg-surface-container-low"
                    >
                      Attach PDF Copy
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
