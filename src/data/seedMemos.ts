import type { SponsorshipMemo } from "../types/memo";

const LEGACY_SAMPLE_BASE_IDS = new Set([
  "memo-tng-2026",
  "memo-nestle-2026",
  "memo-celcomdigi-2026",
  "memo-tng-2025",
  "memo-tng-2024",
  "memo-tng-2022",
  "memo-nestle-2025",
  "memo-nestle-2024",
  "memo-nestle-2023",
  "memo-nestle-2021",
  "memo-celcomdigi-2025",
  "memo-celcomdigi-2023",
  "memo-celcomdigi-2021",
]);

const LEGACY_SAMPLE_KOD_MEMOS = new Set([
  "OMNIA/TNC0003/2026/05/05/14049",
  "OMNIA/TNC0004/2026/05/12/14082",
  "OMNIA/TNC0001/2026/04/18/13990",
  "OMNIA/TNC0011/2025/08/14/12910",
  "OMNIA/TNC0007/2024/03/20/11402",
  "OMNIA/TNC0002/2022/09/10/08921",
  "OMNIA/TNC0009/2025/04/02/12550",
  "OMNIA/TNC0005/2024/06/18/11610",
  "OMNIA/TNC0003/2023/05/11/10214",
  "OMNIA/TNC0001/2021/07/05/07410",
  "OMNIA/TNC0006/2025/02/10/12188",
  "OMNIA/TNC0008/2023/10/01/10805",
  "OMNIA/TNC0004/2021/11/12/07890",
]);

export function isLegacySampleMemo(memo: SponsorshipMemo): boolean {
  if (LEGACY_SAMPLE_KOD_MEMOS.has(memo.kodMemo.trim())) {
    return true;
  }
  for (const baseId of LEGACY_SAMPLE_BASE_IDS) {
    if (memo.id === baseId || memo.id.endsWith(`-${baseId}`)) {
      return true;
    }
  }
  return false;
}
