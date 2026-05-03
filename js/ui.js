(function () {
  window.IPCN = window.IPCN || {};
  const escapeHtml = function (v) { return window.IPCN.util.escapeHtml(v); };
  const formatDate = function (v) { return window.IPCN.util.formatDate(v); };

  function populateSelectOptions() {
    const categorySelect = document.getElementById("manualCategory");
    const statusSelect = document.getElementById("manualStatus");

    categorySelect.innerHTML = window.IPCN.config.eventCategories.map(function (category) {
      return '<option value="' + escapeHtml(category) + '">' + escapeHtml(category) + "</option>";
    }).join("");

    statusSelect.innerHTML = window.IPCN.config.statuses.map(function (status) {
      return '<option value="' + escapeHtml(status) + '">' + escapeHtml(status) + "</option>";
    }).join("");

    const filterStatus = document.getElementById("filterStatus");
    if (filterStatus) {
      filterStatus.innerHTML = ['<option value="All">All statuses</option>'].concat(
        window.IPCN.config.statuses.map(function (s) {
          return '<option value="' + escapeHtml(s) + '">' + escapeHtml(s) + "</option>";
        })
      ).join("");
    }

    const filterCategory = document.getElementById("filterCategory");
    if (filterCategory) {
      filterCategory.innerHTML = ['<option value="All">All categories</option>'].concat(
        window.IPCN.config.eventCategories.map(function (c) {
          return '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + "</option>";
        })
      ).join("");
    }
  }

  function renderImportStatus(message, isMuted) {
    const el = document.getElementById("importStatus");
    el.textContent = message;
    el.classList.toggle("muted", Boolean(isMuted));
  }

  function renderImageStatus(message, isMuted) {
    const el = document.getElementById("imageStatus");
    el.textContent = message;
    el.classList.toggle("muted", Boolean(isMuted));
  }

  function renderMessages(elementId, messages) {
    const container = document.getElementById(elementId);
    container.innerHTML = "";
    if (!messages || !messages.length) return;
    messages.forEach(function (message) {
      const div = document.createElement("div");
      div.className = "message message-" + (message.type || "info");
      div.textContent = message.text || String(message);
      container.appendChild(div);
    });
  }

  function renderSummary(state) {
    const summary = window.IPCN.report.summarizeEvents(state.events);
    const cards = [
      { label: "Total events", value: summary.total },
      { label: "Closed", value: summary.closed },
      { label: "Open", value: summary.open },
      { label: "In-Progress", value: summary.inProgress },
      { label: "Escalated", value: summary.escalated },
      { label: "Unsatisfactory", value: summary.unsatisfactory }
    ];

    document.getElementById("summaryCards").innerHTML = cards.map(function (card) {
      return [
        '<div class="summary-card">',
        '<span>' + escapeHtml(card.label) + '</span>',
        '<strong>' + escapeHtml(String(card.value)) + "</strong>",
        "</div>"
      ].join("");
    }).join("");

    const categoryEntries = Object.keys(summary.byCategory);
    document.getElementById("categoryBreakdown").innerHTML = categoryEntries.length
      ? categoryEntries.map(function (category) {
          return [
            '<div class="breakdown-card">',
            '<span>' + escapeHtml(category) + '</span>',
            '<strong>' + escapeHtml(String(summary.byCategory[category])) + "</strong>",
            "</div>"
          ].join("");
        }).join("")
      : '<div class="breakdown-card"><span>No categories yet</span><strong>0</strong></div>';
  }

  function applyViewFilters(events, view) {
    let list = events.slice();
    if (view.filterStatus && view.filterStatus !== "All") {
      list = list.filter(function (e) { return (e.status || "") === view.filterStatus; });
    }
    if (view.filterCategory && view.filterCategory !== "All") {
      list = list.filter(function (e) { return (e.eventCategory || "") === view.filterCategory; });
    }
    list.sort(function (a, b) {
      switch (view.sortBy) {
        case "date-asc":
          return String(a.eventDate).localeCompare(String(b.eventDate));
        case "ward":
          return String(a.ward).localeCompare(String(b.ward));
        case "status":
          return String(a.status).localeCompare(String(b.status));
        case "severity": {
          const order = { "Critical": 0, "High": 1, "Moderate": 2, "Low": 3, "": 4 };
          return (order[a.severity] || 5) - (order[b.severity] || 5);
        }
        case "date-desc":
        default:
          return String(b.eventDate).localeCompare(String(a.eventDate));
      }
    });
    return list;
  }

  function renderTable(state) {
    const tbody = document.getElementById("eventTableBody");
    const view = state.view || {};
    const visible = applyViewFilters(state.events, view);
    const totalCount = state.events.length;
    const visibleCount = visible.length;

    const countEl = document.getElementById("eventTableCount");
    if (countEl) {
      countEl.textContent = totalCount === visibleCount
        ? totalCount + " event" + (totalCount === 1 ? "" : "s")
        : visibleCount + " of " + totalCount + " event" + (totalCount === 1 ? "" : "s");
    }

    if (!visible.length) {
      tbody.innerHTML = '<tr><td colspan="10" class="empty-state">' +
        (totalCount ? "No events match the current filters." : "No events loaded yet.") +
        '</td></tr>';
      return;
    }

    tbody.innerHTML = visible.map(function (event) {
      const imageTotal = window.IPCN.images.countAttachedImages(event);
      const id = escapeHtml(event.eventId);
      return [
        "<tr>",
        "<td>" + id + "</td>",
        "<td>" + escapeHtml(formatDate(event.eventDate)) + "</td>",
        "<td>" + escapeHtml(event.ward) + "</td>",
        "<td>" + escapeHtml(event.eventCategory || "-") + "</td>",
        "<td>" + escapeHtml(event.eventType || "-") + "</td>",
        '<td><span class="badge badge-' + window.IPCN.report.cssStatus(event.status) + '">' + escapeHtml(event.status) + "</span></td>",
        "<td>" + escapeHtml(event.escalated || "No") + "</td>",
        "<td>" + escapeHtml(event.escalationResponsibleName || "-") + "</td>",
        "<td>" + escapeHtml(String(imageTotal)) + "</td>",
        '<td class="row-actions">',
        '<button type="button" class="row-action row-action-edit" data-action="edit" data-id="' + id + '" aria-label="Edit ' + id + '">Edit</button>',
        '<button type="button" class="row-action row-action-delete" data-action="delete" data-id="' + id + '" aria-label="Delete ' + id + '">Delete</button>',
        "</td>",
        "</tr>"
      ].join("");
    }).join("");
  }

  function renderPreview(state) {
    document.getElementById("reportPreview").innerHTML = window.IPCN.report.buildReportHtml(state);
  }

  function syncBrandingPreview(branding) {
    document.getElementById("heroLogo").src = branding.logoDataUrl;
  }

  window.IPCN.ui = {
    populateSelectOptions,
    renderImportStatus,
    renderImageStatus,
    renderMessages,
    renderSummary,
    renderTable,
    renderPreview,
    syncBrandingPreview,
    applyViewFilters
  };
})();
