import { useRef, useState } from "react";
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
    reader.onerror = () => reject(new Error("Failed to read PDF file."));
    reader.readAsDataURL(file);
  });
}

export function UploadMemoView({
  onCancel,
  onExtracted,
}: UploadMemoViewProps) {
  const [attachedMode, setAttachedMode] = useState<"file" | "empty">("empty");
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
      setErrorMessage("Unsupported format. Please upload PDF files only.");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setErrorMessage("File size exceeds the 25 MB maximum limit.");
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
    if (attachedMode !== "file" || !selectedFile) {
      setErrorMessage("Please upload a memo PDF file first.");
      return;
    }

    setErrorMessage(null);
    setIsProcessing(true);

    try {
      const [base64Data, pdfArrayBuffer] = await Promise.all([
        readFileAsBase64(selectedFile),
        selectedFile.arrayBuffer(),
      ]);
      const filename = selectedFile.name;
      const fileSizeLabel = formatFileSize(selectedFile.size);
      const payload = {
        filename,
        mimeType: "application/pdf",
        base64Data,
      };

      const response = await fetch("/api/extract-memo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error ||
            "Extraction failed. Please ensure the PDF document is clear and try again."
        );
      }

      const ext = data.extracted;
      const nowTs = Date.now();
      const parsedBenefits = (ext.tvBenefits || []).map(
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
          id: `ext-tv-${nowTs}-${idx}`,
          programme: item.programme || "Buletin Utama (TV3)",
          deliverable: item.deliverable || "",
          period: item.period || ext.tempohKempen || "",
          mediaValue: Number(item.mediaValue) || 0,
          tvInvestment: Number(item.tvInvestment) || 0,
          unitTotal: Math.max(1, Number(item.unitTotal) || 1),
          unitLabel: item.unitLabel || "Slots Aired",
        })
      );

      const draft: ExtractedMemoDraft = {
        kodMemo: ext.kodMemo || "",
        klien: ext.klien || "",
        salesPerson: ext.salesPerson || "",
        tempohKempen: ext.tempohKempen || "",
        filename,
        fileSizeLabel,
        totalPages: ext.totalPages || 7,
        tvBenefitPageLabel: ext.tvBenefitPageLabel || "Page 4",
        productionPageLabel: ext.productionPageLabel || "Page 6",
        pdfArrayBuffer,
        extractedText:
          typeof ext.extractedText === "string" ? ext.extractedText : undefined,
        tvBenefits:
          parsedBenefits.length > 0
            ? parsedBenefits
            : [
                {
                  id: `ext-tv-${nowTs}-0`,
                  programme: "Buletin Utama (TV3)",
                  deliverable: "",
                  period: ext.tempohKempen || "",
                  mediaValue: 0,
                  tvInvestment: 0,
                  unitTotal: 1,
                  unitLabel: "Slots Aired",
                },
              ],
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
            id: `ext-prod-${nowTs}-${idx}`,
            property: item.property || "Property: TV",
            productionType: item.productionType || "TV Production",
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
          : "An error occurred while extracting TV data."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleManualEntry = async () => {
    const nowTs = Date.now();
    const pdfArrayBuffer =
      attachedMode === "file" && selectedFile
        ? await selectedFile.arrayBuffer()
        : undefined;
    const filename =
      attachedMode === "file" && selectedFile
        ? selectedFile.name
        : "Manual_Sponsorship_Memo.pdf";
    const fileSizeLabel =
      attachedMode === "file" && selectedFile
        ? formatFileSize(selectedFile.size)
        : "Manual Entry";

    onExtracted({
      kodMemo: "",
      klien: "",
      salesPerson: "",
      tempohKempen: "",
      filename,
      fileSizeLabel,
      totalPages: 1,
      tvBenefitPageLabel: "Page 1",
      productionPageLabel: "Page 1",
      pdfArrayBuffer,
      tvBenefits: [
        {
          id: `manual-tv-${nowTs}-0`,
          programme: "Buletin Utama (TV3)",
          deliverable: "",
          period: "",
          mediaValue: 0,
          tvInvestment: 0,
          unitTotal: 1,
          unitLabel: "Slots Aired",
        },
      ],
      productionItems: [],
    });
  };

  return (
    <main className="flex-1 p-6 flex items-start justify-center">
      <div className="w-full max-w-3xl mt-4">
        <section className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6 sm:p-8 flex flex-col gap-6">
          {/* Card Header */}
          <div className="flex flex-col gap-1">
            <h2 className="text-[22px] font-semibold tracking-[-0.015em] text-on-surface">
              Upload Memo Document (PDF)
            </h2>
            <p className="text-[14px] text-on-surface-variant">
              Upload an official Sponsorship Memo PDF to automatically extract
              the list of TV broadcast commitments.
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
          {attachedMode === "file" && selectedFile ? (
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
                        {selectedFile.name}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-semibold">
                        <span className="material-symbols-outlined text-[13px]">
                          check_circle
                        </span>
                        Ready
                      </span>
                    </div>
                    <span className="text-[12px] text-on-surface-variant">
                      {formatFileSize(selectedFile.size)} • PDF file selected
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
                    <span>Replace File</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    title="Remove file"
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
                    Drag &amp; drop a PDF file here, or click to browse
                  </p>
                  <p className="text-[12px] text-on-surface-variant">
                    Supported format: PDF only (Maximum 25 MB)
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
                    Select PDF File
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
                <p className="font-semibold">Extraction Error</p>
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
              The system parses selectable PDF text locally (no API key
              required) to extract all programs in the TV Benefit section and
              Production Items marked &apos;Property: TV&apos;, ignoring Digital,
              Print &amp; OOH sections. For scanned image PDFs, you can review
              and enter details manually side-by-side.
            </p>
          </div>

          {/* Bottom Action Area */}
          <div className="pt-4 border-t border-outline-variant flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleManualEntry}
              disabled={isProcessing}
              className="px-4 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant text-primary hover:bg-surface-container text-[13px] font-medium transition-colors disabled:opacity-50"
            >
              Enter Memo Manually
            </button>

            <div className="flex items-center gap-3 ml-auto">
              <button
                type="button"
                onClick={onCancel}
                disabled={isProcessing}
                className="px-4 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low text-[13px] font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleProcessAndExtract}
                disabled={isProcessing || attachedMode === "empty"}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary-container hover:bg-secondary text-on-primary text-[13px] font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-50"
              >
                <span>
                  {isProcessing
                    ? "Processing & Extracting..."
                    : "Process & Extract TV Data"}
                </span>
                {!isProcessing && (
                  <span className="material-symbols-outlined text-[18px]">
                    arrow_forward
                  </span>
                )}
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
