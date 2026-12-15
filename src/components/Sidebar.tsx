import { useEffect, useRef, useState } from "react";
import type { AppView } from "../types/memo";
import { PROGRAM_OPTIONS } from "../utils/formatters";

interface SidebarProps {
  currentView: AppView;
  activeProgram: string;
  onSelectProgram: (program: string) => void;
  onNavigate: (view: AppView) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userDisplayName?: string | null;
  userEmail?: string | null;
  userPhotoUrl?: string | null;
  onSignOut: () => void;
}

export function Sidebar({
  currentView,
  activeProgram,
  onSelectProgram,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  userDisplayName,
  userEmail,
  userPhotoUrl,
  onSignOut,
}: SidebarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const isMemoNavActive =
    currentView === "memos" ||
    currentView === "upload" ||
    currentView === "verify";

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-on-surface/30 z-30 md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed left-0 top-0 h-screen w-64 bg-surface-container-lowest border-r border-outline-variant flex flex-col justify-between p-4 z-40 transition-transform duration-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="flex flex-col gap-6">
          {/* App Logo & Brand Title */}
          <div className="flex items-start gap-3 px-2 pt-1">
            <div className="w-9 h-9 rounded-lg bg-primary-container flex items-center justify-center shrink-0 text-on-primary">
              <span className="material-symbols-outlined text-[20px]">
                live_tv
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-[15px] font-semibold text-primary leading-tight">
                TV Sponsorship &amp; Commitment Tracker
              </span>
            </div>
          </div>

          {/* Prominent Active Program Dropdown Selector */}
          <div className="relative" ref={dropdownRef}>
            <label className="block text-[11px] font-semibold tracking-[0.02em] text-on-surface-variant mb-1.5 px-1">
              Active Program
            </label>
            <button
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 bg-surface-container-low hover:bg-surface-container border border-outline-variant rounded-lg text-left transition-all duration-150"
              aria-expanded={dropdownOpen}
            >
              <div className="flex flex-col min-w-0">
                <span className="text-[13px] font-semibold text-primary truncate">
                  {activeProgram}
                </span>
                <span className="text-[12px] text-on-surface-variant truncate">
                  Active Program: {activeProgram}
                </span>
              </div>
              <span className="material-symbols-outlined text-on-surface-variant text-[20px] shrink-0">
                {dropdownOpen ? "keyboard_arrow_up" : "keyboard_arrow_down"}
              </span>
            </button>

            {dropdownOpen && (
              <div className="absolute left-0 right-0 mt-1.5 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg py-1 z-50">
                {PROGRAM_OPTIONS.map((prog) => {
                  const selected = prog === activeProgram;
                  return (
                    <button
                      key={prog}
                      type="button"
                      onClick={() => {
                        onSelectProgram(prog);
                        setDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-[13px] font-medium flex items-center justify-between transition-colors ${
                        selected
                          ? "text-primary bg-surface-container-low font-semibold"
                          : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                      }`}
                    >
                      <span className="truncate">{prog}</span>
                      {selected && (
                        <span className="material-symbols-outlined text-[16px] text-primary shrink-0">
                          check
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Navigation Links */}
          <nav aria-label="Main Navigation" className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                onNavigate("dashboard");
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] transition-all duration-150 active:scale-[0.98] whitespace-nowrap ${
                currentView === "dashboard"
                  ? "bg-surface-container-low text-primary font-bold"
                  : "text-on-surface-variant hover:bg-surface-container-low hover:text-primary font-medium"
              }`}
            >
              <span
                className={`material-symbols-outlined text-[20px] ${
                  currentView === "dashboard" ? "material-symbols-filled" : ""
                }`}
              >
                dashboard
              </span>
              <span>Main Dashboard</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigate("memos");
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] transition-all duration-150 active:scale-[0.98] whitespace-nowrap ${
                isMemoNavActive
                  ? "bg-surface-container-low text-primary font-bold"
                  : "text-on-surface-variant hover:bg-surface-container-low hover:text-primary font-medium"
              }`}
            >
              <span
                className={`material-symbols-outlined text-[20px] ${
                  isMemoNavActive ? "material-symbols-filled" : ""
                }`}
              >
                description
              </span>
              <span>Memo List</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigate("tracking");
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] transition-all duration-150 active:scale-[0.98] whitespace-nowrap ${
                currentView === "tracking"
                  ? "bg-surface-container-low text-primary font-bold"
                  : "text-on-surface-variant hover:bg-surface-container-low hover:text-primary font-medium"
              }`}
            >
              <span
                className={`material-symbols-outlined text-[20px] ${
                  currentView === "tracking" ? "material-symbols-filled" : ""
                }`}
              >
                live_tv
              </span>
              <span>Broadcast Log</span>
            </button>
          </nav>
        </div>

        {/* Custodian User Profile at Bottom */}
        <div className="pt-4 border-t border-outline-variant flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            {userPhotoUrl && !imgError ? (
              <img
                src={userPhotoUrl}
                alt="Custodian user profile avatar"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-9 h-9 rounded-full object-cover border border-outline-variant shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-primary-fixed flex items-center justify-center text-on-primary-fixed text-[12px] font-semibold shrink-0 border border-outline-variant uppercase">
                {(userDisplayName || userEmail || "TV")
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((s) => s[0])
                  .join("")}
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-[13px] font-semibold text-on-surface truncate">
                {userDisplayName || "TV3 Custodian"}
              </span>
              <span className="text-[11px] text-on-surface-variant truncate">
                {userEmail || "Programme Custodian • TV3"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">
              logout
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
