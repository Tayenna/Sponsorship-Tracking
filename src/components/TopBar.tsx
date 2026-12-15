import type { AppView } from "../types/memo";

interface TopBarProps {
  currentView: AppView;
  activeProgram: string;
  onOpenMobileMenu: () => void;
  onStartUpload: () => void;
  onBackFromVerify: () => void;
  onRefresh?: () => void;
  syncing?: boolean;
}

export function TopBar({
  currentView,
  activeProgram,
  onOpenMobileMenu,
  onStartUpload,
  onBackFromVerify,
  onRefresh,
  syncing = false,
}: TopBarProps) {
  const titleMap: Record<AppView, string> = {
    dashboard: "Main Dashboard",
    memos: "Memo List",
    upload: "Upload Sponsorship Memo",
    verify: "Review & Confirm Extracted Data",
    tracking: "Commitment Tracking & Execution Log",
  };

  return (
    <header className="sticky top-0 z-20 h-16 px-6 w-full bg-surface-container-lowest border-b border-outline-variant flex justify-between items-center shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="md:hidden p-2 -ml-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
        >
          <span className="material-symbols-outlined text-[20px]">menu</span>
        </button>

        {currentView === "verify" && (
          <button
            type="button"
            onClick={onBackFromVerify}
            title="Back to Upload Memo"
            className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">
              arrow_back
            </span>
          </button>
        )}

        <h1 className="text-[18px] font-semibold text-on-surface tracking-[-0.01em] truncate">
          {titleMap[currentView]}
        </h1>

        {currentView === "dashboard" && (
          <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full bg-surface-container-low text-primary text-[11px] font-semibold border border-outline-variant whitespace-nowrap shrink-0">
            {activeProgram}
          </span>
        )}

        {currentView === "verify" && (
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-secondary-fixed text-on-secondary-fixed-variant whitespace-nowrap shrink-0">
            Pending Confirmation
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={syncing}
            title="Sync latest data from Firestore"
            aria-label="Sync latest data from Firestore"
            className="p-2 rounded-lg border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface-variant hover:text-primary disabled:opacity-50 transition-colors"
          >
            <span
              className={`material-symbols-outlined text-[18px] block ${
                syncing ? "animate-spin" : ""
              }`}
            >
              sync
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={onStartUpload}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-container hover:bg-secondary text-on-primary text-[13px] font-medium transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0"
        >
          <span>+ Upload Memo</span>
        </button>
      </div>
    </header>
  );
}
