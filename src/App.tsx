import { useCallback, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { AuthGate } from "./components/AuthGate";
import { CommitmentTrackingView } from "./components/CommitmentTrackingView";
import { DashboardView } from "./components/DashboardView";
import { MemoListView } from "./components/MemoListView";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { UploadMemoView } from "./components/UploadMemoView";
import {
  VerifyExtractionView,
  type MemoSourceArchivePayload,
} from "./components/VerifyExtractionView";
import { isLegacySampleMemo } from "./data/seedMemos";
import { auth, isBootstrappedAdmin, signOutUser } from "./firebase";
import {
  deleteMemoFromFirestore,
  deleteMultipleMemosFromFirestore,
  ensureUserProfile,
  loadAllUserMemos,
  loadMemoActivityLogs,
  saveMemoSourceArchive,
  saveMemoToFirestore,
  updateMemoCommitmentsInFirestore,
  type UserProfileRecord,
} from "./services/memoFirestore";
import type {
  ActivityLogEntry,
  AppView,
  ExtractedMemoDraft,
  SponsorshipMemo,
} from "./types/memo";
import { memoIncludesProgram, PROGRAM_OPTIONS } from "./utils/formatters";

const LEGACY_LOCAL_KEYS = [
  "tv3_sponsorship_memos_en_v1",
  "tv3_sponsorship_memos_v1",
  "tv3_deleted_seed_ids_v1",
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [, setFatalError] = useState<Error | null>(null);

  const [memos, setMemos] = useState<SponsorshipMemo[]>([]);
  const [loadingMemos, setLoadingMemos] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [clearingSamples, setClearingSamples] = useState(false);
  const [loadedLogMemoIds, setLoadedLogMemoIds] = useState<Set<string>>(
    () => new Set()
  );
  const [loadingLogsMemoId, setLoadingLogsMemoId] = useState<string | null>(
    null
  );

  const [activeProgram, setActiveProgram] = useState<string>(
    PROGRAM_OPTIONS[0]
  );
  const [currentView, setCurrentView] = useState<AppView>("dashboard");
  const [selectedMemoId, setSelectedMemoId] = useState<string>("");
  const [extractedDraft, setExtractedDraft] =
    useState<ExtractedMemoDraft | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const triggerFatalError = useCallback((err: unknown) => {
    const errorObj = err instanceof Error ? err : new Error(String(err));
    setFatalError(() => {
      throw errorObj;
    });
  }, []);

  // Remove any stale legacy browser dummy caches
  useEffect(() => {
    try {
      for (const key of LEGACY_LOCAL_KEYS) {
        localStorage.removeItem(key);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setUserProfile(null);
        setMemos([]);
        setSelectedMemoId("");
        setLoadedLogMemoIds(new Set());
      }
    });
    return unsubscribe;
  }, []);

  const fetchUserWorkspace = useCallback(
    async (authUser: User, isRefresh = false) => {
      if (isRefresh) {
        setSyncing(true);
      } else {
        setLoadingMemos(true);
      }
      try {
        const profile = await ensureUserProfile(authUser);
        setUserProfile(profile);
        const loaded = await loadAllUserMemos(authUser.uid);
        setMemos(loaded);
        setLoadedLogMemoIds(new Set());
        if (loaded.length > 0) {
          setSelectedMemoId((prev) =>
            loaded.some((m) => m.id === prev) ? prev : loaded[0].id
          );
        } else {
          setSelectedMemoId("");
        }
      } catch (err) {
        triggerFatalError(err);
      } finally {
        setLoadingMemos(false);
        setSyncing(false);
      }
    },
    [triggerFatalError]
  );

  useEffect(() => {
    if (!authReady || !user) return;
    void fetchUserWorkspace(user, false);
  }, [authReady, user, fetchUserWorkspace]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const legacySampleMemos = useMemo(
    () => memos.filter(isLegacySampleMemo),
    [memos]
  );

  const activeMemo =
    memos.find((m) => m.id === selectedMemoId) ??
    memos.find((m) => memoIncludesProgram(m, activeProgram)) ??
    memos[0];

  // Lazily fetch activityLogs when viewing a memo in CommitmentTrackingView
  useEffect(() => {
    if (!authReady || !user || currentView !== "tracking" || !activeMemo) {
      return;
    }
    const memoId = activeMemo.id;
    if (loadedLogMemoIds.has(memoId)) return;

    let cancelled = false;
    setLoadingLogsMemoId(memoId);
    loadMemoActivityLogs(user.uid, memoId)
      .then((logs) => {
        if (cancelled) return;
        setMemos((prev) =>
          prev.map((m) => (m.id === memoId ? { ...m, activityLogs: logs } : m))
        );
        setLoadedLogMemoIds((prev) => new Set(prev).add(memoId));
      })
      .catch((err) => {
        if (!cancelled) triggerFatalError(err);
      })
      .finally(() => {
        if (!cancelled) setLoadingLogsMemoId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user, currentView, activeMemo, loadedLogMemoIds, triggerFatalError]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-[14px] text-on-surface-variant">
          <span className="material-symbols-outlined text-[22px] text-primary animate-spin">
            progress_activity
          </span>
          <span>Connecting to Firebase workspace...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  const isAdmin =
    userProfile?.role === "admin" || isBootstrappedAdmin(user.email);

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

  const handleConfirmSaveMemo = async (
    newMemo: SponsorshipMemo,
    sourceArchive?: MemoSourceArchivePayload
  ) => {
    try {
      const existing = memos.find(
        (m) => m.kodMemo.toLowerCase() === newMemo.kodMemo.toLowerCase()
      );
      const payloadToSave: SponsorshipMemo = existing
        ? {
            ...newMemo,
            id: existing.id,
            activityLogs: [
              ...newMemo.activityLogs,
              ...existing.activityLogs.slice(0, 5),
            ],
          }
        : newMemo;

      const saved = await saveMemoToFirestore(
        user.uid,
        payloadToSave,
        Boolean(existing)
      );

      let archiveMsg = "Record confirmed and saved to Firestore.";
      if (
        sourceArchive &&
        (sourceArchive.pdfArrayBuffer || sourceArchive.extractedText)
      ) {
        try {
          const archiveRes = await saveMemoSourceArchive(user.uid, saved.id, {
            filename: saved.filename || "Sponsorship_Memo.pdf",
            totalPages: sourceArchive.totalPages,
            pdfArrayBuffer: sourceArchive.pdfArrayBuffer,
            extractedText: sourceArchive.extractedText,
          });
          if (archiveRes.storedCloudBinary) {
            archiveMsg =
              "Memo saved & compact PDF archived in Firebase for quick review.";
          } else if (archiveRes.savedLocally) {
            archiveMsg =
              "Memo saved! Compressed text synced to Firebase & PDF cached locally.";
          }
        } catch {
          // Do not fail memo save if optional archive metadata fails
        }
      }

      setMemos((prev) => {
        if (existing) {
          return prev.map((m) =>
            m.id === existing.id
              ? {
                  ...saved,
                  tvBenefits: [...saved.tvBenefits, ...existing.tvBenefits],
                  productionItems: [
                    ...saved.productionItems,
                    ...existing.productionItems,
                  ],
                }
              : m
          );
        }
        return [saved, ...prev];
      });

      setLoadedLogMemoIds((prev) => new Set(prev).add(saved.id));
      setSelectedMemoId(saved.id);
      setExtractedDraft(null);
      setCurrentView("tracking");
      setToastMessage(archiveMsg);
    } catch (err) {
      triggerFatalError(err);
    }
  };

  const handleUpdateMemo = async (
    updated: SponsorshipMemo,
    newLogEntries: ActivityLogEntry[]
  ) => {
    const prevMemo = memos.find((m) => m.id === updated.id);
    if (!prevMemo) return;
    try {
      await updateMemoCommitmentsInFirestore(
        user.uid,
        prevMemo,
        updated,
        newLogEntries
      );
      setMemos((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setToastMessage("Commitment status synced to Firestore.");
    } catch (err) {
      triggerFatalError(err);
    }
  };

  const handleDeleteMemo = async (memoId: string) => {
    const target = memos.find((m) => m.id === memoId);
    if (!target) return;
    try {
      await deleteMemoFromFirestore(user.uid, target);
      setMemos((prev) => {
        const next = prev.filter((m) => m.id !== memoId);
        if (selectedMemoId === memoId) {
          setSelectedMemoId(next[0]?.id ?? "");
        }
        return next;
      });
      setToastMessage("Memo deleted from Firestore.");
    } catch (err) {
      triggerFatalError(err);
    }
  };

  const handleClearLegacySamples = async () => {
    if (clearingSamples || legacySampleMemos.length === 0) return;
    setClearingSamples(true);
    try {
      const sampleIds = new Set(legacySampleMemos.map((m) => m.id));
      await deleteMultipleMemosFromFirestore(user.uid, legacySampleMemos);
      setMemos((prev) => {
        const remaining = prev.filter((m) => !sampleIds.has(m.id));
        if (sampleIds.has(selectedMemoId)) {
          setSelectedMemoId(remaining[0]?.id ?? "");
        }
        return remaining;
      });
      setToastMessage("Old sample records removed. Workspace is now clean.");
    } catch (err) {
      triggerFatalError(err);
    } finally {
      setClearingSamples(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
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
        userDisplayName={userProfile?.displayName ?? user.displayName}
        userEmail={user.email}
        userPhotoUrl={user.photoURL}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 md:ml-64 flex flex-col min-h-screen min-w-0">
        <TopBar
          currentView={currentView}
          activeProgram={activeProgram}
          onOpenMobileMenu={() => setMobileMenuOpen((v) => !v)}
          onStartUpload={() => setCurrentView("upload")}
          onBackFromVerify={() => setCurrentView("upload")}
          onRefresh={() => void fetchUserWorkspace(user, true)}
          syncing={syncing}
        />

        {loadingMemos ? (
          <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto flex items-center justify-center">
            <div className="flex items-center gap-3 text-[14px] text-on-surface-variant">
              <span className="material-symbols-outlined text-[22px] text-primary animate-spin">
                progress_activity
              </span>
              <span>Loading sponsorship memos from Firestore...</span>
            </div>
          </main>
        ) : (
          <>
            {legacySampleMemos.length > 0 &&
              (currentView === "dashboard" || currentView === "memos") && (
                <div className="px-6 pt-5 max-w-[1440px] w-full mx-auto">
                  <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="material-symbols-outlined text-primary text-[20px] shrink-0 mt-0.5">
                        cleaning_services
                      </span>
                      <div>
                        <p className="text-[13px] font-semibold text-on-surface">
                          {legacySampleMemos.length} old sample memo{" "}
                          {legacySampleMemos.length === 1 ? "record" : "records"}{" "}
                          found in your workspace
                        </p>
                        <p className="text-[12px] text-on-surface-variant">
                          Remove old demo records so your dashboard tracks only
                          actual TV3 sponsorship memos.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={clearingSamples}
                      onClick={handleClearLegacySamples}
                      className="px-4 py-2 rounded-lg bg-error-container/70 hover:bg-error-container text-on-error-container text-[12px] font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      {clearingSamples
                        ? "Removing..."
                        : `Remove ${legacySampleMemos.length} Sample Records`}
                    </button>
                  </div>
                </div>
              )}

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
                userId={user.uid}
                isAdmin={isAdmin}
                loadingLogs={loadingLogsMemoId === activeMemo.id}
                onSelectMemo={(id) => setSelectedMemoId(id)}
                onBackToDashboard={() => setCurrentView("dashboard")}
                onUpdateMemo={handleUpdateMemo}
                onArchiveSaved={(msg) => setToastMessage(msg)}
              />
            )}
          </>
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
