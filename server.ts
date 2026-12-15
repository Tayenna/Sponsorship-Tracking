import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "35mb" }));

const SYSTEM_INSTRUCTION = `Anda adalah pakar pengekstrakan data Sponsorship Memo TV untuk stesen penyiaran TV3 (Media Prima Omnia).
Tugas anda ialah membaca dokumen Sponsorship Memo dan mengekstrak maklumat berikut dalam format JSON yang tepat:
1. Maklumat Am Memo:
   - kodMemo: Kod rujukan memo (cth: OMNIA/TNC0003/2026/05/05/14049)
   - klien: Nama syarikat pengiklan / klien
   - salesPerson: Nama pegawai jualan (Sales Person)
   - tempohKempen: Tempoh keseluruhan kempen (cth: 07 May 2026 – 31 Jul 2026)
   - totalPages: Anggaran atau jumlah muka surat dokumen
   - tvBenefitPageLabel: Label halaman tempat jadual TV Benefit ditemui (cth: Halaman 4)
   - productionPageLabel: Label halaman tempat jadual Production Memo ditemui (cth: Halaman 6)
2. tvBenefits (Senarai Program TV dalam bahagian TV Benefit / Airtime Entitlement):
   - Ekstrak SEMUA item program TV sahaja. Abaikan bahagian Digital, Social Media, Radio, Print, dan OOH.
   - Setiap item perlu ada:
     - programme: Nama program TV (cth: "Buletin Utama (TV3)", "Malaysia Hari Ini - MHI (TV3)", "Majalah 3 (TV3)")
     - deliverable: Butiran komitmen / deliverable (cth: "1 min Branded Capsule (01/06/2026 - 30/06/2026)")
     - period: Tempoh siaran program (cth: "01/06/2026 - 30/06/2026")
     - mediaValue: Nilai media dalam RM (nombor sahaja, cth: 72000)
     - tvInvestment: Nilai pelaburan TV dalam RM (nombor sahaja, cth: 35000)
     - unitTotal: Bilangan unit siaran/kapsul/segmen (integer >= 1, cth: 1)
     - unitLabel: Unit label dalam Bahasa Melayu (cth: "Kapsul Disiarkan" atau "Segmen Disiarkan")
3. productionItems (Kos Produksi TV):
   - Ekstrak item Production Memo yang bertanda 'Property: TV' SAHAJA. Abaikan kos produksi Digital, Print, atau OOH.
   - Setiap item perlu ada:
     - property: "Property: TV"
     - productionType: Jenis produksi (cth: "Talent Fees", "Studio & Crew Production")
     - period: Tempoh produksi (cth: "01/06/2026 - 30/06/2026")
     - actualCost: Kos sebenar dalam RM (nombor sahaja, cth: 5000)`;

app.post("/api/extract-memo", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error:
          "GEMINI_API_KEY tidak ditemui pada pelayan. Sila tetapkan kunci API dalam Settings > Secrets.",
      });
      return;
    }

    const { filename, mimeType, base64Data, sampleMemoText } = req.body ?? {};
    if (!base64Data && !sampleMemoText) {
      res.status(400).json({
        error: "Fail PDF atau kandungan memo diperlukan untuk pengekstrakan.",
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const promptText = sampleMemoText
      ? `Ekstrak data Sponsorship Memo TV daripada dokumen berikut (${filename || "memo.pdf"}):\n\n${sampleMemoText}`
      : `Ekstrak semua maklumat am memo, senarai program bahagian TV Benefit, dan item Production bertanda 'Property: TV' daripada fail PDF Sponsorship Memo (${filename || "memo.pdf"}). Abaikan bahagian Digital, Print, Radio & OOH.`;

    const contents = base64Data
      ? {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || "application/pdf",
                data: base64Data,
              },
            },
            { text: promptText },
          ],
        }
      : promptText;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            kodMemo: { type: Type.STRING },
            klien: { type: Type.STRING },
            salesPerson: { type: Type.STRING },
            tempohKempen: { type: Type.STRING },
            totalPages: { type: Type.INTEGER },
            tvBenefitPageLabel: { type: Type.STRING },
            productionPageLabel: { type: Type.STRING },
            tvBenefits: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  programme: { type: Type.STRING },
                  deliverable: { type: Type.STRING },
                  period: { type: Type.STRING },
                  mediaValue: { type: Type.NUMBER },
                  tvInvestment: { type: Type.NUMBER },
                  unitTotal: { type: Type.INTEGER },
                  unitLabel: { type: Type.STRING },
                },
                required: [
                  "programme",
                  "deliverable",
                  "period",
                  "mediaValue",
                  "tvInvestment",
                  "unitTotal",
                  "unitLabel",
                ],
              },
            },
            productionItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  property: { type: Type.STRING },
                  productionType: { type: Type.STRING },
                  period: { type: Type.STRING },
                  actualCost: { type: Type.NUMBER },
                },
                required: ["property", "productionType", "period", "actualCost"],
              },
            },
          },
          required: [
            "kodMemo",
            "klien",
            "salesPerson",
            "tempohKempen",
            "tvBenefits",
            "productionItems",
          ],
        },
      },
    });

    const rawText = (response.text ?? "").trim();
    if (!rawText) {
      res.status(502).json({
        error: "Tiada respons berstruktur diterima daripada model pengekstrakan.",
      });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({ extracted: parsed });
  } catch (err: unknown) {
    console.error("Extract memo error:", err);
    const message =
      err instanceof Error
        ? err.message
        : "Ralat berlaku semasa memproses dokumen PDF.";
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
