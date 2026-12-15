import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { parseMemoFromBufferOrText } from "./src/server/pdfMemoParser.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "35mb" }));

app.post("/api/extract-memo", async (req, res) => {
  try {
    const { filename, base64Data, sampleMemoText } = req.body ?? {};
    if (!base64Data && !sampleMemoText) {
      res.status(400).json({
        error: "A PDF file or memo content is required for extraction.",
      });
      return;
    }

    const extracted = await parseMemoFromBufferOrText({
      filename: typeof filename === "string" ? filename : "memo.pdf",
      base64Data: typeof base64Data === "string" ? base64Data : undefined,
      sampleMemoText:
        typeof sampleMemoText === "string" ? sampleMemoText : undefined,
    });

    res.json({ extracted });
  } catch (err: unknown) {
    console.error("Extract memo error:", err);
    const message =
      err instanceof Error
        ? err.message
        : "An error occurred while parsing the PDF document.";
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
