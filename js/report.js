(function () {
  window.IPCN = window.IPCN || {};

  function summarizeEvents(events) {
    const summary = {
      total: events.length,
      open: 0,
      inProgress: 0,
      closed: 0,
      escalated: 0,
      unsatisfactory: 0,
      byCategory: {}
    };

    events.forEach(function (event) {
      const status = (event.status || "Open").toLowerCase();
      if (status === "open") {
        summary.open += 1;
      }
      if (status === "in-progress") {
        summary.inProgress += 1;
      }
      if (status === "closed") {
        summary.closed += 1;
      }
      if (status === "escalated") {
        summary.escalated += 1;
      }
      if (status === "unsatisfactory") {
        summary.unsatisfactory += 1;
      }

      const category = event.eventCategory || "Uncategorized";
      summary.byCategory[category] = (summary.byCategory[category] || 0) + 1;
    });

    return summary;
  }

  function formatDateTime(value) {
    return window.IPCN.util.formatDateTime(value);
  }

  function escapeHtml(value) {
    return window.IPCN.util.escapeHtml(value);
  }

  function formatDate(value) {
    return window.IPCN.util.formatDate(value);
  }

  function buildReportHtml(state) {
    const branding = state.branding;
    const summary = summarizeEvents(state.events);
    const generatedAt = formatDateTime(new Date());
    const periodLabel = formatDate(branding.dateFrom) + " to " + formatDate(branding.dateTo);
    const openAttention = summary.open + summary.inProgress + summary.unsatisfactory;
    const categoryCards = Object.keys(summary.byCategory).map(function (category) {
      return [
        '<div class="report-summary-card">',
        '<span class="report-card-label">' + escapeHtml(category) + '</span>',
        '<strong>' + summary.byCategory[category] + '</strong>',
        '</div>'
      ].join("");
    }).join("");

    const eventCards = state.events.map(function (event) {
      const statusClass = cssStatus(event.status);
      const responsiblePerson = [
        event.escalationResponsibleName,
        event.escalationResponsibleRole,
        event.escalationResponsibleContact
      ].filter(Boolean).join(" | ");

      return [
        '<article class="report-event-card">',
        '<div class="report-event-top">',
        '<div class="report-event-title">',
        '<div class="report-event-id">' + escapeHtml(event.eventId || "-") + '</div>',
        '<h5>' + escapeHtml(event.eventType || "Event") + '</h5>',
        '<div class="report-event-meta-line">' + escapeHtml(event.eventCategory || "Uncategorized") + ' | ' + escapeHtml(event.ward || "-") + '</div>',
        '</div>',
        '<div class="report-event-badges">',
        '<span class="report-badge report-badge-' + statusClass + '">' + escapeHtml(event.status || "Open") + '</span>',
        '<span class="report-badge report-badge-sev-' + cssSeverity(event.severity) + '">' + escapeHtml(event.severity || "Severity not set") + '</span>',
        '</div>',
        '</div>',
        '<div class="report-event-grid">',
        detailItem("Date", escapeHtml(formatDate(event.eventDate))),
        detailItem("Time", escapeHtml(event.eventTime || "-")),
        detailItem("Escalated", escapeHtml(event.escalated || "No")),
        detailItem("Responsible", escapeHtml(responsiblePerson || "-")),
        detailItem("Case Reference", escapeHtml(event.patientRef || "-")),
        detailItem("Reported By", escapeHtml(event.reporterName || branding.ipcnName || "-")),
        '</div>',
        '<div class="report-narrative-grid">',
        narrativeBlock("Description", escapeHtml(event.description || "No description recorded.")),
        narrativeBlock("Immediate Action", escapeHtml(event.immediateAction || "No action recorded.")),
        narrativeBlock("Escalation Reason", escapeHtml(event.escalationReason || "Not escalated.")),
        narrativeBlock("Outcome / Closure", escapeHtml(event.finalOutcome || event.closureNote || "Pending update.")),
        '</div>',
        '</article>'
      ].join("");
    }).join("");

    const evidenceBlocks = state.events.map(function (event) {
      const images = []
        .concat(event.imagesBefore || [])
        .concat(event.imagesAfter || [])
        .concat(event.imagesOther || []);

      if (!images.length) {
        return "";
      }

      return [
        '<div class="evidence-block">',
        '<div class="evidence-header">',
        '<div><strong>' + escapeHtml(event.eventId) + '</strong><div>' + escapeHtml(event.eventType) + '</div></div>',
        '<div><span class="report-badge report-badge-' + cssStatus(event.status) + '">' + escapeHtml(event.status) + '</span></div>',
        '</div>',
        '<div class="evidence-images">',
        images.map(function (image) {
          const label = image.phase.charAt(0).toUpperCase() + image.phase.slice(1);
          return [
            "<figure>",
            '<img src="' + escapeHtml(image.url) + '" alt="' + escapeHtml(image.name) + '" />',
            '<figcaption>' + escapeHtml(label) + ": " + escapeHtml(image.name) + "</figcaption>",
            "</figure>"
          ].join("");
        }).join(""),
        "</div>",
        "</div>"
      ].join("");
    }).join("");

    return [
      '<div class="report-page">',
      '<div class="report-header">',
      '<div class="report-brand-lockup">',
      '<img src="' + escapeHtml(branding.logoDataUrl) + '" alt="Hospital logo" />',
      "<div>",
      '<p class="report-overline">' + escapeHtml(branding.departmentName || "Infection Prevention and Control") + "</p>",
      '<h3 class="report-title">' + escapeHtml(branding.hospitalName || "Hospital") + "</h3>",
      '<div class="report-subtitle">' + escapeHtml(branding.reportTitle || "IPCN Event Summary Report") + "</div>",
      "</div>",
      "</div>",
      '<div class="report-header-side">',
      '<div class="report-label">Prepared by</div>',
      '<strong>' + escapeHtml(branding.ipcnName || "IPCN") + "</strong>",
      '<div class="report-header-date">' + escapeHtml(generatedAt) + "</div>",
      "</div>",
      "</div>",
      '<section class="report-banner">',
      '<div class="report-banner-main">',
      '<div class="report-label">Reporting Period</div>',
      '<div class="report-banner-value">' + escapeHtml(periodLabel) + '</div>',
      '</div>',
      '<div class="report-banner-side">',
      '<div class="report-banner-stat"><span>Total Events</span><strong>' + escapeHtml(String(summary.total)) + '</strong></div>',
      '<div class="report-banner-stat report-banner-stat-alert"><span>Needs Attention</span><strong>' + escapeHtml(String(openAttention)) + '</strong></div>',
      '</div>',
      '</section>',
      '<div class="report-meta">',
      metaCard("Date range", periodLabel),
      metaCard("Total events", String(summary.total)),
      metaCard("Escalations", String(summary.escalated)),
      metaCard("Prepared by", branding.ipcnName || "IPCN"),
      "</div>",
      '<section class="report-section">',
      '<div class="report-section-title-wrap"><h4>Executive Summary</h4><span class="report-section-rule"></span></div>',
      '<p class="report-lead">' + escapeHtml(branding.headerNote || "This report summarizes infection prevention and control events recorded during the selected reporting period.") + "</p>",
      '<div class="report-grid">',
      reportCard("Total events", summary.total),
      reportCard("Closed", summary.closed),
      reportCard("Open", summary.open),
      reportCard("In-Progress", summary.inProgress),
      reportCard("Escalated", summary.escalated),
      reportCard("Unsatisfactory", summary.unsatisfactory),
      "</div>",
      "</section>",
      '<section class="report-section">',
      '<div class="report-section-title-wrap"><h4>Category Breakdown</h4><span class="report-section-rule"></span></div>',
      '<div class="report-grid">' + (categoryCards || reportCard("No categories", 0)) + "</div>",
      "</section>",
      '<section class="report-section">',
      '<div class="report-section-title-wrap"><h4>Event Details</h4><span class="report-section-rule"></span></div>',
      '<div class="report-event-list">' + (eventCards || '<div class="report-empty">No events loaded.</div>') + "</div>",
      "</section>",
      '<section class="report-section">',
      '<div class="report-section-title-wrap"><h4>Evidence Images</h4><span class="report-section-rule"></span></div>',
      (evidenceBlocks || "<p>No evidence images attached.</p>"),
      "</section>",
      '<div class="report-footer">',
      '<div>' + escapeHtml(branding.footerNote || "Internal hospital use only") + "</div>",
      '<div>Prepared by ' + escapeHtml(branding.ipcnName || "IPCN") + "</div>",
      "</div>",
      "</div>"
    ].join("");
  }

  function metaCard(label, value) {
    return [
      '<div class="report-meta-card">',
      '<span>' + escapeHtml(label) + '</span>',
      '<strong style="display:block;margin-top:6px;">' + escapeHtml(value) + "</strong>",
      "</div>"
    ].join("");
  }

  function reportCard(label, value) {
    return [
      '<div class="report-summary-card">',
      '<span class="report-card-label">' + escapeHtml(label) + '</span>',
      '<strong>' + escapeHtml(String(value)) + "</strong>",
      "</div>"
    ].join("");
  }

  function detailItem(label, value) {
    return [
      '<div class="report-detail-item">',
      '<span class="report-detail-label">' + escapeHtml(label) + '</span>',
      '<strong>' + value + '</strong>',
      '</div>'
    ].join("");
  }

  function narrativeBlock(label, value) {
    return [
      '<div class="report-narrative-block">',
      '<span class="report-detail-label">' + escapeHtml(label) + '</span>',
      '<p>' + value + '</p>',
      '</div>'
    ].join("");
  }

  function cssStatus(status) {
    return String(status || "open").toLowerCase().replace(/[^a-z]+/g, "-");
  }

  function cssSeverity(sev) {
    return String(sev || "neutral").toLowerCase().replace(/[^a-z]+/g, "-");
  }

  function buildCoverHtml(state) {
    const branding = state.branding;
    const summary = summarizeEvents(state.events);
    const periodLabel = formatDate(branding.dateFrom) + " to " + formatDate(branding.dateTo);
    const generatedAt = formatDateTime(new Date());

    // Inline styles intentionally — html2canvas captures the live element and
    // these styles must not depend on external CSS that could be missing.
    // Avoid CSS flexbox here: html2canvas 1.x has known issues rendering
    // flex children (text gets clipped / wraps oddly), which produced the
    // "scattered text" look. Use absolute positioning + inline-block + a
    // simple <table> for the stat strip so the geometry is fully
    // deterministic and survives canvas rasterization.
    const coverStyle = [
      "box-sizing:border-box",
      "width:794px",
      // Match A4 portrait at 96dpi exactly so the cover capture fills one
      // full PDF page with no leftover space.
      "height:1123px",
      "background:linear-gradient(155deg,#0a8a96 0%,#006d77 45%,#013b46 100%)",
      "color:#fffdf8",
      "font-family:'Inter','Helvetica Neue',Arial,sans-serif",
      "position:relative",
      "overflow:hidden",
      "page-break-after:always",
      "break-after:page"
    ].join(";");

    // Decorative accent rings (pure CSS, no images) for visual polish.
    const decoTopRight =
      '<div style="position:absolute;top:-160px;right:-160px;width:520px;height:520px;border-radius:50%;background:radial-gradient(circle at 30% 30%,rgba(255,255,255,0.16),rgba(255,255,255,0) 70%);pointer-events:none;"></div>';
    const decoBottomLeft =
      '<div style="position:absolute;bottom:-220px;left:-180px;width:560px;height:560px;border-radius:50%;background:radial-gradient(circle at 60% 40%,rgba(255,255,255,0.10),rgba(255,255,255,0) 70%);pointer-events:none;"></div>';
    const accentBar =
      '<div style="position:absolute;left:70px;top:230px;width:64px;height:4px;background:#ffd166;border-radius:4px;"></div>';

    const logoHtml = branding.logoDataUrl
      ? '<img src="' + escapeHtml(branding.logoDataUrl) + '" alt="" style="width:96px;height:96px;border-radius:22px;object-fit:cover;background:rgba(255,255,255,0.18);padding:8px;display:block;box-shadow:0 8px 24px rgba(0,0,0,0.18);" />'
      : '<div style="width:96px;height:96px;border-radius:22px;background:rgba(255,255,255,0.18);display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:700;font-family:\'Playfair Display\',Georgia,serif;">' + escapeHtml((branding.hospitalName || "H").charAt(0).toUpperCase()) + '</div>';

    // --- HEADER block (top, fixed position) ---
    const headerBlock = [
      '<div style="position:absolute;top:70px;left:70px;right:70px;">',
        logoHtml,
      '</div>'
    ].join("");

    // --- TITLE block (vertically centered-ish) ---
    const titleBlock = [
      '<div style="position:absolute;top:260px;left:70px;right:70px;">',
        '<p style="margin:0 0 18px;letter-spacing:0.22em;text-transform:uppercase;font-size:11px;opacity:0.85;font-weight:600;">',
          escapeHtml(branding.departmentName || "Infection Prevention and Control"),
        '</p>',
        '<h1 style="margin:0 0 16px;font-family:\'Playfair Display\',Georgia,serif;font-size:52px;line-height:1.05;font-weight:700;letter-spacing:-0.5px;">',
          escapeHtml(branding.hospitalName || "Hospital"),
        '</h1>',
        '<h2 style="margin:0 0 26px;font-family:\'Playfair Display\',Georgia,serif;font-weight:400;font-style:italic;font-size:24px;line-height:1.25;opacity:0.95;">',
          escapeHtml(branding.reportTitle || "IPCN Event Summary Report"),
        '</h2>',
        '<div style="display:inline-block;padding:10px 22px;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.30);border-radius:999px;font-weight:600;font-size:13px;letter-spacing:0.04em;">',
          escapeHtml(periodLabel),
        '</div>',
      '</div>'
    ].join("");

    // --- STAT STRIP (table-based for reliable html2canvas rendering) ---
    const statStrip = [
      '<table style="position:absolute;left:70px;right:70px;top:640px;width:654px;border-collapse:separate;border-spacing:14px 0;table-layout:fixed;">',
        '<tr>',
          coverStat("Total Events", summary.total),
          coverStat("Escalated", summary.escalated),
          coverStat("Closed", summary.closed),
        '</tr>',
      '</table>'
    ].join("");

    // --- FOOTER block (pinned to bottom) ---
    const footerBlock = [
      '<div style="position:absolute;left:70px;right:70px;bottom:70px;">',
        '<div style="height:1px;background:rgba(255,255,255,0.25);margin-bottom:22px;"></div>',
        '<table style="width:100%;border-collapse:collapse;">',
          '<tr>',
            '<td style="vertical-align:top;">',
              '<div style="text-transform:uppercase;letter-spacing:0.18em;font-size:10px;opacity:0.75;margin-bottom:6px;">Prepared by</div>',
              '<div style="font-family:\'Playfair Display\',Georgia,serif;font-size:20px;font-weight:600;">' + escapeHtml(branding.ipcnName || "IPCN") + '</div>',
            '</td>',
            '<td style="vertical-align:top;text-align:right;">',
              '<div style="text-transform:uppercase;letter-spacing:0.18em;font-size:10px;opacity:0.75;margin-bottom:6px;">Generated</div>',
              '<div style="font-size:14px;opacity:0.92;">' + escapeHtml(generatedAt) + '</div>',
            '</td>',
          '</tr>',
        '</table>',
      '</div>'
    ].join("");

    return [
      '<div class="report-cover" style="' + coverStyle + '">',
        decoTopRight,
        decoBottomLeft,
        accentBar,
        headerBlock,
        titleBlock,
        statStrip,
        footerBlock,
      '</div>'
    ].join("");
  }

  function coverStat(label, value) {
    return [
      '<td style="background:rgba(255,255,255,0.10);border:1px solid rgba(255,255,255,0.20);border-radius:16px;padding:18px 20px;vertical-align:top;width:33%;">',
        '<div style="text-transform:uppercase;letter-spacing:0.14em;font-size:10px;opacity:0.78;font-weight:600;">' + escapeHtml(label) + '</div>',
        '<div style="margin-top:8px;font-family:\'Playfair Display\',Georgia,serif;font-size:34px;font-weight:700;line-height:1;">' + escapeHtml(String(value)) + '</div>',
      '</td>'
    ].join("");
  }

  window.IPCN.report = {
    summarizeEvents,
    buildReportHtml,
    buildCoverHtml,
    cssStatus,
    cssSeverity,
    formatDateTime,
    formatDate
  };
})();