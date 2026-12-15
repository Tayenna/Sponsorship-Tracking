import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCanvasViewerProps {
  arrayBuffer: ArrayBuffer;
  zoom: number;
}

export function PdfCanvasViewer({ arrayBuffer, zoom }: PdfCanvasViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    async function renderPdf() {
      setLoading(true);
      setRenderError(null);
      const container = containerRef.current;
      if (!container) return;
      container.innerHTML = "";

      try {
        // Clone buffer so pdfjs worker transfer does not detach caller's copy
        const copy = arrayBuffer.slice(0);
        loadingTask = pdfjsLib.getDocument({ data: copy, verbosity: 0 });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        setPageCount(pdfDoc.numPages);
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        const baseScale = 1.15 * zoom;

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
          if (cancelled) break;
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) break;

          const viewport = page.getViewport({ scale: baseScale });
          const wrapper = document.createElement("div");
          wrapper.className =
            "bg-surface-container-lowest border border-outline-variant rounded-lg p-2 shadow-xs flex flex-col gap-1.5";

          const badge = document.createElement("div");
          badge.className =
            "text-[11px] font-semibold text-on-surface-variant px-1 flex items-center justify-between";
          badge.textContent = `Page ${pageNum} of ${pdfDoc.numPages}`;

          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width * pixelRatio);
          canvas.height = Math.floor(viewport.height * pixelRatio);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.className = "max-w-full h-auto rounded border border-outline-variant/40 mx-auto";

          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
            await page.render({
              canvas,
              canvasContext: ctx,
              viewport,
            }).promise;
          }

          if (cancelled) break;
          wrapper.appendChild(badge);
          wrapper.appendChild(canvas);
          container.appendChild(wrapper);
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(
            err instanceof Error
              ? err.message
              : "Unable to render PDF preview."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void renderPdf();

    return () => {
      cancelled = true;
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [arrayBuffer, zoom]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-surface-container-low/60">
      {loading && (
        <div className="flex items-center justify-center gap-2 py-6 text-[13px] text-on-surface-variant">
          <span className="material-symbols-outlined text-[18px] text-primary animate-spin">
            progress_activity
          </span>
          <span>
            Rendering PDF pages{pageCount ? ` (${pageCount} pages)` : ""}...
          </span>
        </div>
      )}

      {renderError && (
        <div className="bg-error-container/60 border border-error/30 rounded-lg p-3 text-[12px] text-on-error-container">
          {renderError}
        </div>
      )}

      <div ref={containerRef} className="space-y-4 flex flex-col items-center" />
    </div>
  );
}
