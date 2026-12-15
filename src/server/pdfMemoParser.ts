import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
try {
  const workerPath = require.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs");
  pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
} catch {
  // Fallback if worker resolution is unnecessary in this Node runtime
}

export interface ParsedTvBenefit {
  id: string;
  programme: string;
  deliverable: string;
  period: string;
  mediaValue: number;
  tvInvestment: number;
  unitTotal: number;
  unitLabel: string;
}

export interface ParsedProductionItem {
  id: string;
  property: string;
  productionType: string;
  period: string;
  actualCost: number;
}

export interface ParsedMemoResult {
  kodMemo: string;
  klien: string;
  salesPerson: string;
  tempohKempen: string;
  totalPages: number;
  tvBenefitPageLabel: string;
  productionPageLabel: string;
  tvBenefits: ParsedTvBenefit[];
  productionItems: ParsedProductionItem[];
  extractedCharCount: number;
  extractedText: string;
  parserMethod: "local-pdf-parser";
}

interface PageLines {
  pageNumber: number;
  lines: string[];
}

interface TextRun {
  str: string;
  x: number;
  y: number;
  width: number;
}

const KNOWN_PROGRAMMES: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /\bbuletin\s+utama\b/i, canonical: "Buletin Utama (TV3)" },
  {
    pattern: /\bmalaysia\s+hari\s+ini\b|\bmhi\b/i,
    canonical: "Malaysia Hari Ini - MHI (TV3)",
  },
  { pattern: /\bmajalah\s*3\b/i, canonical: "Majalah 3 (TV3)" },
  { pattern: /\bmelodi\b/i, canonical: "Melodi (TV3)" },
  { pattern: /\bnona\b/i, canonical: "Nona (TV3)" },
  { pattern: /\bborak\s+kopitiam\b/i, canonical: "Borak Kopitiam (TV3)" },
  { pattern: /\b999\b/, canonical: "999 (TV3)" },
  { pattern: /\bsoal\s+rakyat\b/i, canonical: "Soal Rakyat (TV3)" },
  { pattern: /\btanyalah\s+ustaz\b/i, canonical: "Tanyalah Ustaz (TV3)" },
  {
    pattern: /\bwanita\s+hari\s+ini\b|\bwhi\b/i,
    canonical: "Wanita Hari Ini (TV3)",
  },
  { pattern: /\bbersamamu\b/i, canonical: "Bersamamu (TV3)" },
  { pattern: /\bjejak\s+rasul\b/i, canonical: "Jejak Rasul (TV3)" },
  { pattern: /\bmuzik\s+muzik\b/i, canonical: "Muzik Muzik (TV3)" },
  { pattern: /\bslot\s+akasia\b/i, canonical: "Slot Akasia (TV3)" },
  { pattern: /\bslot\s+lestary\b/i, canonical: "Slot Lestary (TV3)" },
  { pattern: /\bslot\s+samarinda\b/i, canonical: "Slot Samarinda (TV3)" },
];

const OWN_ORG_NAMES =
  /\b(media\s*prima|omnia|sistem\s*televisyen|tv3|tv9|8tv|ntv7)\b/i;

function canonicalizeProgramme(raw: string): string {
  for (const entry of KNOWN_PROGRAMMES) {
    if (entry.pattern.test(raw)) {
      return entry.canonical;
    }
  }
  const cleaned = raw.trim().replace(/\s{2,}/g, " ");
  return cleaned.length > 0 ? cleaned : "TV3 Sponsorship";
}

function parseAmount(raw: string): number {
  const num = Number(raw.replace(/,/g, ""));
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

function extractRmAmounts(text: string): number[] {
  const matches: number[] = [];
  const rmRegex = /(?:RM|MYR)\s*([\d,]+(?:\.\d{1,2})?)/gi;
  let m: RegExpExecArray | null;
  while ((m = rmRegex.exec(text)) !== null) {
    matches.push(parseAmount(m[1]));
  }
  if (matches.length > 0) return matches;

  // Fallback for table cells with comma-formatted amounts or decimals (e.g. 72,000.00 or 35,000)
  const tableNumRegex =
    /\b(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d{4,}\.\d{2})\b/g;
  while ((m = tableNumRegex.exec(text)) !== null) {
    const val = parseAmount(m[1]);
    if (val >= 100) {
      matches.push(val);
    }
  }
  return matches;
}

function extractDateRange(text: string): string | null {
  const numericRange =
    text.match(
      /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\s*[–—\-to]+\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/i
    ) ||
    text.match(
      /\b\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\s*[–—\-to]+\s*\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\b/i
    ) ||
    text.match(
      /\b[A-Za-z]{3,9}\s+\d{4}\s*[–—\-to]+\s*[A-Za-z]{3,9}\s+\d{4}\b/i
    );
  return numericRange ? numericRange[0].trim() : null;
}

function extractUnitsAndLabel(text: string): {
  unitTotal: number;
  unitLabel: string;
} {
  const explicit = text.match(
    /Units?\s*[:\-]\s*(\d+)\s*([A-Za-z ]{3,30})?/i
  );
  if (explicit) {
    const count = Math.max(1, Number(explicit[1]) || 1);
    const rawLabel = (explicit[2] || "").trim().toLowerCase();
    if (rawLabel.includes("capsule") || rawLabel.includes("kapsul")) {
      return { unitTotal: count, unitLabel: "Capsules Aired" };
    }
    if (rawLabel.includes("segment") || rawLabel.includes("segmen")) {
      return { unitTotal: count, unitLabel: "Segments Aired" };
    }
    if (rawLabel.includes("slot")) {
      return { unitTotal: count, unitLabel: "Slots Aired" };
    }
    return {
      unitTotal: count,
      unitLabel: explicit[2]?.trim() || "Slots Aired",
    };
  }

  const multiplier = text.match(/\(x\s*(\d+)\)|\bx\s*(\d+)\b/i);
  const inlineCount = text.match(
    /\b(\d+)\s+(capsules?|kapsul|segments?|segmen|slots?|spots?|bumpers?|tags?|episodes?|episod)\b/i
  );

  const count = multiplier
    ? Math.max(1, Number(multiplier[1] || multiplier[2]) || 1)
    : inlineCount
    ? Math.max(1, Number(inlineCount[1]) || 1)
    : 1;

  const lower = text.toLowerCase();
  if (lower.includes("capsule") || lower.includes("kapsul")) {
    return { unitTotal: count, unitLabel: "Capsules Aired" };
  }
  if (lower.includes("segment") || lower.includes("segmen")) {
    return { unitTotal: count, unitLabel: "Segments Aired" };
  }
  return { unitTotal: count, unitLabel: "Slots Aired" };
}

/**
 * Extracts a labeled value from a multi-column PDF line OR the next line if the
 * label sits above its value in a vertical table cell.
 */
function extractLabeledField(
  flatLines: Array<{ pageNumber: number; text: string }>,
  labelRegex: RegExp,
  stopLabelsRegex: RegExp
): string {
  for (let i = 0; i < flatLines.length; i += 1) {
    const line = flatLines[i].text;
    // First check column segments separated by >= 3 spaces
    const segments = line.split(/\s{3,}/);
    for (let sIdx = 0; sIdx < segments.length; sIdx += 1) {
      const seg = segments[sIdx].trim();
      const match = seg.match(labelRegex);
      if (!match) continue;

      let val = seg.slice((match.index ?? 0) + match[0].length).trim();
      val = val.replace(/^[:\-\s]+/, "").trim();

      // If another label appears later in the same segment, trim before it
      const stopMatch = val.match(stopLabelsRegex);
      if (stopMatch && stopMatch.index !== undefined && stopMatch.index > 0) {
        val = val.slice(0, stopMatch.index).trim();
      }

      if (val && !/^[:\-]+$/.test(val)) {
        return val;
      }

      // Check right-hand column on the same row (e.g. "Client   |   TNG Digital")
      if (sIdx + 1 < segments.length) {
        const nextCol = segments[sIdx + 1].trim();
        if (nextCol && !stopLabelsRegex.test(nextCol)) {
          return nextCol.replace(/^[:\-\s]+/, "").trim();
        }
      }

      // Check next line (vertical table cell: "Client:" on line i, value on line i+1)
      if (i + 1 < flatLines.length) {
        const nextLineFirstSeg = flatLines[i + 1].text
          .split(/\s{3,}/)[0]
          .trim();
        if (
          nextLineFirstSeg &&
          !stopLabelsRegex.test(nextLineFirstSeg) &&
          nextLineFirstSeg.length <= 160
        ) {
          return nextLineFirstSeg;
        }
      }
    }
  }
  return "";
}

function isNonTvSectionHeading(line: string): boolean {
  const lower = line.toLowerCase();
  if (
    /^\s*(?:\d+(?:\.\d+)?\s*)?(?:digital|ooh|out[- ]of[- ]home|radio|print|social\s*media|activation|on[- ]ground|ott|tonton)\b/i.test(
      line
    )
  ) {
    return true;
  }
  return (
    (lower.includes("digital") ||
      lower.includes("ooh") ||
      lower.includes("print") ||
      lower.includes("radio")) &&
    (lower.includes("benefit") ||
      lower.includes("ignored") ||
      lower.includes("entitlement") ||
      /^\s*\d+\.\d+/.test(line))
  );
}

function isTvBenefitHeading(line: string): boolean {
  return /\b(?:tv\s*benefit|airtime\s*entitlement|tv\s*entitlement|tv\s*sponsorship|broadcast\s*entitlement|4\.0\s*tv)\b/i.test(
    line
  );
}

function isProductionHeading(line: string): boolean {
  return /\b(?:production\s*memo|production\s*cost|kos\s*produksi|6\.0\s*production)\b/i.test(
    line
  );
}

function isEndOfMemoSection(line: string): boolean {
  return /^(?:\d+\.\d+\s+)?(?:terms\s*(?:&|and)\s*conditions|approval|prepared\s*by|verified\s*by|acknowledgement|sign\s*off|remarks|notes\s*:)/i.test(
    line.trim()
  );
}

function isTvProgrammeLine(line: string): boolean {
  return (
    /\b(?:programme|program)\s*[:\-]/i.test(line) ||
    KNOWN_PROGRAMMES.some((p) => p.pattern.test(line))
  );
}

export async function extractPdfPages(buffer: Uint8Array): Promise<{
  pages: PageLines[];
  totalPages: number;
  extractedCharCount: number;
}> {
  const loadingTask = pdfjsLib.getDocument({
    data: buffer,
    verbosity: 0,
    useSystemFonts: true,
  });

  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;
  const pages: PageLines[] = [];
  let extractedCharCount = 0;

  try {
    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      const page = await pdfDoc.getPage(pageNum);
      const content = await page.getTextContent();

      const runs: TextRun[] = [];
      for (const item of content.items) {
        if (!("str" in item) || !item.str) continue;
        const text = item.str.replace(/\u00a0/g, " ");
        if (!text.trim()) continue;
        const transform = Array.isArray(item.transform)
          ? item.transform
          : [1, 0, 0, 1, 0, 0];
        runs.push({
          str: text,
          x: Number(transform[4]) || 0,
          y: Number(transform[5]) || 0,
          width: Number(item.width) || 0,
        });
      }

      // Sort top-to-bottom (higher Y first in PDF coordinates), then left-to-right
      runs.sort((a, b) => {
        if (Math.abs(a.y - b.y) > 5) return b.y - a.y;
        return a.x - b.x;
      });

      const groupedRows: TextRun[][] = [];
      for (const run of runs) {
        const lastRow = groupedRows[groupedRows.length - 1];
        if (!lastRow || Math.abs(lastRow[0].y - run.y) > 5) {
          groupedRows.push([run]);
        } else {
          lastRow.push(run);
        }
      }

      const lines: string[] = [];
      for (const row of groupedRows) {
        row.sort((a, b) => a.x - b.x);
        let line = "";
        let prevEnd = row[0].x;
        for (let i = 0; i < row.length; i += 1) {
          const r = row[i];
          if (i > 0) {
            const gap = r.x - prevEnd;
            line += gap > 12 ? "   " : gap > 1.8 ? " " : "";
          }
          line += r.str;
          prevEnd = r.x + r.width;
        }
        const trimmed = line.trim();
        if (trimmed) {
          lines.push(trimmed);
          extractedCharCount += trimmed.length;
        }
      }

      pages.push({ pageNumber: pageNum, lines });
    }
  } finally {
    await loadingTask.destroy();
  }

  return { pages, totalPages, extractedCharCount };
}

export function parseMemoFromPages(
  pages: PageLines[],
  filename: string,
  totalPages: number,
  extractedCharCount: number
): ParsedMemoResult {
  const flatLines: Array<{ pageNumber: number; text: string }> = [];
  const pageTextBlocks: string[] = [];

  for (const p of pages) {
    for (const line of p.lines) {
      flatLines.push({ pageNumber: p.pageNumber, text: line });
    }
    if (p.lines.length > 0) {
      pageTextBlocks.push(`--- Page ${p.pageNumber} ---\n${p.lines.join("\n")}`);
    }
  }

  const fullText = flatLines.map((l) => l.text).join("\n");
  const extractedText = pageTextBlocks.join("\n\n");

  const anyHeaderStopRegex =
    /\b(?:memo\s*code|kod\s*memo|sponsorship\s*memo\s*(?:no|code)|memo\s*no|memo\s*ref|ref(?:erence)?\s*(?:no|code)|client(?:\s*name)?|nama\s*klien|klien|advertiser(?:\s*name)?|brand(?:\s*name)?|sponsor|sales\s*person|salesperson|account\s*manager|sales\s*exec(?:utive)?|pegawai\s*jualan|prepared\s*by|campaign\s*period|tempoh\s*kempen|campaign\s*date|campaign\s*duration|agency|date)\b\s*[:\-]?/i;

  // 1. General Memo Metadata
  let kodMemo = extractLabeledField(
    flatLines,
    /\b(?:memo\s*code|kod\s*memo|sponsorship\s*memo\s*(?:no|code)|memo\s*no|memo\s*ref|ref(?:erence)?\s*(?:no|code)|sm\s*no|document\s*no|contract\s*no)\b\s*[:\-]?/i,
    anyHeaderStopRegex
  );

  if (!kodMemo) {
    const codeMatch =
      fullText.match(/\b(OMNIA\/[A-Z0-9_-]+(?:\/[A-Z0-9_-]+)+)\b/i) ||
      fullText.match(
        /\b([A-Z]{2,12}\/[A-Z0-9_-]{2,16}\/\d{4}(?:\/[A-Z0-9_-]+)+)\b/
      ) ||
      fullText.match(/\b([A-Z]{2,8}\/[A-Z0-9-]+\/\d{4}\/\d+)\b/);
    if (codeMatch) {
      kodMemo = codeMatch[1].trim();
    }
  }

  let klien = extractLabeledField(
    flatLines,
    /\b(?:client(?:\s*name)?|nama\s*klien|klien|advertiser(?:\s*name)?|brand(?:\s*name)?|company(?:\s*name)?|account\s*name|pelanggan|prepared\s*for)\b\s*[:\-]?/i,
    anyHeaderStopRegex
  );

  // If still empty, check for Malaysian company names (Sdn Bhd / Berhad / Bhd) on pages 1-2
  if (!klien) {
    const topLines = flatLines.filter((l) => l.pageNumber <= 2);
    for (const { text } of topLines) {
      const segs = text.split(/\s{3,}/);
      for (const seg of segs) {
        const trimmed = seg.trim();
        if (
          /\b(?:sdn\.?\s*bhd\.?|berhad|bhd\.?|pte\.?\s*ltd\.?|plc)\b/i.test(
            trimmed
          ) &&
          !OWN_ORG_NAMES.test(trimmed) &&
          trimmed.length <= 120
        ) {
          klien = trimmed.replace(/^[:\-\s]+/, "").trim();
          break;
        }
      }
      if (klien) break;
    }
  }

  const salesPerson = extractLabeledField(
    flatLines,
    /\b(?:sales\s*person|salesperson|account\s*manager|account\s*exec(?:utive)?|sales\s*exec(?:utive)?|pegawai\s*jualan|client\s*service|prepared\s*by)\b\s*[:\-]?/i,
    anyHeaderStopRegex
  );

  let tempohKempen = extractLabeledField(
    flatLines,
    /\b(?:campaign\s*period|tempoh\s*kempen|campaign\s*date(?:s)?|campaign\s*duration|broadcast\s*period|airtime\s*period)\b\s*[:\-]?/i,
    anyHeaderStopRegex
  );

  if (!tempohKempen) {
    tempohKempen = extractDateRange(fullText) ?? "";
  }

  // Fallback code from filename only if no code was detected
  if (!kodMemo && extractedCharCount >= 20) {
    const baseName = filename
      .replace(/\.pdf$/i, "")
      .replace(/[^a-zA-Z0-9/_-]+/g, "_");
    kodMemo = `MEMO/${new Date().getFullYear()}/${baseName.slice(0, 24).toUpperCase()}`;
  }

  // 2. Locate sections & track pages
  let mode: "none" | "tv" | "ignored" | "production" = "none";
  let tvBenefitPage: number | null = null;
  let productionPage: number | null = null;

  const tvLines: string[] = [];
  const prodLines: string[] = [];

  for (const { pageNumber, text } of flatLines) {
    if (isProductionHeading(text)) {
      mode = "production";
      productionPage ??= pageNumber;
      continue;
    }
    if (isTvBenefitHeading(text)) {
      mode = "tv";
      tvBenefitPage ??= pageNumber;
      continue;
    }
    if (isNonTvSectionHeading(text)) {
      mode = "ignored";
      continue;
    }
    if (isEndOfMemoSection(text)) {
      mode = "none";
      continue;
    }

    if (mode === "tv") {
      tvLines.push(text);
    } else if (mode === "production") {
      prodLines.push(text);
    }
  }

  // Fallback scan if document didn't use standard headings
  if (tvLines.length === 0) {
    for (const { pageNumber, text } of flatLines) {
      if (isTvProgrammeLine(text) && !isNonTvSectionHeading(text)) {
        tvLines.push(text);
        tvBenefitPage ??= pageNumber;
      }
    }
  }

  // 3. Parse TV Benefits (supports multi-line blocks AND single-line table rows)
  const tvBenefits: ParsedTvBenefit[] = [];
  const nowTs = Date.now();

  let currentBlock: {
    programme: string;
    deliverable: string;
    period: string;
    mediaValue: number;
    tvInvestment: number;
    rawLines: string[];
  } | null = null;

  const flushTvBlock = () => {
    if (!currentBlock) return;
    const combined = currentBlock.rawLines.join(" ");
    const { unitTotal, unitLabel } = extractUnitsAndLabel(combined);
    tvBenefits.push({
      id: `ext-tv-${nowTs}-${tvBenefits.length}`,
      programme: canonicalizeProgramme(currentBlock.programme),
      deliverable:
        currentBlock.deliverable || "TV Broadcast Sponsorship Commitment",
      period:
        currentBlock.period ||
        extractDateRange(combined) ||
        tempohKempen ||
        "",
      mediaValue: currentBlock.mediaValue,
      tvInvestment: currentBlock.tvInvestment,
      unitTotal,
      unitLabel,
    });
    currentBlock = null;
  };

  for (const line of tvLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Skip table header & total rows
    if (
      /^(?:no\.?|programme|program|channel|station)\b.*(?:deliverable|entitlement|investment|media\s*value|period|cost)/i.test(
        trimmed
      ) ||
      /^(?:sub\s*total|subtotal|grand\s*total|total)\b/i.test(trimmed)
    ) {
      continue;
    }

    const explicitProg = trimmed.match(
      /^(?:\d+\.\s*)?(?:programme|program)\s*[:\-]\s*(.+)$/i
    );
    if (explicitProg) {
      flushTvBlock();
      const progTitle = explicitProg[1].split(/\s{3,}/)[0].trim();
      currentBlock = {
        programme: progTitle,
        deliverable: "",
        period: "",
        mediaValue: 0,
        tvInvestment: 0,
        rawLines: [trimmed],
      };
      const sameLineAmounts = extractRmAmounts(trimmed);
      if (sameLineAmounts.length >= 2) {
        currentBlock.mediaValue = Math.max(sameLineAmounts[0], sameLineAmounts[1]);
        currentBlock.tvInvestment = Math.min(sameLineAmounts[0], sameLineAmounts[1]);
      } else if (sameLineAmounts.length === 1) {
        currentBlock.tvInvestment = sameLineAmounts[0];
      }
      continue;
    }

    const amountsOnLine = extractRmAmounts(trimmed);
    const matchedKnown = KNOWN_PROGRAMMES.find((p) => p.pattern.test(trimmed));

    // Match single-line table row: either known programme OR any TV section row with amounts + multi-columns
    const looksLikeTableRow =
      amountsOnLine.length > 0 &&
      !/^(?:media\s*value|tv\s*investment|investment|amount|cost|units?)\s*[:\-]/i.test(
        trimmed
      ) &&
      (Boolean(matchedKnown) || trimmed.split(/\s{3,}/).length >= 2);

    if (looksLikeTableRow) {
      flushTvBlock();
      const segs = trimmed.split(/\s{3,}/).map((s) => s.trim());
      const periodMatch = extractDateRange(trimmed);

      let progName = matchedKnown
        ? matchedKnown.canonical
        : segs[0]?.replace(/^\d+\.\s*/, "") || "TV3 Sponsorship";
      if (/^(?:tv3|tv9|8tv)$/i.test(progName) && segs[1]) {
        progName = `${segs[1]} (${progName.toUpperCase()})`;
      }

      let deliverable = "";
      if (matchedKnown) {
        deliverable = trimmed
          .replace(/^\d+\.\s*/, "")
          .replace(matchedKnown.pattern, "")
          .replace(/\(TV3\)/gi, "")
          .replace(/(?:RM|MYR)\s*[\d,]+(?:\.\d{1,2})?/gi, "")
          .replace(/\b\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?\b/g, "");
        if (periodMatch) deliverable = deliverable.replace(periodMatch, "");
        deliverable = deliverable
          .replace(/\s{2,}/g, " ")
          .replace(/^[\s\-|•:]+|[\s\-|•:]+$/g, "")
          .trim();
      } else if (segs.length >= 2) {
        deliverable = segs
          .slice(1)
          .filter(
            (s) =>
              extractRmAmounts(s).length === 0 &&
              (!periodMatch || !s.includes(periodMatch))
          )
          .join(" - ")
          .trim();
      }

      let mediaValue = 0;
      let tvInvestment = 0;
      if (amountsOnLine.length >= 2) {
        mediaValue = Math.max(
          amountsOnLine[amountsOnLine.length - 2],
          amountsOnLine[amountsOnLine.length - 1]
        );
        tvInvestment = Math.min(
          amountsOnLine[amountsOnLine.length - 2],
          amountsOnLine[amountsOnLine.length - 1]
        );
      } else if (amountsOnLine.length === 1) {
        tvInvestment = amountsOnLine[0];
      }

      currentBlock = {
        programme: progName,
        deliverable,
        period: periodMatch || "",
        mediaValue,
        tvInvestment,
        rawLines: [trimmed],
      };
      continue;
    }

    if (currentBlock) {
      currentBlock.rawLines.push(trimmed);

      const delivMatch = trimmed.match(
        /^(?:deliverable|commitment|entitlement|package)\s*[:\-]\s*(.+)$/i
      );
      if (delivMatch) {
        currentBlock.deliverable = delivMatch[1].trim();
        continue;
      }

      const periodFieldMatch = trimmed.match(
        /^(?:period|broadcast\s*period|tempoh(?:\s*siaran)?)\s*[:\-]\s*(.+)$/i
      );
      if (periodFieldMatch) {
        currentBlock.period = periodFieldMatch[1].trim();
        continue;
      }

      const mediaMatch = trimmed.match(
        /media\s*value\s*[:\-]\s*(?:RM|MYR)?\s*([\d,]+(?:\.\d{1,2})?)/i
      );
      if (mediaMatch) {
        currentBlock.mediaValue = parseAmount(mediaMatch[1]);
        continue;
      }

      const investMatch = trimmed.match(
        /(?:tv\s*investment|investment|net\s*amount|total\s*investment)\s*[:\-]\s*(?:RM|MYR)?\s*([\d,]+(?:\.\d{1,2})?)/i
      );
      if (investMatch) {
        currentBlock.tvInvestment = parseAmount(investMatch[1]);
        continue;
      }

      if (
        !currentBlock.deliverable &&
        !/^units?\s*[:\-]/i.test(trimmed) &&
        amountsOnLine.length === 0
      ) {
        currentBlock.deliverable = trimmed;
      }
    }
  }
  flushTvBlock();

  // 4. Parse Production Items (ONLY Property: TV / TV table rows)
  const productionItems: ParsedProductionItem[] = [];
  let currentProd: {
    property: string;
    productionType: string;
    period: string;
    actualCost: number;
    ignoreNonTv: boolean;
  } | null = null;

  const flushProd = () => {
    if (!currentProd) return;
    if (!currentProd.ignoreNonTv && /tv/i.test(currentProd.property)) {
      productionItems.push({
        id: `ext-prod-${nowTs}-${productionItems.length}`,
        property: "Property: TV",
        productionType: currentProd.productionType || "TV Production",
        period: currentProd.period || tempohKempen || "",
        actualCost: currentProd.actualCost,
      });
    }
    currentProd = null;
  };

  for (const line of prodLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (
      /^(?:property|item|production\s*type)\b.*(?:cost|amount|period)/i.test(
        trimmed
      ) ||
      /^(?:sub\s*total|subtotal|grand\s*total|total)\b/i.test(trimmed)
    ) {
      continue;
    }

    const propMatch = trimmed.match(
      /^(?:[-•\d.]+\s*)?property\s*[:\-]\s*(.+)$/i
    );
    if (propMatch) {
      flushProd();
      const propVal = propMatch[1].split(/\s{3,}/)[0].trim();
      const isTv =
        /\btv\b/i.test(propVal) &&
        !/\b(digital|print|ooh|radio|social)\b/i.test(propVal);
      currentProd = {
        property: isTv ? "Property: TV" : `Property: ${propVal}`,
        productionType: "",
        period: "",
        actualCost: 0,
        ignoreNonTv: !isTv,
      };
      const sameLineAmounts = extractRmAmounts(trimmed);
      if (sameLineAmounts.length > 0) {
        currentProd.actualCost = sameLineAmounts[sameLineAmounts.length - 1];
      }
      continue;
    }

    // Handle table row starting with TV or containing Property: TV
    if (
      /\bproperty\s*:\s*tv\b/i.test(trimmed) ||
      /^(?:\d+\.\s*)?tv\s{2,}/i.test(trimmed)
    ) {
      flushProd();
      const amounts = extractRmAmounts(trimmed);
      const periodMatch = extractDateRange(trimmed);
      const typePart = trimmed
        .replace(/\bproperty\s*:\s*tv\b/gi, "")
        .replace(/^(?:\d+\.\s*)?tv\b/i, "")
        .replace(/(?:RM|MYR)\s*[\d,]+(?:\.\d{1,2})?/gi, "")
        .replace(/\b\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?\b/g, "")
        .replace(periodMatch ?? "", "")
        .replace(/\s{2,}/g, " ")
        .trim();
      currentProd = {
        property: "Property: TV",
        productionType: typePart,
        period: periodMatch || "",
        actualCost: amounts[amounts.length - 1] ?? 0,
        ignoreNonTv: false,
      };
      continue;
    }

    // Explicitly skip non-TV production rows in tables
    if (/^(?:\d+\.\s*)?(?:digital|ooh|print|radio)\s{2,}/i.test(trimmed)) {
      flushProd();
      continue;
    }

    if (currentProd && !currentProd.ignoreNonTv) {
      const typeMatch = trimmed.match(
        /^(?:production\s*type|item|description|type)\s*[:\-]\s*(.+)$/i
      );
      if (typeMatch) {
        currentProd.productionType = typeMatch[1].trim();
        continue;
      }
      const periodMatch = trimmed.match(/^(?:period|tempoh)\s*[:\-]\s*(.+)$/i);
      if (periodMatch) {
        currentProd.period = periodMatch[1].trim();
        continue;
      }
      const costMatch = trimmed.match(
        /(?:actual\s*cost|cost|amount)\s*[:\-]\s*(?:RM|MYR)?\s*([\d,]+(?:\.\d{1,2})?)/i
      );
      if (costMatch) {
        currentProd.actualCost = parseAmount(costMatch[1]);
        continue;
      }
      const fallbackCost = extractRmAmounts(trimmed);
      if (fallbackCost.length > 0 && currentProd.actualCost === 0) {
        currentProd.actualCost = fallbackCost[fallbackCost.length - 1];
      }
    }
  }
  flushProd();

  return {
    kodMemo,
    klien,
    salesPerson,
    tempohKempen,
    totalPages: Math.max(1, totalPages),
    tvBenefitPageLabel: `Page ${
      tvBenefitPage ?? Math.min(4, Math.max(1, totalPages))
    }`,
    productionPageLabel: `Page ${
      productionPage ?? Math.min(6, Math.max(1, totalPages))
    }`,
    tvBenefits,
    productionItems,
    extractedCharCount,
    extractedText,
    parserMethod: "local-pdf-parser",
  };
}

export async function parseMemoFromBufferOrText(params: {
  filename: string;
  base64Data?: string;
  sampleMemoText?: string;
}): Promise<ParsedMemoResult> {
  if (params.sampleMemoText) {
    const lines = params.sampleMemoText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    return parseMemoFromPages(
      [{ pageNumber: 1, lines }],
      params.filename,
      7,
      params.sampleMemoText.length
    );
  }

  if (!params.base64Data) {
    throw new Error("A PDF file or memo content is required for extraction.");
  }

  const binary = Buffer.from(params.base64Data, "base64");
  const uint8 = new Uint8Array(binary);
  const { pages, totalPages, extractedCharCount } = await extractPdfPages(
    uint8
  );

  return parseMemoFromPages(
    pages,
    params.filename,
    totalPages,
    extractedCharCount
  );
}
