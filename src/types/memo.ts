export type CommitmentStatus = "Not Aired" | "In Progress" | "Completed";

export type AppView =
  | "dashboard"
  | "memos"
  | "upload"
  | "verify"
  | "tracking";

export interface TvBenefitItem {
  id: string;
  programme: string;
  deliverable: string;
  period: string;
  mediaValue: number;
  tvInvestment: number;
  status: CommitmentStatus;
  actualAirDate: string;
  unitsCompleted: number;
  unitsTotal: number;
  unitLabel: string;
  notes: string;
}

export interface ProductionItem {
  id: string;
  property: string;
  productionType: string;
  period: string;
  actualCost: number;
  status: CommitmentStatus;
  completedDate: string;
  notes: string;
}

export interface ActivityLogEntry {
  id: string;
  subject: string;
  message: string;
  highlightStatus?: CommitmentStatus;
  timestamp: string;
}

export interface SponsorshipMemo {
  id: string;
  kodMemo: string;
  klien: string;
  salesPerson: string;
  tempohKempen: string;
  displayTempohSiaran: string;
  filename: string;
  tvBenefits: TvBenefitItem[];
  productionItems: ProductionItem[];
  activityLogs: ActivityLogEntry[];
  createdAt: string;
}

export interface ExtractedMemoDraft {
  kodMemo: string;
  klien: string;
  salesPerson: string;
  tempohKempen: string;
  filename: string;
  fileSizeLabel: string;
  totalPages: number;
  tvBenefitPageLabel: string;
  productionPageLabel: string;
  pdfBlobUrl?: string;
  pdfArrayBuffer?: ArrayBuffer;
  extractedText?: string;
  tvBenefits: Array<{
    id: string;
    programme: string;
    deliverable: string;
    period: string;
    mediaValue: number;
    tvInvestment: number;
    unitTotal: number;
    unitLabel: string;
  }>;
  productionItems: Array<{
    id: string;
    property: string;
    productionType: string;
    period: string;
    actualCost: number;
  }>;
}
