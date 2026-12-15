const DB_NAME = "tv3_pdf_archive_db";
const DB_VERSION = 1;
const STORE_NAME = "pdfs";

export const MAX_CLOUD_PDF_BASE64_CHARS = 600000;
export const MAX_CLOUD_TEXT_CHARS = 115000;

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function supportsGzipStreams(): boolean {
  return (
    typeof CompressionStream !== "undefined" &&
    typeof DecompressionStream !== "undefined"
  );
}

async function runGzipTransform(
  input: Uint8Array,
  mode: "compress" | "decompress"
): Promise<Uint8Array> {
  const stream =
    mode === "compress"
      ? new CompressionStream("gzip")
      : new DecompressionStream("gzip");
  const writer = stream.writable.getWriter();
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  await writer.write(copy);
  await writer.close();
  const buffer = await new Response(stream.readable).arrayBuffer();
  return new Uint8Array(buffer);
}

export async function compressBytesGzipBase64(
  bytes: Uint8Array
): Promise<{ encoding: "gzip-base64" | "plain"; base64: string }> {
  if (!supportsGzipStreams()) {
    return { encoding: "plain", base64: "" };
  }
  const compressed = await runGzipTransform(bytes, "compress");
  return {
    encoding: "gzip-base64",
    base64: uint8ArrayToBase64(compressed),
  };
}

export async function decompressBytesGzipBase64(
  base64: string
): Promise<Uint8Array> {
  const compressed = base64ToUint8Array(base64);
  return runGzipTransform(compressed, "decompress");
}

export async function compressTextForArchive(
  text: string
): Promise<{ encoding: "gzip-base64" | "plain"; data: string }> {
  const trimmed = text.trim();
  if (!trimmed) {
    return { encoding: "plain", data: "" };
  }

  if (supportsGzipStreams()) {
    try {
      const encoded = new TextEncoder().encode(trimmed);
      const compressed = await runGzipTransform(encoded, "compress");
      const base64 = uint8ArrayToBase64(compressed);
      if (base64.length <= MAX_CLOUD_TEXT_CHARS) {
        return { encoding: "gzip-base64", data: base64 };
      }
    } catch {
      // Fallback to plain clamped text below
    }
  }

  return {
    encoding: "plain",
    data: trimmed.slice(0, MAX_CLOUD_TEXT_CHARS),
  };
}

export async function decompressTextFromArchive(
  data: string,
  encoding: "gzip-base64" | "plain"
): Promise<string> {
  if (!data) return "";
  if (encoding === "plain") return data;
  if (!supportsGzipStreams()) return "";
  try {
    const compressed = base64ToUint8Array(data);
    const decompressed = await runGzipTransform(compressed, "decompress");
    return new TextDecoder().decode(decompressed);
  } catch {
    return "";
  }
}

function openArchiveDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB."));
  });
}

export async function saveLocalPdfBuffer(
  memoId: string,
  buffer: ArrayBuffer
): Promise<boolean> {
  try {
    const db = await openArchiveDb();
    const copy = buffer.slice(0);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(copy, memoId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function getLocalPdfBuffer(
  memoId: string
): Promise<ArrayBuffer | null> {
  try {
    const db = await openArchiveDb();
    const result = await new Promise<ArrayBuffer | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(memoId);
      req.onsuccess = () => {
        const val = req.result;
        if (val instanceof ArrayBuffer) {
          resolve(val);
        } else if (ArrayBuffer.isView(val)) {
          const out = new ArrayBuffer(val.byteLength);
          new Uint8Array(out).set(
            new Uint8Array(val.buffer, val.byteOffset, val.byteLength)
          );
          resolve(out);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function deleteLocalPdfBuffer(memoId: string): Promise<void> {
  try {
    const db = await openArchiveDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(memoId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage errors on delete
  }
}

export function formatArchiveBytes(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
