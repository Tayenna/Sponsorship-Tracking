import { useEffect, useState } from "react";
import { CommitmentTrackingView } from "./components/CommitmentTrackingView";
import { DashboardView } from "./components/DashboardView";
import { MemoListView } from "./components/MemoListView";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { UploadMemoView } from "./components/UploadMemoView";
import { VerifyExtractionView } from "./components/VerifyExtractionView";
import { SEED_MEMOS } from "./data/seedMemos";
import type {
  AppView,
  ExtractedMemoDraft,
  SponsorshipMemo,
} from "./types/memo";
import { memoIncludesProgram, PROGRAM_OPTIONS } from "./utils/formatters";

const STORAGE_KEY = "tv3_sponsorship_memos_v1";

function loadInitialMemos(): SponsorshipMemo[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as SponsorshipMemo[];
      }
    }
  } catch {
    // Fallback to seed memos if localStorage is unavailable or malformed
  }
  return SEED_MEMOS;
}

export default function App() {
  const [memos, setMemos] = useState<SponsorshipMemo[]>(loadInitialMemos);
  const [activeProgram, setActiveProgram] = useState<string>(
    PROGRAM_OPTIONS[0]
  );
  const [currentView, setCurrentView] = useState<AppView>("dashboard");
  const [selectedMemoId, setSelectedMemoId] = useState<string>(
    () => loadInitialMemos()[0]?.id ?? "memo-tng-2026"
  );
  const [extractedDraft, setExtractedDraft] =
    useState<ExtractedMemoDraft | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(memos));
    } catch {
      // Ignore storage quota issues
    }
  }, [memos]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const activeMemo =
    memos.find((m) => m.id === selectedMemoId) ??
    memos.find((m) => memoIncludesProgram(m, activeProgram)) ??
    memos[0];

  const handleNavigate = (view: AppView) => {
    if (view === "tracking") {
      if (activeMemo) {
        setSelectedMemoId(activeMemo.id);
        setCurrentView("tracking");
      } else {
        setCurrentView("upload");
      }
      return;
    }
    setCurrentView(view);
  };

  const handleViewMemoDetails = (memoId: string) => {
    setSelectedMemoId(memoId);
    setCurrentView("tracking");
  };

  const handleExtracted = (draft: ExtractedMemoDraft) => {
    setExtractedDraft(draft);
    setCurrentView("verify");
  };

  const handleConfirmSaveMemo = (newMemo: SponsorshipMemo) => {
    let savedId = newMemo.id;
    setMemos((prev) => {
      const existingIdx = prev.findIndex(
        (m) => m.kodMemo.toLowerCase() === newMemo.kodMemo.toLowerCase()
      );
      if (existingIdx >= 0) {
        const existing = prev[existingIdx];
        savedId = existing.id;
        const merged: SponsorshipMemo = {
          ...newMemo,
          id: existing.id,
          activityLogs: [
            ...newMemo.activityLogs,
            ...existing.activityLogs.slice(0, 5),
          ],
        };
        const copy = [...prev];
        copy[existingIdx] = merged;
        return copy;
      }
      return [newMemo, ...prev];
    });

    setSelectedMemoId(savedId);
    setExtractedDraft(null);
    setCurrentView("tracking");
    setToastMessage("Rekod berjaya disahkan dan disimpan.");
  };

  const handleUpdateMemo = (updated: SponsorshipMemo) => {
    setMemos((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    setToastMessage("Status komitmen berjaya dikemas kini.");
  };

  const handleDeleteMemo = (memoId: string) => {
    setMemos((prev) => {
      const next = prev.filter((m) => m.id !== memoId);
      if (selectedMemoId === memoId && next[0]) {
        setSelectedMemoId(next[0].id);
      }
      return next;
    });
    setToastMessage("Memo berjaya dipadam.");
  };

  return (
    <div className="bg-surface text-on-surface antialiased min-h-screen flex">
      <Sidebar
        currentView={currentView}
        activeProgram={activeProgram}
        onSelectProgram={(prog) => {
          setActiveProgram(prog);
        }}
        onNavigate={handleNavigate}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 md:ml-64 flex flex-col min-h-screen min-w-0">
        <TopBar
          currentView={currentView}
          activeProgram={activeProgram}
          onOpenMobileMenu={() => setMobileMenuOpen((v) => !v)}
          onStartUpload={() => setCurrentView("upload")}
          onBackFromVerify={() => setCurrentView("upload")}
        />

        {currentView === "dashboard" && (
          <DashboardView
            memos={memos}
            activeProgram={activeProgram}
            onViewMemoDetails={handleViewMemoDetails}
            onStartUpload={() => setCurrentView("upload")}
          />
        )}

        {currentView === "memos" && (
          <MemoListView
            memos={memos}
            onViewMemoDetails={handleViewMemoDetails}
            onStartUpload={() => setCurrentView("upload")}
            onDeleteMemo={handleDeleteMemo}
          />
        )}

        {currentView === "upload" && (
          <UploadMemoView
            onCancel={() => setCurrentView("dashboard")}
            onExtracted={handleExtracted}
          />
        )}

        {currentView === "verify" && extractedDraft && (
          <VerifyExtractionView
            draft={extractedDraft}
            onCancel={() => setCurrentView("upload")}
            onConfirmSave={handleConfirmSaveMemo}
          />
        )}

        {currentView === "tracking" && activeMemo && (
          <CommitmentTrackingView
            memo={activeMemo}
            allMemos={memos}
            onSelectMemo={(id) => setSelectedMemoId(id)}
            onBackToDashboard={() => setCurrentView("dashboard")}
            onUpdateMemo={handleUpdateMemo}
          />
        )}
      </div>

      {/* Subtle Interactive Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-inverse-surface text-inverse-on-surface px-4 py-3 rounded-lg shadow-lg text-[13px] font-medium"
        >
          <span className="material-symbols-outlined text-inverse-primary text-[20px]">
            check_circle
          </span>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
