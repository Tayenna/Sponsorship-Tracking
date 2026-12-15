import type { ExtractedMemoDraft, SponsorshipMemo } from "../types/memo";

export const SEED_MEMOS: SponsorshipMemo[] = [
  {
    id: "memo-tng-2026",
    kodMemo: "OMNIA/TNC0003/2026/05/05/14049",
    klien: "TNG Digital Sdn Bhd",
    salesPerson: "NAUFAL ILHAM BIN MOHD FAHMMI",
    tempohKempen: "07 May 2026 – 31 Jul 2026",
    displayTempohSiaran: "01 Jun 2026 – 30 Jun 2026",
    filename: "SM_TNG_Digital_2026.pdf",
    createdAt: "2026-06-02T09:30:00.000Z",
    tvBenefits: [
      {
        id: "tng-tv-1",
        programme: "Buletin Utama (TV3)",
        deliverable: "1 min Branded Capsule in Buletin Utama",
        period: "01/06/2026 - 30/06/2026",
        mediaValue: 72000,
        tvInvestment: 35000,
        status: "Sedang Berjalan",
        actualAirDate: "15/06/2026",
        unitsCompleted: 0,
        unitsTotal: 1,
        unitLabel: "Kapsul Disiarkan",
        notes:
          "Skrip & visual kapsul diluluskan penerbit; dijadualkan siar segmen 2 Buletin Utama.",
      },
      {
        id: "tng-tv-2",
        programme: "Malaysia Hari Ini - MHI (TV3)",
        deliverable: "Live Interview Segment (3 mins)",
        period: "01/06/2026 - 30/06/2026",
        mediaValue: 40000,
        tvInvestment: 20000,
        status: "Belum Siar",
        actualAirDate: "-",
        unitsCompleted: 0,
        unitsTotal: 1,
        unitLabel: "Segmen Disiarkan",
        notes: "Menunggu pengesahan tarikh tetamu jemputan daripada klien.",
      },
    ],
    productionItems: [
      {
        id: "tng-prod-1",
        property: "Property: TV",
        productionType: "Talent Fees",
        period: "01/06/2026 - 30/06/2026",
        actualCost: 5000,
        status: "Selesai",
        completedDate: "10/06/2026",
        notes: "Penggambaran bersama penyampai berita selesai di Studio C.",
      },
    ],
    activityLogs: [
      {
        id: "log-tng-3",
        subject: "Buletin Utama (TV3)",
        message:
          "Skrip & visual kapsul diluluskan penerbit; status ditukar kepada Sedang Berjalan.",
        highlightStatus: "Sedang Berjalan",
        timestamp: "12/06/2026, 14:20",
      },
      {
        id: "log-tng-2",
        subject: "Produksi TV (Talent Fees)",
        message:
          "Penggambaran di Studio C selesai; status ditukar kepada Selesai.",
        highlightStatus: "Selesai",
        timestamp: "10/06/2026, 17:45",
      },
      {
        id: "log-tng-1",
        subject: "Malaysia Hari Ini - MHI (TV3)",
        message:
          "Memo didaftarkan; menunggu pengesahan tarikh tetamu jemputan.",
        timestamp: "02/06/2026, 09:30",
      },
    ],
  },
  {
    id: "memo-nestle-2026",
    kodMemo: "OMNIA/TNC0004/2026/05/12/14082",
    klien: "Nestlé Malaysia Berhad",
    salesPerson: "SITI NURHALIZA ZAINAL",
    tempohKempen: "15 Jun 2026 – 15 Jul 2026",
    displayTempohSiaran: "15 Jun 2026 – 15 Jul 2026",
    filename: "SM_Nestle_Malaysia_2026.pdf",
    createdAt: "2026-05-12T11:00:00.000Z",
    tvBenefits: [
      {
        id: "nestle-tv-1",
        programme: "Buletin Utama (TV3)",
        deliverable: "Opening & Closing Billboard + 30s Commercial Spot (x10)",
        period: "15/06/2026 - 15/07/2026",
        mediaValue: 168000,
        tvInvestment: 80000,
        status: "Belum Siar",
        actualAirDate: "-",
        unitsCompleted: 0,
        unitsTotal: 10,
        unitLabel: "Slot Disiarkan",
        notes: "Bahan iklan (L-Shape & TVC) sedang dalam semakan LPF.",
      },
    ],
    productionItems: [
      {
        id: "nestle-prod-1",
        property: "Property: TV",
        productionType: "Motion Graphic & Billboard Package",
        period: "15/06/2026 - 15/07/2026",
        actualCost: 10000,
        status: "Belum Siar",
        completedDate: "-",
        notes: "Pakej grafik pembukaan & penutup menunggu kelulusan akhir jenama.",
      },
    ],
    activityLogs: [
      {
        id: "log-nestle-1",
        subject: "Buletin Utama (TV3)",
        message: "Memo disahkan dan didaftarkan ke dalam jadual siaran Jun–Julai.",
        timestamp: "12/05/2026, 11:15",
      },
    ],
  },
  {
    id: "memo-celcomdigi-2026",
    kodMemo: "OMNIA/TNC0001/2026/04/18/13990",
    klien: "CelcomDigi Berhad",
    salesPerson: "MUHAMMAD FARIS HAKIM",
    tempohKempen: "01 Mei 2026 – 31 Mei 2026",
    displayTempohSiaran: "01 Mei 2026 – 31 Mei 2026",
    filename: "SM_CelcomDigi_2026.pdf",
    createdAt: "2026-04-18T10:15:00.000Z",
    tvBenefits: [
      {
        id: "celcom-tv-1",
        programme: "Buletin Utama (TV3)",
        deliverable: "In-Show Sponsorship Tag & 15s Bumpers (x12)",
        period: "01/05/2026 - 31/05/2026",
        mediaValue: 100000,
        tvInvestment: 50000,
        status: "Selesai",
        actualAirDate: "31/05/2026",
        unitsCompleted: 12,
        unitsTotal: 12,
        unitLabel: "Slot Disiarkan",
        notes: "Semua 12 slot siaran telah lengkap disiarkan mengikut jadual.",
      },
      {
        id: "celcom-tv-2",
        programme: "Majalah 3 (TV3)",
        deliverable: "3 mins Branded Featurette Segment",
        period: "01/05/2026 - 31/05/2026",
        mediaValue: 56000,
        tvInvestment: 28000,
        status: "Selesai",
        actualAirDate: "24/05/2026",
        unitsCompleted: 1,
        unitsTotal: 1,
        unitLabel: "Segmen Disiarkan",
        notes: "Laporan pasca-siaran telah diserahkan kepada pasukan jualan.",
      },
    ],
    productionItems: [],
    activityLogs: [
      {
        id: "log-celcom-2",
        subject: "Buletin Utama (TV3)",
        message:
          "Kesemua 12 slot bumper & tag tajaan selesai disiarkan; status ditukar kepada Selesai.",
        highlightStatus: "Selesai",
        timestamp: "31/05/2026, 21:10",
      },
      {
        id: "log-celcom-1",
        subject: "Majalah 3 (TV3)",
        message: "Segmen khas 3 minit disiarkan dan disahkan oleh custodian.",
        highlightStatus: "Selesai",
        timestamp: "24/05/2026, 22:00",
      },
    ],
  },
];

export const SAMPLE_MEMO_DOCUMENT_TEXT = `SPONSORSHIP MEMO — MEDIA PRIMA OMNIA
Memo Code: OMNIA/TNC0003/2026/05/05/14049
Client: TNG Digital Sdn Bhd
Sales Person: NAUFAL ILHAM BIN MOHD FAHMMI
Campaign Period: 07 May 2026 – 31 Jul 2026

4.0 TV BENEFIT & AIRTIME ENTITLEMENT (PAGE 4 OF 7)
1. Programme: Buletin Utama (TV3)
   Deliverable: 1 min Branded Capsule (01/06/2026 - 30/06/2026)
   Period: 01/06/2026 - 30/06/2026
   Units: 1 Kapsul Disiarkan
   Media Value: RM 72,000.00
   TV Investment: RM 35,000.00

2. Programme: Malaysia Hari Ini - MHI (TV3)
   Deliverable: Live Interview Segment 3 mins (01/06/2026 - 30/06/2026)
   Period: 01/06/2026 - 30/06/2026
   Units: 1 Segmen Disiarkan
   Media Value: RM 40,000.00
   TV Investment: RM 20,000.00

5.0 DIGITAL & OOH BENEFIT (IGNORED)
- Instagram Reels Boost: RM 12,000.00
- Highway LED Billboard: RM 25,000.00

6.0 PRODUCTION MEMO (PAGE 6 OF 7)
- Property: TV
  Production Type: Talent Fees
  Period: 01/06/2026 - 30/06/2026
  Actual Cost: RM 5,000.00
- Property: Digital
  Production Type: Social Cutdowns
  Actual Cost: RM 4,000.00`;

export const SAMPLE_ATTACHED_DRAFT: ExtractedMemoDraft = {
  kodMemo: "OMNIA/TNC0003/2026/05/05/14049",
  klien: "TNG Digital Sdn Bhd",
  salesPerson: "NAUFAL ILHAM BIN MOHD FAHMMI",
  tempohKempen: "07 May 2026 – 31 Jul 2026",
  filename: "SM_TNG_Digital_2026.pdf",
  fileSizeLabel: "2.4 MB",
  totalPages: 7,
  tvBenefitPageLabel: "Halaman 4",
  productionPageLabel: "Halaman 6",
  tvBenefits: [
    {
      id: "draft-tv-1",
      programme: "Buletin Utama (TV3)",
      deliverable: "1 min Branded Capsule (01/06/2026 - 30/06/2026)",
      period: "01/06/2026 - 30/06/2026",
      mediaValue: 72000,
      tvInvestment: 35000,
      unitTotal: 1,
      unitLabel: "Kapsul Disiarkan",
    },
    {
      id: "draft-tv-2",
      programme: "Malaysia Hari Ini - MHI (TV3)",
      deliverable: "Live Interview Segment 3 mins (01/06/2026 - 30/06/2026)",
      period: "01/06/2026 - 30/06/2026",
      mediaValue: 40000,
      tvInvestment: 20000,
      unitTotal: 1,
      unitLabel: "Segmen Disiarkan",
    },
  ],
  productionItems: [
    {
      id: "draft-prod-1",
      property: "Property: TV",
      productionType: "Talent Fees",
      period: "01/06/2026 - 30/06/2026",
      actualCost: 5000,
    },
  ],
};
