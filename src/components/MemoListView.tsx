import { useMemo, useState } from "react";
import type { SponsorshipMemo } from "../types/memo";
import {
  formatRM,
  getMemoGrandTotalTv,
  getMemoOverallStatus,
  getMemoProgress,
  getShortProgramLabel,
  getStatusBadgeClasses,
} from "../utils/formatters";

interface MemoListViewProps {
  memos: SponsorshipMemo[];
  onViewMemoDetails: (memoId: string) => void;
  onStartUpload: () => void;
  onDeleteMemo: (memoId: string) => void;
}

export function MemoListView({
  memos,
  onViewMemoDetails,
  onStartUpload,
  onDeleteMemo,
}: MemoListViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return memos;
    return memos.filter(
      (m) =>
        m.klien.toLowerCase().includes(q) ||
        m.kodMemo.toLowerCase().includes(q) ||
        m.salesPerson.toLowerCase().includes(q) ||
        m.tvBenefits.some((b) => b.programme.toLowerCase().includes(q))
    );
  }, [memos, searchQuery]);

  return (
    <main className="flex-1 p-6 space-y-6 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:w-96">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search client, memo code, sales person..."
            className="w-full pl-10 pr-4 py-2 bg-surface-container-lowest border border-outline-variant rounded-lg text-[14px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-secondary focus:ring-2 focus:ring-surface-container-low"
          />
        </div>

        <div className="flex items-center gap-3">
          <span className="text-[13px] text-on-surface-variant tabular-nums">
            {filtered.length} of {memos.length} TV Memos
          </span>
          <button
            type="button"
            onClick={onStartUpload}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-container hover:bg-secondary text-on-primary text-[13px] font-medium transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">
              upload_file
            </span>
            <span>Upload New PDF</span>
          </button>
        </div>
      </div>

      <section className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant">
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Memo Code
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Client &amp; TV Programs
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Sales Person
                </th>
                <th className="py-3 px-4 text-[12px] font-medium text-on-surface-variant whitespace-nowrap">
                  Campaign Period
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
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center">
                    <div className="flex flex-col items-center gap-2.5 max-w-md mx-auto">
                      <span className="material-symbols-outlined text-on-surface-variant text-[32px]">
                        inbox
                      </span>
                      <p className="text-[14px] font-semibold text-on-surface">
                        {memos.length === 0
                          ? "No sponsorship memos recorded yet"
                          : "No matching memos found"}
                      </p>
                      <p className="text-[13px] text-on-surface-variant">
                        Upload a Sponsorship Memo PDF or enter details manually
                        to start tracking actual campaigns.
                      </p>
                      <button
                        type="button"
                        onClick={onStartUpload}
                        className="mt-1 px-4 py-2 rounded-lg bg-primary-container hover:bg-secondary text-on-primary text-[13px] font-medium"
                      >
                        + Upload Memo PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((memo) => {
                  const status = getMemoOverallStatus(memo);
                  const progress = getMemoProgress(memo);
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
                          {memo.tvBenefits.length}{" "}
                          {memo.tvBenefits.length === 1
                            ? "TV Program"
                            : "TV Programs"}
                          : {programList}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-[13px] text-on-surface-variant">
                        {memo.salesPerson}
                      </td>
                      <td className="py-4 px-4 text-[13px] text-on-surface whitespace-nowrap">
                        {memo.tempohKempen}
                      </td>
                      <td className="py-4 px-4 text-[14px] font-semibold text-on-surface text-right tabular-nums whitespace-nowrap">
                        {formatRM(getMemoGrandTotalTv(memo))}
                      </td>
                      <td className="py-4 px-4 text-[13px] text-on-surface tabular-nums whitespace-nowrap">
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
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onViewMemoDetails(memo.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant hover:bg-surface-container-low text-on-surface text-[13px] font-medium transition-colors"
                          >
                            View Details
                          </button>

                          {confirmDeleteId === memo.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteMemo(memo.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-error text-on-error text-[12px] font-semibold hover:opacity-90"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 rounded-lg border border-outline-variant text-[12px] text-on-surface-variant hover:bg-surface-container-low"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(memo.id)}
                              title="Delete memo"
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                delete
                              </span>
                            </button>
                          )}
                        </div>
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
