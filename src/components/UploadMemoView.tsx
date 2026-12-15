import { useRef, useState } from "react";
import {
  SAMPLE_ATTACHED_DRAFT,
  SAMPLE_MEMO_DOCUMENT_TEXT,
} from "../data/seedMemos";
import type { ExtractedMemoDraft } from "../types/memo";

interface UploadMemoViewProps {
  onCancel: () => void;
  onExtracted: (draft: ExtractedMemoDraft) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1] ?? "";
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Gagal membaca fail PDF."));
    reader.readAsDataURL(file);
  });
}

export function UploadMemoView({
  onCancel,
  onExtracted,
}: UploadMemoViewProps) {
  const [attachedMode, setAttachedMode] = useState<"sample" | "file" | "empty">(
    "sample"
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChosen = (file: File | undefined | null) => {
    if (!file) return;
    setErrorMessage(null);
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setErrorMessage("Format tidak disokong. Sila muat naik fail PDF sahaja.");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setErrorMessage("Saiz fail melebihi had maksimum 25 MB.");
      return;
    }
    setSelectedFile(file);
    setAttachedMode("file");
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setAttachedMode("empty");
    setErrorMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleProcessAndExtract = async () => {
    if (attachedMode === "empty") {
      setErrorMessage("Sila muat naik fail PDF memo terlebih dahulu.");
      return;
    }

    setErrorMessage(null);
    setIsProcessing(true);

    try {
      let payload: Record<string, unknown>;
      let pdfBlobUrl: string | undefined;
      let filename = SAMPLE_ATTACHED_DRAFT.filename;
      let fileSizeLabel = SAMPLE_ATTACHED_DRAFT.fileSizeLabel;

      if (attachedMode === "file" && selectedFile) {
        const base64Data = await readFileAsBase64(selectedFile);
        pdfBlobUrl = URL.createObjectURL(selectedFile);
        filename = selectedFile.name;
        fileSizeLabel = formatFileSize(selectedFile.size);
        payload = {
          filename,
          mimeType: "application/pdf",
          base64Data,
        };
      } else {
        filename = "SM_TNG_Digital_2026.pdf";
        payload = {
          filename,
          mimeType: "text/plain",
          sampleMemoText: SAMPLE_MEMO_DOCUMENT_TEXT,
        };
      }

      const response = await fetch("/api/extract-memo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error ||
            "Pengekstrakan gagal. Sila pastikan dokumen PDF jelas dan cuba semula."
        );
      }

      const ext = data.extracted;
      const draft: ExtractedMemoDraft = {
        kodMemo: ext.kodMemo || "",
        klien: ext.klien || "",
        salesPerson: ext.salesPerson || "",
        tempohKempen: ext.tempohKempen || "",
        filename,
        fileSizeLabel,
        totalPages: ext.totalPages || 7,
        tvBenefitPageLabel: ext.tvBenefitPageLabel || "Halaman 4",
        productionPageLabel: ext.productionPageLabel || "Halaman 6",
        pdfBlobUrl,
        tvBenefits: (ext.tvBenefits || []).map(
          (
            item: {
              programme: string;
              deliverable: string;
              period: string;
              mediaValue: number;
              tvInvestment: number;
              unitTotal?: number;
              unitLabel?: string;
            },
            idx: number
          ) => ({
            id: `ext-tv-${Date.now()}-${idx}`,
            programme: item.programme || "Buletin Utama (TV3)",
            deliverable: item.deliverable || "",
            period: item.period || ext.tempohKempen || "",
            mediaValue: Number(item.mediaValue) || 0,
            tvInvestment: Number(item.tvInvestment) || 0,
            unitTotal: Math.max(1, Number(item.unitTotal) || 1),
            unitLabel: item.unitLabel || "Slot Disiarkan",
          })
        ),
        productionItems: (ext.productionItems || []).map(
          (
            item: {
              property?: string;
              productionType: string;
              period: string;
              actualCost: number;
            },
            idx: number
          ) => ({
            id: `ext-prod-${Date.now()}-${idx}`,
            property: item.property || "Property: TV",
            productionType: item.productionType || "Produksi TV",
            period: item.period || ext.tempohKempen || "",
            actualCost: Number(item.actualCost) || 0,
          })
        ),
      };

      onExtracted(draft);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Berlaku ralat semasa mengekstrak data TV."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <main className="flex-1 p-6 flex items-start justify-center">
      <div className="w-full max-w-3xl mt-4">
        <section className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 sm:p-8 flex flex-col gap-6">
          {/* Card Header */}
          <div className="flex flex-col gap-1">
            <h2 className="text-[22px] font-semibold tracking-[-0.015em] text-on-surface">
              Muat Naik Dokumen Memo (PDF)
            </h2>
            <p className="text-[14px] text-on-surface-variant">
              Muat naik fail Sponsorship Memo rasmi untuk mengekstrak senarai
              komitmen siaran TV secara automatik.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => handleFileChosen(e.target.files?.[0])}
          />

          {/* Attached State */}
          {attachedMode !== "empty" ? (
            <div className="border-2 border-dashed border-secondary/40 bg-surface-container-low/50 rounded-lg p-6 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-error-container/60 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-error text-[26px]">
                      picture_as_pdf
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14px] font-semibold text-on-surface">
                        {attachedMode === "file" && selectedFile
                          ? selectedFile.name
                          : `${SAMPLE_ATTACHED_DRAFT.filename} (${SAMPLE_ATTACHED_DRAFT.totalPages} muka surat)`}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-semibold">
                        <span className="material-symbols-outlined text-[13px]">
                          check_circle
                        </span>
                        Sedia
                      </span>
                    </div>
                    <span className="text-[12px] text-on-surface-variant">
                      {attachedMode === "file" && selectedFile
                        ? `${formatFileSize(selectedFile.size)} • Fail PDF dipilih`
                        : `${SAMPLE_ATTACHED_DRAFT.fileSizeLabel} • Contoh Memo Sedia Ada`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low text-[12px] font-medium transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      refresh
                    </span>
                    <span>Ganti Fail</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    title="Buang fail"
                    className="inline-flex items-center justify-center p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      close
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Empty Drag-and-Drop State */
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFileChosen(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
                isDragging
                  ? "border-secondary bg-surface-container-low"
                  : "border-outline-variant hover:border-secondary bg-surface"
              }`}
            >
              <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-surface-container-low flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[26px]">
                    upload_file
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-[14px] font-semibold text-on-surface">
                    Seret &amp; lepas fail PDF di sini, atau klik untuk pilih
                    fail
                  </p>
                  <p className="text-[12px] text-on-surface-variant">
                    Format disokong: PDF sahaja (Maksimum 25 MB)
                  </p>
                </div>
                <div
                  className="flex flex-wrap items-center justify-center gap-2 mt-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low text-[13px] font-medium transition-colors"
                  >
                    Pilih Fail PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null);
                      setAttachedMode("sample");
                    }}
                    className="px-4 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-primary hover:bg-surface-container text-[13px] font-medium transition-colors"
                  >
                    Guna Contoh Memo PDF
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Error Banner if Extraction Fails */}
          {errorMessage && (
            <div className="bg-error-container/60 border border-error/30 rounded-lg p-4 flex items-start gap-3">
              <span className="material-symbols-outlined text-error text-[20px] shrink-0 mt-0.5">
                error
              </span>
              <div className="flex-1 text-[13px] text-on-error-container">
                <p className="font-semibold">Ralat Pengekstrakan</p>
                <p className="mt-0.5">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Info Banner */}
          <div className="bg-surface-container-low border border-secondary-fixed rounded-lg p-4 flex items-start gap-3.5">
            <span className="material-symbols-outlined material-symbols-filled text-secondary text-[22px] shrink-0 mt-0.5">
              info
            </span>
            <p className="text-[14px] text-on-surface leading-[20px]">
              Sistem akan mengekstrak semua senarai program di bahagian TV
              Benefit berserta nilai investment masing-masing, serta Production
              Item bertanda &apos;Property: TV&apos; sahaja. Bahagian Digital,
              Print &amp; OOH akan diabaikan.
            </p>
          </div>

          {/* Bottom Right Action Area */}
          <div className="pt-4 border-t border-outline-variant flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={isProcessing}
              className="px-4 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low text-[13px] font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleProcessAndExtract}
              disabled={isProcessing || attachedMode === "empty"}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary-container hover:bg-secondary text-on-primary text-[13px] font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-50"
            >
              <span>
                {isProcessing
                  ? "Sedang Memproses & Mengekstrak..."
                  : "Proses & Ekstrak Data TV"}
              </span>
              {!isProcessing && (
                <span className="material-symbols-outlined text-[18px]">
                  arrow_forward
                </span>
              )}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
