(function () {
  window.IPCN = window.IPCN || {};

  function validateBeforeExport(state) {
    const issues = [];
    const b = state.branding || {};
    if (!b.hospitalName) issues.push({ id: "hospitalName", text: "Hospital name is required." });
    if (!b.ipcnName) issues.push({ id: "ipcnName", text: "IPCN name is required." });
    if (!b.dateFrom) issues.push({ id: "dateFrom", text: "Date range start is required." });
    if (!b.dateTo) issues.push({ id: "dateTo", text: "Date range end is required." });
    if (b.dateFrom && b.dateTo && b.dateFrom > b.dateTo) {
      issues.push({ id: "dateTo", text: "Date range end must be on or after the start date." });
    }
    return issues;
  }

  function highlightFields(issues) {
    document.querySelectorAll(".field-error").forEach(function (el) {
      el.classList.remove("field-error");
    });
    issues.forEach(function (issue) {
      const el = document.getElementById(issue.id);
      if (el) {
        el.classList.add("field-error");
        const label = el.closest("label");
        if (label) label.classList.add("field-error");
      }
    });
    if (issues.length) {
      const first = document.getElementById(issues[0].id);
      if (first && first.scrollIntoView) first.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function buildExportHost(state) {
    const host = document.createElement("div");
    // NOTE: intentionally NOT applying the .pdf-export-host class. That class
    // sets opacity:0 and z-index:-1 (used for the legacy on-screen hidden
    // approach), and html2canvas honors opacity — which produced fully
    // transparent (blank) PDF pages. Inline styles below give us a real,
    // measurable, opaque element placed off-screen so the user doesn't see it.
    host.setAttribute(
      "style",
      [
        "position:absolute",
        "left:-20000px",
        "top:0",
        "width:794px",
        "background:#ffffff",
        "color:#2b2b2b",
        "opacity:1",
        "z-index:0",
        "font-family:'Inter','Helvetica Neue',Arial,sans-serif",
        "pointer-events:none"
      ].join(";")
    );
    // Render cover and report into separate child wrappers so they can be
    // captured independently. Slicing one big combined canvas at fixed A4
    // heights caused the cover (~288mm tall) to bleed into page 2 and pulled
    // the report header up into page 1, making it look "floating".
    const coverWrap = document.createElement("div");
    coverWrap.setAttribute("data-pdf-role", "cover");
    coverWrap.innerHTML = window.IPCN.report.buildCoverHtml(state);

    const reportWrap = document.createElement("div");
    reportWrap.setAttribute("data-pdf-role", "report");
    reportWrap.innerHTML = window.IPCN.report.buildReportHtml(state);

    host.appendChild(coverWrap);
    host.appendChild(reportWrap);
    document.body.appendChild(host);
    return host;
  }

  function fileNameFor(state) {
    const safe = function (s) {
      return String(s || "Report").replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, "_").slice(0, 60);
    };
    return safe(state.branding.hospitalName) + "_" + safe(state.branding.reportTitle) + ".pdf";
  }

  function addPageNumbers(pdf, branding) {
    const total = pdf.internal.getNumberOfPages();
    const w = pdf.internal.pageSize.getWidth();
    const h = pdf.internal.pageSize.getHeight();
    const footer = (branding.footerNote || "Internal hospital use only");
    for (let i = 1; i <= total; i += 1) {
      pdf.setPage(i);
      pdf.setFontSize(8);
      pdf.setTextColor(100);
      // Skip footer on cover page (page 1) for cleaner look
      if (i === 1) continue;
      pdf.text(footer, 12, h - 6);
      pdf.text("Page " + i + " of " + total, w - 12, h - 6, { align: "right" });
    }
  }

  function exportReport() {
    const state = window.IPCN.state.getState();
    const issues = validateBeforeExport(state);
    highlightFields(issues);

    const banner = document.getElementById("exportValidation");
    if (banner) {
      window.IPCN.ui.renderMessages("exportValidation", issues.map(function (i) {
        return { type: "error", text: i.text };
      }));
    }
    if (issues.length) {
      announce("Cannot export PDF: " + issues.length + " issue" + (issues.length === 1 ? "" : "s") + " to fix.");
      return;
    }

    if (!state.events.length) {
      const ok = window.confirm("There are no events. Generate an empty report anyway?");
      if (!ok) return;
    }

    // Resolve jsPDF constructor across bundle versions:
    //   - newer html2pdf bundles expose it as window.jspdf.jsPDF
    //   - older builds expose it as window.jsPDF
    const jsPDFCtor =
      (window.jspdf && window.jspdf.jsPDF) ||
      window.jsPDF ||
      (window.html2pdf && window.html2pdf.jsPDF);
    const html2canvasFn = window.html2canvas;
    if (typeof html2canvasFn !== "function" || typeof jsPDFCtor !== "function") {
      console.error("PDF deps:", {
        html2canvas: typeof window.html2canvas,
        jspdf: typeof window.jspdf,
        jsPDF: typeof window.jsPDF,
        html2pdf: typeof window.html2pdf
      });
      window.alert("PDF libraries failed to load. Please check your internet connection and reload.");
      return;
    }

    const host = buildExportHost(state);
    // Force a synchronous layout pass so getBoundingClientRect is non-zero.
    // eslint-disable-next-line no-unused-expressions
    host.offsetHeight;

    announce("Generating PDF...");

    // Inline every <img> in the host as a data URL BEFORE html2canvas runs.
    // Evidence images use blob: URLs (URL.createObjectURL) and the hero/logo
    // may load over file:// or http(s):// — any of those will taint the
    // canvas, after which canvas.toDataURL throws SecurityError. Converting
    // sources to data: URLs keeps the canvas same-origin and untainted.

    // We bypass html2pdf entirely. html2pdf clones the source into an isolated
    // iframe to render — that pipeline has repeatedly produced 0-height captures
    // because external CSS (and even certain inline rules like position:fixed)
    // do not survive its clone step. Calling html2canvas directly on the live
    // host element captures exactly what's laid out in the real document.

    const A4_W_MM = 210;
    const A4_H_MM = 297;

    const coverEl = host.querySelector('[data-pdf-role="cover"]');
    const reportEl = host.querySelector('[data-pdf-role="report"]');

    if (!host.scrollHeight || !reportEl) {
      host.remove();
      announce("PDF generation failed: nothing to render.");
      return;
    }

    const renderOpts = {
      scale: 2,
      useCORS: true,
      // allowTaint must be FALSE: with allowTaint:true, cross-origin or
      // blob: images get drawn but taint the canvas, then toDataURL below
      // throws SecurityError. By inlining all <img> srcs to data: URLs
      // first, we never need allowTaint at all.
      allowTaint: false,
      backgroundColor: "#ffffff",
      logging: false
    };

    // IMPORTANT: do NOT pass scrollX/scrollY/width/windowWidth overrides here.
    // html2canvas would then capture a region of the document at those
    // coordinates instead of the actual element — and since our host sits at
    // left:-20000px (off-screen), that produced blank pages with correct
    // height. Letting html2canvas use the element's getBoundingClientRect()
    // is what makes it capture the real content.
    inlineHostImages(host).then(function () {
      // Collect "safe break" Y-offsets (in CSS px, relative to reportEl) at
      // the TOP of each major block. We pick page break positions from this
      // list so we never cut horizontally through a card or section title.
      const breakSelectors = [
        ".report-section",
        ".report-event-card",
        ".evidence-block",
        ".report-footer"
      ].join(",");
      const reportRect = reportEl.getBoundingClientRect();
      const breakOffsetsCss = [0];
      reportEl.querySelectorAll(breakSelectors).forEach(function (el) {
        const top = el.getBoundingClientRect().top - reportRect.top;
        if (top > 0) breakOffsetsCss.push(top);
      });
      breakOffsetsCss.sort(function (a, b) { return a - b; });

      // Render cover and report into separate canvases so the cover gets a
      // dedicated PDF page and the report header always starts cleanly at
      // the top of page 2 instead of bleeding across pages.
      return Promise.all([
        coverEl ? window.html2canvas(coverEl, renderOpts) : Promise.resolve(null),
        window.html2canvas(reportEl, renderOpts)
      ]).then(function (canvases) {
        return { canvases: canvases, breakOffsetsCss: breakOffsetsCss };
      });
    }).then(function (bundle) {
      const coverCanvas = bundle.canvases[0];
      const reportCanvas = bundle.canvases[1];
      const breakOffsetsCss = bundle.breakOffsetsCss;
      const pdf = new jsPDFCtor({ unit: "mm", format: "a4", orientation: "portrait" });

      // --- Cover: stretch to fill the full A4 page exactly ---
      if (coverCanvas) {
        const coverDataUrl = coverCanvas.toDataURL("image/jpeg", 0.95);
        pdf.addImage(coverDataUrl, "JPEG", 0, 0, A4_W_MM, A4_H_MM, undefined, "FAST");
      }

      // --- Report: slice across A4 pages, snapping each break to the
      //     nearest safe boundary (top of a section/card) ABOVE the
      //     theoretical cut line so blocks never get split. ---
      const imgWidthMm = A4_W_MM;
      const imgHeightMm = (reportCanvas.height * imgWidthMm) / reportCanvas.width;
      const pxPerMm = reportCanvas.height / imgHeightMm;
      const pageHeightPx = A4_H_MM * pxPerMm;
      // CSS-px → canvas-px scale (canvas is rendered at scale:2)
      const cssToCanvas = reportCanvas.width / reportEl.getBoundingClientRect().width;
      const safeBreaksPx = breakOffsetsCss
        .map(function (cssY) { return cssY * cssToCanvas; })
        .concat([reportCanvas.height]);

      // Build per-page slice ranges [startPx, endPx) using safe breaks.
      const slices = [];
      let cursor = 0;
      while (cursor < reportCanvas.height) {
        const idealEnd = cursor + pageHeightPx;
        if (idealEnd >= reportCanvas.height) {
          slices.push({ start: cursor, end: reportCanvas.height });
          break;
        }
        // Find the largest safe break that's > cursor and <= idealEnd.
        let chosen = -1;
        for (let i = 0; i < safeBreaksPx.length; i += 1) {
          const b = safeBreaksPx[i];
          if (b > cursor && b <= idealEnd) chosen = b;
          if (b > idealEnd) break;
        }
        // If no safe break fits (one block is taller than a page), fall
        // back to a hard cut at the page height to avoid an infinite loop.
        const end = chosen > cursor + pxPerMm * 20 ? chosen : idealEnd;
        slices.push({ start: cursor, end: end });
        cursor = end;
      }

      // Render each slice into its own off-screen canvas and add to PDF.
      const sliceCtxCanvas = document.createElement("canvas");
      sliceCtxCanvas.width = reportCanvas.width;
      const sliceCtx = sliceCtxCanvas.getContext("2d");

      slices.forEach(function (slice, idx) {
        const sliceHeightPx = slice.end - slice.start;
        sliceCtxCanvas.height = sliceHeightPx;
        sliceCtx.fillStyle = "#ffffff";
        sliceCtx.fillRect(0, 0, sliceCtxCanvas.width, sliceHeightPx);
        sliceCtx.drawImage(
          reportCanvas,
          0, slice.start, reportCanvas.width, sliceHeightPx,
          0, 0, reportCanvas.width, sliceHeightPx
        );
        const sliceDataUrl = sliceCtxCanvas.toDataURL("image/jpeg", 0.95);
        const sliceHeightMm = sliceHeightPx / pxPerMm;
        if (idx === 0 && coverCanvas) pdf.addPage();
        else if (idx > 0) pdf.addPage();
        pdf.addImage(sliceDataUrl, "JPEG", 0, 0, imgWidthMm, sliceHeightMm, undefined, "FAST");
      });

      addPageNumbers(pdf, state.branding);
      pdf.save(fileNameFor(state));
      host.remove();
      announce("PDF download started (" + pdf.internal.getNumberOfPages() + " page(s)).");
    }).catch(function (err) {
      host.remove();
      console.error(err);
      announce("PDF generation failed: " + (err && err.message ? err.message : "unknown error"));
    });
  }

  function announce(msg) {
    const el = document.getElementById("pdfStatus");
    if (el) el.textContent = msg;
  }

  // Convert every <img> in `root` whose src isn't already a data: URL into a
  // data: URL by fetching the resource and reading it as a Blob. Works for
  // blob:, http(s):, and most file: URLs (when the page is served, not opened
  // via file://). Resolves even if some images fail — they're simply skipped
  // so they don't taint the canvas.
  function inlineHostImages(root) {
    const imgs = Array.prototype.slice.call(root.querySelectorAll("img"));
    const tasks = imgs.map(function (img) {
      const src = img.getAttribute("src") || "";
      if (!src || src.indexOf("data:") === 0) {
        return Promise.resolve();
      }
      return fetch(src)
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.blob();
        })
        .then(function (blob) {
          return new Promise(function (resolve, reject) {
            const reader = new FileReader();
            reader.onload = function () { resolve(reader.result); };
            reader.onerror = function () { reject(reader.error); };
            reader.readAsDataURL(blob);
          });
        })
        .then(function (dataUrl) {
          img.setAttribute("src", dataUrl);
          // Also wait for the image to actually decode at the new src so
          // html2canvas reads its natural dimensions correctly.
          return img.decode ? img.decode().catch(function () {}) : null;
        })
        .catch(function (err) {
          console.warn("inlineHostImages: skipping", src, err);
          // Remove the broken/untrusted image so it can't taint the canvas.
          img.removeAttribute("src");
          img.style.display = "none";
        });
    });
    return Promise.all(tasks);
  }

  window.IPCN.pdf = {
    exportReport,
    validateBeforeExport
  };
})();
