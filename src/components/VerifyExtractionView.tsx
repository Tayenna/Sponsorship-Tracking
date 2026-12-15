import { useMemo, useState } from "react";
import type { ExtractedMemoDraft, SponsorshipMemo } from "../types/memo";
import {
  formatNowTimestamp,
  formatRM,
  PROGRAM_OPTIONS,
} from "../utils/formatters";
import { PdfCanvasViewer } from "./PdfCanvasViewer";

export interface MemoSourceArchivePayload {
  pdfArrayBuffer?: ArrayBuffer;
  extractedText?: string;
  totalPages: number;
}

interface VerifyExtractionViewProps {
  draft: ExtractedMemoDraft;
  onCancel: () => void;
  onConfirmSave: (
    memo: SponsorshipMemo,
    sourceArchive?: MemoSourceArchivePayload
  ) => void;
}

export function VerifyExtractionView({
  draft,
  onCancel,
  onConfirmSave,
}: VerifyExtractionViewProps) {
  const [kodMemo, setKodMemo] = useState(draft.kodMemo);
  const [klien, setKlien] = useState(draft.klien);
  const [salesPerson, setSalesPerson] = useState(draft.salesPerson);
  const [tempohKempen, setTempohKempen] = useState(draft.tempohKempen);

  const [tvBenefits, setTvBenefits] = useState(draft.tvBenefits);
  const [productionItems, setProductionItems] = useState(
    draft.productionItems.length > 0
      ? draft.productionItems
      : [
          {
            id: `prod-${Date.now()}`,
            property: "Property: TV",
            productionType: "",
            period: draft.tempohKempen,
            actualCost: 0,
          },
        ]
  );

  const [zoom, setZoom] = useState(1);
  const [previewMode, setPreviewMode] = useState<"highlights" | "pdf" | "text">(
    () => (draft.pdfArrayBuffer ? "pdf" : "highlights")
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const subtotalAirtime = useMemo(
    () =>
      tvBenefits.reduce((sum, item) => sum + (Number(item.tvInvestment) || 0), 0),
    [tvBenefits]
  );

  const totalProduction = useMemo(
    () =>
      productionItems.reduce(
        (sum, item) => sum + (Number(item.actualCost) || 0),
        0
      ),
    [productionItems]
  );

  const grandTotal = subtotalAirtime + totalProduction;

  const handleAddProgram = () => {
    setTvBenefits((prev) => [
      ...prev,
      {
        id: `ext-tv-${Date.now()}-${prev.length}`,
        programme: "Buletin Utama (TV3)",
        deliverable: "Branded Segment / Capsule",
        period: tempohKempen || "01/06/2026 - 30/06/2026",
        mediaValue: 0,
        tvInvestment: 0,
        unitTotal: 1,
        unitLabel: "Slots Aired",
      },
    ]);
  };

  const handleUpdateBenefit = (
    id: string,
    field:
      | "programme"
      | "deliverable"
      | "mediaValue"
      | "tvInvestment"
      | "period",
    value: string | number
  ) => {
    setTvBenefits((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveBenefit = (id: string) => {
    setTvBenefits((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateProduction = (
    id: string,
    field: "productionType" | "period" | "actualCost",
    value: string | number
  ) => {
    setProductionItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleAddProduction = () => {
    setProductionItems((prev) => [
      ...prev,
      {
        id: `prod-${Date.now()}-${prev.length}`,
        property: "Property: TV",
        productionType: "",
        period: tempohKempen || "",
        actualCost: 0,
      },
    ]);
  };

  const handleRemoveProduction = (id: string) => {
    setProductionItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSave = () => {
    if (!kodMemo.trim() || !klien.trim()) {
      setValidationError("Please complete the Memo Code and Client name.");
      return;
    }
    if (tvBenefits.length === 0) {
      setValidationError("At least one TV Program is required.");
      return;
    }

    setValidationError(null);
    const nowTs = formatNowTimestamp();

    const validProduction = productionItems.filter(
      (p) => p.productionType.trim().length > 0 || Number(p.actualCost) > 0
    );

    const saveTs = Date.now();
    const newMemo: SponsorshipMemo = {
      id: `memo-${saveTs}`,
      kodMemo: kodMemo.trim(),
      klien: klien.trim(),
      salesPerson: salesPerson.trim() || "TV3 Sales Executive",
      tempohKempen: tempohKempen.trim(),
      displayTempohSiaran:
        tvBenefits[0]?.period || tempohKempen.trim() || "Confirmed Schedule",
      filename: draft.filename,
      createdAt: new Date().toISOString(),
      tvBenefits: tvBenefits.map((b, idx) => ({
        id: `tv-${saveTs}-${idx}`,
        programme: b.programme.trim() || "Buletin Utama (TV3)",
        deliverable: b.deliverable.trim() || "TV Broadcast Commitment",
        period: b.period.trim() || tempohKempen.trim(),
        mediaValue: Number(b.mediaValue) || 0,
        tvInvestment: Number(b.tvInvestment) || 0,
        status: "Not Aired",
        actualAirDate: "-",
        unitsCompleted: 0,
        unitsTotal: Math.max(1, Number(b.unitTotal) || 1),
        unitLabel: b.unitLabel || "Slots Aired",
        notes: "Verified from Sponsorship Memo; awaiting broadcast scheduling.",
      })),
      productionItems: validProduction.map((p, idx) => ({
        id: `prod-${saveTs}-${idx}`,
        property: p.property || "Property: TV",
        productionType: p.productionType.trim() || "TV Production",
        period: p.period.trim() || tempohKempen.trim(),
        actualCost: Number(p.actualCost) || 0,
        status: "Not Aired",
        completedDate: "-",
        notes: "TV production item verified from Production Memo.",
      })),
      activityLogs: [
        {
          id: `log-init-${saveTs}`,
          subject: kodMemo.trim(),
          message: `Memo confirmed and registered (${tvBenefits.length} TV programs, ${validProduction.length} TV production items).`,
          timestamp: nowTs,
        },
      ],
    };

    onConfirmSave(newMemo, {
      pdfArrayBuffer: draft.pdfArrayBuffer,
      extractedText: draft.extractedText,
      totalPages: Math.max(1, draft.totalPages || 1),
    });
  };

  return (
    <main className="flex-1 flex flex-col lg:flex-row overflow-hidden">
      {/* Left Pane (40% width): Document Preview Card */}
      <section className="w-full lg:w-2/5 lg:h-[calc(100vh-4rem)] border-b lg:border-b-0 lg:border-r border-outline-variant bg-surface-container-low/50 flex flex-col overflow-hidden">
        {/* PDF Preview Toolbar */}
        <div className="px-5 py-3 bg-surface-container-lowest border-b border-outline-variant flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-error text-[20px] shrink-0">
              picture_as_pdf
            </span>
            <span className="text-[13px] font-semibold text-on-surface truncate">
              {draft.filename}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(draft.pdfArrayBuffer || draft.extractedText) && (
              <div className="flex items-center bg-surface-container-low rounded-lg p-0.5 border border-outline-variant mr-1">
                <button
                  type="button"
                  onClick={() => setPreviewMode("highlights")}
                  className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                    previewMode === "highlights"
                      ? "bg-surface-container-lowest text-primary shadow-xs"
                      : "text-on-surface-variant"
                  }`}
                >
                  Highlights
                </button>
                {draft.pdfArrayBuffer && (
                  <button
                    type="button"
                    onClick={() => setPreviewMode("pdf")}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                      previewMode === "pdf"
                        ? "bg-surface-container-lowest text-primary shadow-xs"
                        : "text-on-surface-variant"
                    }`}
                  >
                    Original PDF
                  </button>
                )}
                {draft.extractedText && (
                  <button
                    type="button"
                    onClick={() => setPreviewMode("text")}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                      previewMode === "text"
                        ? "bg-surface-container-lowest text-primary shadow-xs"
                        : "text-on-surface-variant"
                    }`}
                  >
                    Text
                  </button>
                )}
              </div>
            )}
            <span className="px-2 py-0.5 rounded bg-surface-container text-[11px] font-semibold text-on-surface-variant whitespace-nowrap">
              {draft.fileSizeLabel === "Manual Entry"
                ? "Manual Form"
                : `${draft.tvBenefitPageLabel} & ${draft.productionPageLabel}`}
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.1).toFixed(2)))}
              title="Zoom Out"
              className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">
                zoom_out
              </span>
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))}
              title="Zoom In"
              className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">
                zoom_in
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable PDF Pages */}
        {previewMode === "pdf" && draft.pdfArrayBuffer ? (
          <PdfCanvasViewer arrayBuffer={draft.pdfArrayBuffer} zoom={zoom} />
        ) : previewMode === "text" && draft.extractedText ? (
          <div className="flex-1 overflow-y-auto p-4 bg-surface-container-low/60">
            <pre className="bg-surface-container-lowest border border-outline-variant rounded-lg p-4 text-[12px] leading-relaxed text-on-surface whitespace-pre-wrap font-mono">
              {draft.extractedText}
            </pre>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: "top center",
              }}
              className="space-y-5 transition-transform duration-150"
            >
              {/* Page 4: TV Benefit Table */}
              <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 shadow-sm">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-outline-variant">
                  <span className="text-[11px] font-semibold tracking-[0.02em] text-on-surface-variant">
                    {draft.fileSizeLabel === "Manual Entry"
                      ? "MANUAL MEMO • LIVE PREVIEW"
                      : `SPONSORSHIP MEMO • ${draft.tvBenefitPageLabel.toUpperCase()} OF ${draft.totalPages}`}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed-variant text-[11px] font-semibold">
                    {draft.fileSizeLabel === "Manual Entry"
                      ? "TV Benefit"
                      : "Extracted: TV Benefit"}
                  </span>
                </div>
                <h3 className="text-[14px] font-semibold text-on-surface mb-3">
                  4.0 TV Benefit &amp; Airtime Entitlement
                </h3>
                <div className="rounded-lg border-2 border-secondary bg-surface-container-low/60 p-3">
                  <div className="flex items-center gap-1.5 mb-2 text-secondary">
                    <span className="material-symbols-outlined text-[16px]">
                      auto_awesome
                    </span>
                    <span className="text-[11px] font-semibold">
                      TV Benefit Table Detected
                    </span>
                  </div>
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-outline-variant text-[11px] font-semibold text-on-surface-variant">
                        <th className="py-1.5 pr-2">Programme</th>
                        <th className="py-1.5 px-2">Deliverable</th>
                        <th className="py-1.5 pl-2 text-right">Investment</th>
                      </tr>
                    </thead>
                    <tbody className="text-[12px] text-on-surface divide-y divide-outline-variant/60">
                      {tvBenefits.map((row) => (
                        <tr key={row.id} className="bg-tertiary-fixed/40">
                          <td className="py-2 pr-2 font-semibold">
                            {row.programme}
                          </td>
                          <td className="py-2 px-2">{row.deliverable}</td>
                          <td className="py-2 pl-2 text-right tabular-nums font-semibold whitespace-nowrap">
                            {formatRM(Number(row.tvInvestment) || 0)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Page 6: Production Memo */}
              <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 shadow-sm">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-outline-variant">
                  <span className="text-[11px] font-semibold tracking-[0.02em] text-on-surface-variant">
                    {draft.fileSizeLabel === "Manual Entry"
                      ? "PRODUCTION MEMO • LIVE PREVIEW"
                      : `PRODUCTION MEMO • ${draft.productionPageLabel.toUpperCase()} OF ${draft.totalPages}`}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant text-[11px] font-semibold">
                    {draft.fileSizeLabel === "Manual Entry"
                      ? "Production Cost"
                      : "Extracted: Production Cost"}
                  </span>
                </div>
                <h3 className="text-[14px] font-semibold text-on-surface mb-3">
                  6.0 Production Memo
                </h3>
                <div className="space-y-3">
                  {productionItems.map((prod) => (
                    <div
                      key={prod.id}
                      className="rounded-lg border-2 border-secondary bg-surface-container-low/60 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-on-surface-variant">
                          Property:
                        </span>
                        <span className="px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed-variant text-[11px] font-bold">
                          {prod.property}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="text-on-surface-variant">
                          Production Type:
                        </span>
                        <span className="font-semibold text-on-surface">
                          {prod.productionType || "-"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="text-on-surface-variant">Period:</span>
                        <span className="text-on-surface">{prod.period}</span>
                      </div>
                      <div className="flex items-center justify-between text-[12px] pt-1 border-t border-outline-variant/60">
                        <span className="text-on-surface-variant">
                          Actual Cost:
                        </span>
                        <span className="font-bold text-on-surface tabular-nums">
                          {formatRM(Number(prod.actualCost) || 0)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Right Pane (60% width): Structured Editable Verification Form */}
      <section className="w-full lg:w-3/5 lg:h-[calc(100vh-4rem)] flex flex-col overflow-hidden bg-surface">
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {validationError && (
            <div className="bg-error-container/60 border border-error/30 rounded-lg px-4 py-3 text-[13px] text-on-error-container flex items-center gap-2">
              <span className="material-symbols-outlined text-error text-[18px]">
                error
              </span>
              <span>{validationError}</span>
            </div>
          )}

          {/* Card A: General Memo Information */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-semibold flex items-center justify-center">
                  A
                </span>
                <h2 className="text-[16px] font-semibold text-on-surface">
                  General Memo Information
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-on-surface-variant">
                4 fields extracted
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="kodMemo"
                  className="block text-[12px] font-medium text-on-surface-variant mb-1.5"
                >
                  Memo Code
                </label>
                <input
                  id="kodMemo"
                  type="text"
                  value={kodMemo}
                  onChange={(e) => setKodMemo(e.target.value)}
                  placeholder="e.g. OMNIA/TNC0003/2026/05/05/14049"
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface font-mono focus:outline-none focus:border-secondary focus:ring-2 focus:ring-secondary-fixed"
                />
              </div>

              <div>
                <label
                  htmlFor="klien"
                  className="block text-[12px] font-medium text-on-surface-variant mb-1.5"
                >
                  Client
                </label>
                <input
                  id="klien"
                  type="text"
                  value={klien}
                  onChange={(e) => setKlien(e.target.value)}
                  placeholder="e.g. Client Sdn Bhd"
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-secondary-fixed"
                />
              </div>

              <div>
                <label
                  htmlFor="salesPerson"
                  className="block text-[12px] font-medium text-on-surface-variant mb-1.5"
                >
                  Sales Person
                </label>
                <input
                  id="salesPerson"
                  type="text"
                  value={salesPerson}
                  onChange={(e) => setSalesPerson(e.target.value)}
                  placeholder="Sales executive name"
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-secondary-fixed"
                />
              </div>

              <div>
                <label
                  htmlFor="tempohKempen"
                  className="block text-[12px] font-medium text-on-surface-variant mb-1.5"
                >
                  Campaign Period
                </label>
                <input
                  id="tempohKempen"
                  type="text"
                  value={tempohKempen}
                  onChange={(e) => setTempohKempen(e.target.value)}
                  placeholder="e.g. 01 Jun 2026 – 30 Jun 2026"
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-secondary-fixed"
                />
              </div>
            </div>
          </div>

          {/* Card B: Sponsored TV Programs - TV Benefit */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-semibold flex items-center justify-center">
                  B
                </span>
                <h2 className="text-[16px] font-semibold text-on-surface">
                  Sponsored TV Programs - TV Benefit
                </h2>
              </div>
              <button
                type="button"
                onClick={handleAddProgram}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] font-medium text-primary hover:bg-surface-container-low transition-colors whitespace-nowrap"
              >
                <span>+ Add Program</span>
              </button>
            </div>

            <div className="border border-outline-variant rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="py-2.5 px-3 text-[12px] font-medium text-on-surface-variant">
                      TV Program
                    </th>
                    <th className="py-2.5 px-3 text-[12px] font-medium text-on-surface-variant">
                      Commitment
                    </th>
                    <th className="py-2.5 px-3 text-[12px] font-medium text-on-surface-variant text-right">
                      Media Value (RM)
                    </th>
                    <th className="py-2.5 px-3 text-[12px] font-medium text-on-surface-variant text-right">
                      TV Investment (RM)
                    </th>
                    <th className="py-2.5 px-2 w-9" aria-label="Remove" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant text-[13px] text-on-surface">
                  {tvBenefits.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-surface-container-low/40 transition-colors"
                    >
                      <td className="py-2.5 px-3 min-w-[185px]">
                        <input
                          type="text"
                          list="tv3-programme-list"
                          value={row.programme}
                          onChange={(e) =>
                            handleUpdateBenefit(
                              row.id,
                              "programme",
                              e.target.value
                            )
                          }
                          className="w-full bg-surface-container-lowest border border-outline-variant rounded px-2.5 py-1.5 text-[13px] font-semibold text-primary focus:outline-none focus:border-secondary"
                        />
                      </td>
                      <td className="py-2.5 px-3 min-w-[220px]">
                        <input
                          type="text"
                          value={row.deliverable}
                          onChange={(e) =>
                            handleUpdateBenefit(
                              row.id,
                              "deliverable",
                              e.target.value
                            )
                          }
                          className="w-full bg-surface-container-lowest border border-outline-variant rounded px-2.5 py-1.5 text-[13px] text-on-surface-variant focus:outline-none focus:border-secondary"
                        />
                      </td>
                      <td className="py-2.5 px-3 w-36">
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={row.mediaValue}
                          onChange={(e) =>
                            handleUpdateBenefit(
                              row.id,
                              "mediaValue",
                              Number(e.target.value)
                            )
                          }
                          className="w-full bg-surface-container-lowest border border-outline-variant rounded px-2.5 py-1.5 text-[13px] text-right tabular-nums focus:outline-none focus:border-secondary"
                        />
                      </td>
                      <td className="py-2.5 px-3 w-36">
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={row.tvInvestment}
                          onChange={(e) =>
                            handleUpdateBenefit(
                              row.id,
                              "tvInvestment",
                              Number(e.target.value)
                            )
                          }
                          className="w-full bg-surface-container-lowest border border-outline-variant rounded px-2.5 py-1.5 text-[13px] text-right tabular-nums font-semibold focus:outline-none focus:border-secondary"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {tvBenefits.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveBenefit(row.id)}
                            title="Remove program row"
                            className="p-1 rounded text-on-surface-variant hover:text-error hover:bg-error-container/40"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              close
                            </span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-surface-container-low border-t border-outline-variant">
                  <tr>
                    <td
                      colSpan={3}
                      className="py-3 px-4 text-right text-[13px] font-semibold text-on-surface"
                    >
                      Subtotal TV Airtime Investment:
                    </td>
                    <td className="py-3 px-3 text-right text-[14px] font-semibold text-primary tabular-nums whitespace-nowrap">
                      {formatRM(subtotalAirtime)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
              <datalist id="tv3-programme-list">
                {PROGRAM_OPTIONS.map((prog) => (
                  <option key={prog} value={prog} />
                ))}
                <option value="Malaysia Hari Ini - MHI (TV3)" />
                <option value="Melodi (TV3)" />
              </datalist>
            </div>
          </div>

          {/* Card C: TV Production Cost - Property: TV Only */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-semibold flex items-center justify-center">
                  C
                </span>
                <h2 className="text-[16px] font-semibold text-on-surface">
                  TV Production Cost - Property: TV Only
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant text-[11px] font-semibold">
                  Property: TV
                </span>
                <button
                  type="button"
                  onClick={handleAddProduction}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-outline-variant bg-surface-container-lowest text-[12px] font-medium text-primary hover:bg-surface-container-low transition-colors"
                >
                  + Add Item
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {productionItems.map((prod) => (
                <div
                  key={prod.id}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
                >
                  <div>
                    <label className="block text-[12px] font-medium text-on-surface-variant mb-1.5">
                      Production Type
                    </label>
                    <input
                      type="text"
                      value={prod.productionType}
                      placeholder="e.g. Talent Fees / Studio Graphics"
                      onChange={(e) =>
                        handleUpdateProduction(
                          prod.id,
                          "productionType",
                          e.target.value
                        )
                      }
                      className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-secondary-fixed"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-on-surface-variant mb-1.5">
                      Period
                    </label>
                    <input
                      type="text"
                      value={prod.period}
                      placeholder="e.g. 01/06/2026 - 30/06/2026"
                      onChange={(e) =>
                        handleUpdateProduction(
                          prod.id,
                          "period",
                          e.target.value
                        )
                      }
                      className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface focus:outline-none focus:border-secondary focus:ring-2 focus:ring-secondary-fixed"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <label className="block text-[12px] font-medium text-on-surface-variant mb-1.5">
                        Actual Cost (RM)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={prod.actualCost}
                        onChange={(e) =>
                          handleUpdateProduction(
                            prod.id,
                            "actualCost",
                            Number(e.target.value)
                          )
                        }
                        className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 text-[14px] text-on-surface text-right tabular-nums font-semibold focus:outline-none focus:border-secondary focus:ring-2 focus:ring-secondary-fixed"
                      />
                    </div>
                    {productionItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveProduction(prod.id)}
                        title="Remove production item"
                        className="p-2 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/40"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          close
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sticky Footer Bar */}
        <footer className="bg-surface-container-lowest border-t border-outline-variant px-6 py-4 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] text-on-surface-variant">
              Total Overall TV Investment:
            </span>
            <span className="text-[16px] font-semibold text-primary tabular-nums">
              {formatRM(grandTotal)}
            </span>
            <span className="text-[12px] text-on-surface-variant">
              ({tvBenefits.length}{" "}
              {tvBenefits.length === 1 ? "Program" : "Programs"} + TV Production)
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-[13px] font-medium text-on-surface hover:bg-surface-container-low transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-lg bg-primary-container text-on-primary text-[13px] font-medium hover:bg-secondary transition-colors whitespace-nowrap"
            >
              Confirm &amp; Save Record
            </button>
          </div>
        </footer>
      </section>
    </main>
  );
}
