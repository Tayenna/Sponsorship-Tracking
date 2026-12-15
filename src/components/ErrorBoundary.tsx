import React from "react";
import { FIREBASE_CONSOLE_DATA_URL, type FirestoreErrorInfo } from "../firebase";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  parsedInfo: FirestoreErrorInfo | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: "",
      parsedInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedInfo: FirestoreErrorInfo | null = null;
    try {
      const candidate = JSON.parse(error.message);
      if (candidate && typeof candidate === "object" && "operationType" in candidate) {
        parsedInfo = candidate as FirestoreErrorInfo;
      }
    } catch {
      // Not a JSON-serialized FirestoreErrorInfo
    }

    return {
      hasError: true,
      message: error.message || "An unexpected application error occurred.",
      parsedInfo,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Application ErrorBoundary caught:", error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const rawErr = this.state.parsedInfo?.error ?? this.state.message;
    const isQuotaError =
      rawErr.includes("Quota exceeded") ||
      rawErr.includes("Free daily");

    return (
      <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-surface-container-lowest border border-outline-variant rounded-xl p-6 space-y-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-error-container text-on-error-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">
                error
              </span>
            </div>
            <div>
              <h1 className="text-[17px] font-semibold text-on-surface">
                {isQuotaError
                  ? "Firestore Daily Quota Reached"
                  : "Database Connection or Permission Error"}
              </h1>
              <p className="text-[13px] text-on-surface-variant mt-1">
                {isQuotaError
                  ? "Your Firestore free-tier daily quota has been exceeded. Quotas reset daily at midnight Pacific time."
                  : "Something went wrong while communicating with Firestore."}
              </p>
            </div>
          </div>

          <div className="bg-surface-container-low border border-outline-variant rounded-lg p-3.5 text-[12px] text-on-surface-variant space-y-1 break-words">
            <div className="font-semibold text-on-surface">
              {this.state.parsedInfo
                ? `Operation: ${this.state.parsedInfo.operationType.toUpperCase()} (${this.state.parsedInfo.path ?? "unknown path"})`
                : "Error Details"}
            </div>
            <div className="font-mono text-[11px]">{rawErr}</div>
          </div>

          {isQuotaError && (
            <p className="text-[12px] text-on-surface-variant">
              Manage or upgrade your database plan in the{" "}
              <a
                href={FIREBASE_CONSOLE_DATA_URL}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline font-medium"
              >
                Firebase Console
              </a>
              .
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-primary-container hover:bg-secondary text-on-primary text-[13px] font-medium transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      </div>
    );
  }
}
