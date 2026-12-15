import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db, handleFirestoreError, OperationType } from "../firebase";
import type {
  ActivityLogEntry,
  CommitmentStatus,
  ProductionItem,
  SponsorshipMemo,
  TvBenefitItem,
} from "../types/memo";
import {
  getMemoYear,
  normalizeProgramName,
  normalizeStatus,
  normalizeUnitLabel,
} from "../utils/formatters";
import {
  compressBytesGzipBase64,
  compressTextForArchive,
  decompressBytesGzipBase64,
  decompressTextFromArchive,
  deleteLocalPdfBuffer,
  getLocalPdfBuffer,
  MAX_CLOUD_PDF_BASE64_CHARS,
  MAX_CLOUD_TEXT_CHARS,
  saveLocalPdfBuffer,
  supportsGzipStreams,
} from "../utils/pdfArchive";

export interface MemoSourceArchiveView {
  memoId: string;
  filename: string;
  fileSizeBytes: number;
  totalPages: number;
  extractedText: string;
  pdfArrayBuffer: ArrayBuffer | null;
  storedInCloudBinary: boolean;
  cachedLocally: boolean;
  cloudBytesEstimate: number;
}

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: "custodian" | "admin";
  seededSampleData: boolean;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function sanitizeId(raw: string, fallbackPrefix = "doc"): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
  if (cleaned.length >= 1 && VALID_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now()}`;
}

function clampString(val: unknown, maxLen: number, fallback = ""): string {
  const str = typeof val === "string" ? val.trim() : fallback;
  return str.slice(0, maxLen);
}

function clampNonEmptyString(
  val: unknown,
  maxLen: number,
  fallback: string
): string {
  const str = clampString(val, maxLen, "");
  return str.length > 0 ? str : fallback.slice(0, maxLen);
}

function clampAmount(val: unknown): number {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(100000000, Math.round(num * 100) / 100);
}

function clampInt(val: unknown, min: number, max: number): number {
  const num = typeof val === "number" ? Math.round(val) : Math.round(Number(val));
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

function toIsoString(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === "string" && ts) return ts;
  return new Date().toISOString();
}

export async function ensureUserProfile(user: User): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  const ref = doc(db, "users", user.uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    const data = snap.data();
    return {
      uid: String(data.uid ?? user.uid),
      email: String(data.email ?? user.email ?? "custodian@tv3.com.my"),
      displayName: String(
        data.displayName ?? user.displayName ?? "TV3 Custodian"
      ),
      photoURL: String(data.photoURL ?? user.photoURL ?? ""),
      role: data.role === "admin" ? "admin" : "custodian",
      seededSampleData: Boolean(data.seededSampleData),
    };
  }

  const email = clampNonEmptyString(
    user.email,
    200,
    "custodian@tv3.com.my"
  );
  const displayName = clampNonEmptyString(
    user.displayName || email.split("@")[0],
    120,
    "TV3 Custodian"
  );
  const photoURL = clampString(user.photoURL, 500, "");

  try {
    await setDoc(ref, {
      uid: user.uid,
      email,
      displayName,
      photoURL,
      role: "custodian",
      seededSampleData: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    uid: user.uid,
    email,
    displayName,
    photoURL,
    role: "custodian",
    seededSampleData: false,
  };
}

export async function loadAllUserMemos(uid: string): Promise<SponsorshipMemo[]> {
  let memoDocs;
  try {
    memoDocs = await getDocs(
      query(collection(db, "memos"), where("ownerId", "==", uid), limit(100))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "memos");
  }

  if (memoDocs.empty) {
    return [];
  }

  let benefitDocs;
  try {
    benefitDocs = await getDocs(
      query(
        collection(db, "tvBenefits"),
        where("ownerId", "==", uid),
        limit(300)
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "tvBenefits");
  }

  let prodDocs;
  try {
    prodDocs = await getDocs(
      query(
        collection(db, "productionItems"),
        where("ownerId", "==", uid),
        limit(200)
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "productionItems");
  }

  const benefitsByMemo = new Map<string, TvBenefitItem[]>();
  benefitDocs.forEach((docSnap) => {
    const d = docSnap.data();
    const memoId = String(d.memoId ?? "");
    const item: TvBenefitItem = {
      id: docSnap.id,
      programme: normalizeProgramName(String(d.programme ?? "")),
      deliverable: String(d.deliverable ?? ""),
      period: String(d.period ?? ""),
      mediaValue: Number(d.mediaValue ?? 0),
      tvInvestment: Number(d.tvInvestment ?? 0),
      status: normalizeStatus(String(d.status ?? "Not Aired")),
      actualAirDate: String(d.actualAirDate ?? "-"),
      unitsCompleted: Number(d.unitsCompleted ?? 0),
      unitsTotal: Math.max(1, Number(d.unitsTotal ?? 1)),
      unitLabel: normalizeUnitLabel(String(d.unitLabel ?? "Slots Aired")),
      notes: String(d.notes ?? ""),
    };
    const arr = benefitsByMemo.get(memoId) ?? [];
    arr.push(item);
    benefitsByMemo.set(memoId, arr);
  });

  const prodsByMemo = new Map<string, ProductionItem[]>();
  prodDocs.forEach((docSnap) => {
    const d = docSnap.data();
    const memoId = String(d.memoId ?? "");
    const item: ProductionItem = {
      id: docSnap.id,
      property: String(d.property ?? "Property: TV"),
      productionType: String(d.productionType ?? ""),
      period: String(d.period ?? ""),
      actualCost: Number(d.actualCost ?? 0),
      status: normalizeStatus(String(d.status ?? "Not Aired")),
      completedDate: String(d.completedDate ?? "-"),
      notes: String(d.notes ?? ""),
    };
    const arr = prodsByMemo.get(memoId) ?? [];
    arr.push(item);
    prodsByMemo.set(memoId, arr);
  });

  const memos: SponsorshipMemo[] = memoDocs.docs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      kodMemo: String(d.kodMemo ?? ""),
      klien: String(d.klien ?? ""),
      salesPerson: String(d.salesPerson ?? ""),
      tempohKempen: String(d.tempohKempen ?? ""),
      displayTempohSiaran: String(d.displayTempohSiaran ?? ""),
      filename: String(d.filename ?? ""),
      tvBenefits: benefitsByMemo.get(docSnap.id) ?? [],
      productionItems: prodsByMemo.get(docSnap.id) ?? [],
      activityLogs: [],
      createdAt: toIsoString(d.createdAt),
    };
  });

  return memos.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function loadMemoActivityLogs(
  uid: string,
  memoId: string
): Promise<ActivityLogEntry[]> {
  const path = `memos/${memoId}/activityLogs`;
  let snap;
  try {
    snap = await getDocs(
      query(
        collection(db, "memos", memoId, "activityLogs"),
        where("ownerId", "==", uid),
        limit(50)
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const entries = snap.docs.map((docSnap) => {
    const d = docSnap.data();
    const hl = String(d.highlightStatus ?? "");
    const highlightStatus: CommitmentStatus | undefined =
      hl === "Not Aired" || hl === "In Progress" || hl === "Completed"
        ? hl
        : undefined;
    return {
      id: docSnap.id,
      subject: String(d.subject ?? ""),
      message: String(d.message ?? ""),
      highlightStatus,
      timestamp: String(d.timestamp ?? ""),
      _createdMs:
        d.createdAt instanceof Timestamp ? d.createdAt.toMillis() : 0,
    };
  });

  entries.sort((a, b) => b._createdMs - a._createdMs);

  return entries.map(({ _createdMs: _unused, ...entry }) => entry);
}

function buildMemoPayload(uid: string, memo: SponsorshipMemo, memoId: string) {
  const year = clampInt(getMemoYear(memo), 2020, 2035);
  return {
    id: memoId,
    ownerId: uid,
    kodMemo: clampNonEmptyString(memo.kodMemo, 120, "OMNIA/MEMO"),
    klien: clampNonEmptyString(memo.klien, 160, "Unknown Client"),
    salesPerson: clampString(memo.salesPerson, 160, ""),
    tempohKempen: clampString(memo.tempohKempen, 120, ""),
    displayTempohSiaran: clampString(memo.displayTempohSiaran, 120, ""),
    filename: clampString(memo.filename, 260, ""),
    memoYear: year,
  };
}

function buildBenefitPayload(
  uid: string,
  memoId: string,
  benefit: TvBenefitItem,
  benefitId: string
) {
  const unitsTotal = clampInt(benefit.unitsTotal, 1, 10000);
  const unitsCompleted = clampInt(benefit.unitsCompleted, 0, unitsTotal);
  return {
    id: benefitId,
    ownerId: uid,
    memoId,
    programme: clampNonEmptyString(benefit.programme, 120, "Buletin Utama (TV3)"),
    deliverable: clampNonEmptyString(benefit.deliverable, 500, "TV Sponsorship"),
    period: clampString(benefit.period, 120, ""),
    mediaValue: clampAmount(benefit.mediaValue),
    tvInvestment: clampAmount(benefit.tvInvestment),
    status: normalizeStatus(benefit.status),
    actualAirDate: clampString(benefit.actualAirDate, 60, "-"),
    unitsCompleted,
    unitsTotal,
    unitLabel: clampNonEmptyString(benefit.unitLabel, 60, "Slots Aired"),
    notes: clampString(benefit.notes, 1000, ""),
  };
}

function buildProductionPayload(
  uid: string,
  memoId: string,
  prod: ProductionItem,
  prodId: string
) {
  return {
    id: prodId,
    ownerId: uid,
    memoId,
    property: clampNonEmptyString(prod.property, 80, "Property: TV"),
    productionType: clampNonEmptyString(
      prod.productionType,
      200,
      "TV Production"
    ),
    period: clampString(prod.period, 120, ""),
    actualCost: clampAmount(prod.actualCost),
    status: normalizeStatus(prod.status),
    completedDate: clampString(prod.completedDate, 60, "-"),
    notes: clampString(prod.notes, 1000, ""),
  };
}

function buildActivityLogPayload(
  uid: string,
  memoId: string,
  entry: ActivityLogEntry,
  logId: string
) {
  return {
    id: logId,
    ownerId: uid,
    memoId,
    subject: clampNonEmptyString(entry.subject, 200, "Memo Update"),
    message: clampNonEmptyString(entry.message, 1000, "Record updated."),
    highlightStatus: entry.highlightStatus ?? "",
    timestamp: clampNonEmptyString(entry.timestamp, 60, "-"),
  };
}

function scopeIdForUser(uid: string, rawId: string, prefix: string): string {
  const uidTag = sanitizeId(uid.slice(0, 10), "u");
  const base = sanitizeId(rawId, prefix);
  if (base.startsWith(`${uidTag}-`)) {
    return base.slice(0, 96);
  }
  return `${uidTag}-${base}`.slice(0, 96);
}

export async function saveMemoToFirestore(
  uid: string,
  memo: SponsorshipMemo,
  isUpdateExisting = false
): Promise<SponsorshipMemo> {
  const memoId = isUpdateExisting
    ? sanitizeId(memo.id, "memo")
    : scopeIdForUser(uid, memo.id, "memo");
  const memoRef = doc(db, "memos", memoId);
  const memoPayload = buildMemoPayload(uid, memo, memoId);

  if (isUpdateExisting) {
    try {
      await updateDoc(memoRef, {
        kodMemo: memoPayload.kodMemo,
        klien: memoPayload.klien,
        salesPerson: memoPayload.salesPerson,
        tempohKempen: memoPayload.tempohKempen,
        displayTempohSiaran: memoPayload.displayTempohSiaran,
        filename: memoPayload.filename,
        memoYear: memoPayload.memoYear,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `memos/${memoId}`);
    }
  } else {
    try {
      await setDoc(memoRef, {
        ...memoPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `memos/${memoId}`);
    }
  }

  const batch = writeBatch(db);
  const normalizedBenefits: TvBenefitItem[] = [];
  const normalizedProds: ProductionItem[] = [];
  const normalizedLogs: ActivityLogEntry[] = [];

  memo.tvBenefits.forEach((b, idx) => {
    const bId = scopeIdForUser(
      uid,
      b.id || `${memoId}-tv-${idx + 1}`,
      "tv"
    );
    const payload = buildBenefitPayload(uid, memoId, b, bId);
    batch.set(doc(db, "tvBenefits", bId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    normalizedBenefits.push({
      id: bId,
      programme: payload.programme,
      deliverable: payload.deliverable,
      period: payload.period,
      mediaValue: payload.mediaValue,
      tvInvestment: payload.tvInvestment,
      status: payload.status,
      actualAirDate: payload.actualAirDate,
      unitsCompleted: payload.unitsCompleted,
      unitsTotal: payload.unitsTotal,
      unitLabel: payload.unitLabel,
      notes: payload.notes,
    });
  });

  memo.productionItems.forEach((p, idx) => {
    const pId = scopeIdForUser(
      uid,
      p.id || `${memoId}-prod-${idx + 1}`,
      "prod"
    );
    const payload = buildProductionPayload(uid, memoId, p, pId);
    batch.set(doc(db, "productionItems", pId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    normalizedProds.push({
      id: pId,
      property: payload.property,
      productionType: payload.productionType,
      period: payload.period,
      actualCost: payload.actualCost,
      status: payload.status,
      completedDate: payload.completedDate,
      notes: payload.notes,
    });
  });

  const logsToWrite = isUpdateExisting
    ? memo.activityLogs.slice(0, 1)
    : memo.activityLogs;
  logsToWrite.forEach((l, idx) => {
    const lId = scopeIdForUser(
      uid,
      l.id || `${memoId}-log-${idx + 1}`,
      "log"
    );
    const payload = buildActivityLogPayload(uid, memoId, l, lId);
    batch.set(doc(db, "memos", memoId, "activityLogs", lId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    normalizedLogs.push({
      id: lId,
      subject: payload.subject,
      message: payload.message,
      highlightStatus: l.highlightStatus,
      timestamp: payload.timestamp,
    });
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `memos/${memoId}`);
  }

  return {
    ...memo,
    id: memoId,
    tvBenefits: normalizedBenefits,
    productionItems: normalizedProds,
    activityLogs: isUpdateExisting ? memo.activityLogs : normalizedLogs,
  };
}

export async function updateMemoCommitmentsInFirestore(
  uid: string,
  prevMemo: SponsorshipMemo,
  nextMemo: SponsorshipMemo,
  newLogEntries: ActivityLogEntry[]
): Promise<void> {
  const memoId = sanitizeId(nextMemo.id, "memo");

  for (const nextBenefit of nextMemo.tvBenefits) {
    const prevBenefit = prevMemo.tvBenefits.find((b) => b.id === nextBenefit.id);
    if (!prevBenefit) continue;
    const changed =
      prevBenefit.status !== nextBenefit.status ||
      prevBenefit.actualAirDate !== nextBenefit.actualAirDate ||
      prevBenefit.unitsCompleted !== nextBenefit.unitsCompleted ||
      prevBenefit.notes !== nextBenefit.notes;
    if (!changed) continue;

    const unitsTotal = clampInt(nextBenefit.unitsTotal, 1, 10000);
    const unitsCompleted = clampInt(nextBenefit.unitsCompleted, 0, unitsTotal);
    const path = `tvBenefits/${nextBenefit.id}`;
    try {
      await updateDoc(doc(db, "tvBenefits", nextBenefit.id), {
        status: normalizeStatus(nextBenefit.status),
        actualAirDate: clampString(nextBenefit.actualAirDate, 60, "-"),
        unitsCompleted,
        notes: clampString(nextBenefit.notes, 1000, ""),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  for (const nextProd of nextMemo.productionItems) {
    const prevProd = prevMemo.productionItems.find((p) => p.id === nextProd.id);
    if (!prevProd) continue;
    const changed =
      prevProd.status !== nextProd.status ||
      prevProd.completedDate !== nextProd.completedDate ||
      prevProd.notes !== nextProd.notes;
    if (!changed) continue;

    const path = `productionItems/${nextProd.id}`;
    try {
      await updateDoc(doc(db, "productionItems", nextProd.id), {
        status: normalizeStatus(nextProd.status),
        completedDate: clampString(nextProd.completedDate, 60, "-"),
        notes: clampString(nextProd.notes, 1000, ""),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  if (newLogEntries.length > 0) {
    const batch = writeBatch(db);
    newLogEntries.forEach((entry, idx) => {
      const logId = scopeIdForUser(
        uid,
        entry.id || `log-${Date.now()}-${idx}`,
        "log"
      );
      const payload = buildActivityLogPayload(uid, memoId, entry, logId);
      batch.set(doc(db, "memos", memoId, "activityLogs", logId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `memos/${memoId}/activityLogs`
      );
    }
  }
}

export async function saveMemoSourceArchive(
  uid: string,
  memoId: string,
  params: {
    filename: string;
    totalPages: number;
    pdfArrayBuffer?: ArrayBuffer;
    extractedText?: string;
  }
): Promise<{ savedLocally: boolean; storedCloudBinary: boolean }> {
  const safeMemoId = sanitizeId(memoId, "memo");
  const safeFilename = clampNonEmptyString(
    params.filename,
    260,
    "Sponsorship_Memo.pdf"
  );
  const safePages = clampInt(params.totalPages, 1, 500);
  const rawBuffer = params.pdfArrayBuffer;
  const fileSizeBytes = clampInt(rawBuffer?.byteLength ?? 0, 0, 50000000);

  let savedLocally = false;
  if (rawBuffer && rawBuffer.byteLength > 0) {
    savedLocally = await saveLocalPdfBuffer(safeMemoId, rawBuffer);
  }

  let encoding: "gzip-base64" | "plain" = "plain";
  let compressedText = "";
  let compressedPdfBase64 = "";
  let hasPdfBinary = false;

  const rawText = (params.extractedText ?? "").trim();

  if (supportsGzipStreams()) {
    encoding = "gzip-base64";
    if (rawText) {
      let textCandidate = rawText;
      let textResult = await compressTextForArchive(textCandidate);
      if (textResult.encoding !== "gzip-base64") {
        // Trim source text if extraordinarily large so gzip base64 stays within Firestore limit
        textCandidate = rawText.slice(0, 180000);
        textResult = await compressTextForArchive(textCandidate);
      }
      if (textResult.encoding === "gzip-base64") {
        compressedText = textResult.data.slice(0, MAX_CLOUD_TEXT_CHARS);
      } else {
        encoding = "plain";
        compressedText = rawText.slice(0, MAX_CLOUD_TEXT_CHARS);
      }
    }

    if (
      encoding === "gzip-base64" &&
      rawBuffer &&
      rawBuffer.byteLength > 0 &&
      rawBuffer.byteLength <= 1500000
    ) {
      try {
        const pdfResult = await compressBytesGzipBase64(
          new Uint8Array(rawBuffer)
        );
        if (
          pdfResult.encoding === "gzip-base64" &&
          pdfResult.base64.length <= MAX_CLOUD_PDF_BASE64_CHARS
        ) {
          compressedPdfBase64 = pdfResult.base64;
          hasPdfBinary = true;
        }
      } catch {
        compressedPdfBase64 = "";
        hasPdfBinary = false;
      }
    }
  } else {
    encoding = "plain";
    compressedText = rawText.slice(0, MAX_CLOUD_TEXT_CHARS);
  }

  // Only write to Firestore if there is text or a compact PDF to preserve
  if (!compressedText && !hasPdfBinary && !rawBuffer) {
    return { savedLocally, storedCloudBinary: false };
  }

  const path = `memos/${safeMemoId}/sourceArchive/archive`;
  const archiveRef = doc(db, "memos", safeMemoId, "sourceArchive", "archive");

  let existingSnap;
  try {
    existingSnap = await getDoc(archiveRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const mutableFields = {
    filename: safeFilename,
    fileSizeBytes,
    totalPages: safePages,
    encoding,
    compressedText,
    compressedPdfBase64,
    hasPdfBinary,
    updatedAt: serverTimestamp(),
  };

  if (existingSnap.exists()) {
    try {
      await updateDoc(archiveRef, mutableFields);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(archiveRef, {
        id: "archive",
        ownerId: uid,
        memoId: safeMemoId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  return { savedLocally, storedCloudBinary: hasPdfBinary };
}

export async function loadMemoSourceArchive(
  memoId: string,
  fallbackFilename: string
): Promise<MemoSourceArchiveView> {
  const safeMemoId = sanitizeId(memoId, "memo");
  const path = `memos/${safeMemoId}/sourceArchive/archive`;
  const archiveRef = doc(db, "memos", safeMemoId, "sourceArchive", "archive");

  const [localBuffer, cloudSnap] = await Promise.all([
    getLocalPdfBuffer(safeMemoId),
    getDoc(archiveRef).catch((error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }),
  ]);

  if (!cloudSnap.exists()) {
    return {
      memoId: safeMemoId,
      filename: fallbackFilename || "Sponsorship_Memo.pdf",
      fileSizeBytes: localBuffer?.byteLength ?? 0,
      totalPages: 1,
      extractedText: "",
      pdfArrayBuffer: localBuffer,
      storedInCloudBinary: false,
      cachedLocally: Boolean(localBuffer),
      cloudBytesEstimate: 0,
    };
  }

  const d = cloudSnap.data();
  const encoding: "gzip-base64" | "plain" =
    d.encoding === "gzip-base64" ? "gzip-base64" : "plain";
  const compressedText = String(d.compressedText ?? "");
  const compressedPdfBase64 = String(d.compressedPdfBase64 ?? "");
  const hasPdfBinary = Boolean(d.hasPdfBinary) && compressedPdfBase64.length > 0;

  const extractedText = compressedText
    ? await decompressTextFromArchive(compressedText, encoding)
    : "";

  let pdfArrayBuffer: ArrayBuffer | null = localBuffer;
  if (!pdfArrayBuffer && hasPdfBinary && encoding === "gzip-base64") {
    try {
      const bytes = await decompressBytesGzipBase64(compressedPdfBase64);
      const bufferCopy = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(bufferCopy).set(bytes);
      pdfArrayBuffer = bufferCopy;
      // Warm local cache for instant future previews
      void saveLocalPdfBuffer(safeMemoId, bufferCopy);
    } catch {
      pdfArrayBuffer = null;
    }
  }

  const cloudBytesEstimate =
    compressedText.length + compressedPdfBase64.length + 320;

  return {
    memoId: safeMemoId,
    filename: String(d.filename ?? fallbackFilename ?? "Sponsorship_Memo.pdf"),
    fileSizeBytes: Number(d.fileSizeBytes ?? pdfArrayBuffer?.byteLength ?? 0),
    totalPages: Math.max(1, Number(d.totalPages ?? 1)),
    extractedText,
    pdfArrayBuffer,
    storedInCloudBinary: hasPdfBinary,
    cachedLocally: Boolean(localBuffer),
    cloudBytesEstimate,
  };
}

export async function deleteMemoFromFirestore(
  uid: string,
  memo: SponsorshipMemo
): Promise<void> {
  const memoId = sanitizeId(memo.id, "memo");

  let logsSnap;
  try {
    logsSnap = await getDocs(
      query(
        collection(db, "memos", memoId, "activityLogs"),
        where("ownerId", "==", uid),
        limit(50)
      )
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      `memos/${memoId}/activityLogs`
    );
  }

  const archiveRef = doc(db, "memos", memoId, "sourceArchive", "archive");
  let archiveExists = false;
  try {
    const archiveSnap = await getDoc(archiveRef);
    archiveExists = archiveSnap.exists();
  } catch {
    archiveExists = false;
  }

  const batch = writeBatch(db);
  logsSnap.docs.forEach((logDoc) => {
    batch.delete(logDoc.ref);
  });
  if (archiveExists) {
    batch.delete(archiveRef);
  }
  memo.tvBenefits.forEach((b) => {
    batch.delete(doc(db, "tvBenefits", b.id));
  });
  memo.productionItems.forEach((p) => {
    batch.delete(doc(db, "productionItems", p.id));
  });
  batch.delete(doc(db, "memos", memoId));

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `memos/${memoId}`);
  }

  await deleteLocalPdfBuffer(memoId);
}

export async function deleteMultipleMemosFromFirestore(
  uid: string,
  memosToDelete: SponsorshipMemo[]
): Promise<void> {
  for (const memo of memosToDelete) {
    await deleteMemoFromFirestore(uid, memo);
  }
}
