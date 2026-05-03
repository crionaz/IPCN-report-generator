(function () {
  function init() {
    window.IPCN.ui.populateSelectOptions();
    setDefaultDates();
    restoreSavedBranding();
    bindBrandingForm();
    bindTemplateDownload();
    bindExcelUpload();
    bindManualEventForm();
    bindImageUpload();
    bindPreview();
    bindPdfExport();
    bindResetSettings();
    bindFiltersAndSort();
    bindEventTableActions();
    refreshAll();
  }

  function restoreSavedBranding() {
    const saved = window.IPCN.state.loadBranding();
    if (!saved) {
      syncBrandingFromForm();
      return;
    }
    applyBrandingToForm(saved);
    window.IPCN.ui.syncBrandingPreview(saved);
  }

  function applyBrandingToForm(branding) {
    setInputValue("hospitalName", branding.hospitalName);
    setInputValue("ipcnName", branding.ipcnName);
    setInputValue("departmentName", branding.departmentName);
    setInputValue("reportTitle", branding.reportTitle);
    if (branding.dateFrom) setInputValue("dateFrom", branding.dateFrom);
    if (branding.dateTo) setInputValue("dateTo", branding.dateTo);
    setInputValue("headerNote", branding.headerNote);
    setInputValue("footerNote", branding.footerNote);
  }

  function setInputValue(id, value) {
    const el = document.getElementById(id);
    if (el && typeof value === "string") el.value = value;
  }

  function setDefaultDates() {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const dateFromEl = document.getElementById("dateFrom");
    const dateToEl = document.getElementById("dateTo");
    if (dateFromEl && !dateFromEl.value) dateFromEl.value = toDateInputValue(firstDay);
    if (dateToEl && !dateToEl.value) dateToEl.value = toDateInputValue(today);
    document.getElementById("manualEventDate").value = toDateInputValue(today);
    document.getElementById("manualEventTime").value = toTimeInputValue(today);
  }

  function bindBrandingForm() {
    const brandingForm = document.getElementById("brandingForm");
    brandingForm.addEventListener("input", syncBrandingFromForm);

    document.getElementById("logoInput").addEventListener("change", function (event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        const ok = window.confirm(
          "This logo is " + window.IPCN.util.formatBytes(file.size) +
          ". Large logos may exceed browser storage limits. Continue?"
        );
        if (!ok) { event.target.value = ""; return; }
      }
      const reader = new FileReader();
      reader.onload = function (loadEvent) {
        window.IPCN.state.setBranding({ logoDataUrl: loadEvent.target.result });
        refreshAll();
      };
      reader.readAsDataURL(file);
    });
  }

  function bindTemplateDownload() {
    document.getElementById("downloadTemplateBtn").addEventListener("click", function () {
      window.IPCN.excel.downloadTemplate();
      window.IPCN.ui.renderImportStatus("Excel-ready CSV template downloaded. You can open and edit it in Excel.", false);
    });
  }

  function bindExcelUpload() {
    document.getElementById("excelInput").addEventListener("change", function (event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;

      window.IPCN.ui.renderImportStatus("Reading " + file.name + "...", false);

      window.IPCN.excel.parseUpload(file).then(function (result) {
        window.IPCN.state.setEvents(result.records);
        window.IPCN.state.setValidations(result.validations);
        window.IPCN.state.setImportMeta({ fileName: file.name, importedAt: new Date().toISOString() });
        window.IPCN.ui.renderImportStatus(result.records.length + " events loaded from " + file.name + ".", false);
        window.IPCN.ui.renderMessages("validationList", result.validations);
        refreshAll();
      }).catch(function (error) {
        window.IPCN.state.setEvents([]);
        window.IPCN.state.setValidations([{ type: "error", text: error.message }]);
        window.IPCN.ui.renderImportStatus("Import failed.", false);
        window.IPCN.ui.renderMessages("validationList", [{ type: "error", text: error.message }]);
        refreshAll();
      });
    });
  }

  function readManualForm() {
    return {
      eventId: document.getElementById("manualEventId").value.trim(),
      eventDate: document.getElementById("manualEventDate").value,
      eventTime: document.getElementById("manualEventTime").value,
      ward: document.getElementById("manualWard").value.trim(),
      reporterName: "",
      ipcnName: document.getElementById("ipcnName").value.trim(),
      eventCategory: document.getElementById("manualCategory").value,
      eventType: document.getElementById("manualType").value.trim(),
      severity: document.getElementById("manualSeverity").value,
      patientRef: "",
      description: document.getElementById("manualDescription").value.trim(),
      immediateAction: document.getElementById("manualAction").value.trim(),
      escalated: document.getElementById("manualEscalated").value,
      escalationReason: document.getElementById("manualEscalated").value === "Yes" ? "Added manually" : "",
      escalationResponsibleName: document.getElementById("manualResponsibleName").value.trim(),
      escalationResponsibleRole: document.getElementById("manualResponsibleRole").value.trim(),
      escalationResponsibleContact: document.getElementById("manualResponsibleContact").value.trim(),
      status: document.getElementById("manualStatus").value,
      closureNote: "",
      followUpDate: "",
      finalOutcome: "",
      imageRefsBefore: [],
      imageRefsAfter: [],
      imagesBefore: [],
      imagesAfter: [],
      imagesOther: []
    };
  }

  function fillManualForm(event) {
    setInputValue("manualEventId", event.eventId);
    setInputValue("manualEventDate", event.eventDate);
    setInputValue("manualEventTime", event.eventTime);
    setInputValue("manualWard", event.ward);
    const cat = document.getElementById("manualCategory");
    if (cat && event.eventCategory) cat.value = event.eventCategory;
    setInputValue("manualType", event.eventType);
    const sev = document.getElementById("manualSeverity");
    if (sev && event.severity) sev.value = event.severity;
    const esc = document.getElementById("manualEscalated");
    if (esc) esc.value = event.escalated || "No";
    setInputValue("manualResponsibleName", event.escalationResponsibleName);
    setInputValue("manualResponsibleRole", event.escalationResponsibleRole);
    setInputValue("manualResponsibleContact", event.escalationResponsibleContact);
    const st = document.getElementById("manualStatus");
    if (st && event.status) st.value = event.status;
    const desc = document.getElementById("manualDescription");
    if (desc) desc.value = event.description || "";
    const act = document.getElementById("manualAction");
    if (act) act.value = event.immediateAction || "";
  }

  function bindManualEventForm() {
    document.getElementById("manualEventForm").addEventListener("submit", function (event) {
      event.preventDefault();
      const manualEvent = readManualForm();
      const currentState = window.IPCN.state.getState();
      // If an event with the same ID already exists, replace it (supports edit-then-resubmit flow)
      const existing = window.IPCN.state.findEvent(manualEvent.eventId);
      if (existing) {
        window.IPCN.state.removeEvent(manualEvent.eventId);
      }
      const validations = window.IPCN.excel.validateRecords(currentState.events.concat([manualEvent]));
      window.IPCN.state.addEvent(manualEvent);
      window.IPCN.state.setValidations(validations);
      window.IPCN.ui.renderMessages("validationList", validations);
      event.target.reset();
      // Re-apply IPCN name from saved branding (form reset clears the shared input)
      const savedBranding = window.IPCN.state.getState().branding;
      setInputValue("ipcnName", savedBranding.ipcnName);
      document.getElementById("manualEventDate").value = toDateInputValue(new Date());
      document.getElementById("manualEventTime").value = toTimeInputValue(new Date());
      refreshAll();
    });
  }

  function bindImageUpload() {
    document.getElementById("imageInput").addEventListener("change", function (event) {
      const files = event.target.files || [];
      const state = window.IPCN.state.getState();
      const result = window.IPCN.images.attachImagesToEvents(state.events, files);
      const unmatched = result.unmatched || [];
      const oversized = result.oversized || [];
      window.IPCN.state.setUnmatchedImages(unmatched);
      window.IPCN.ui.renderImageStatus(
        files.length + " image files selected. " + (files.length - unmatched.length) + " matched to events.",
        false
      );
      const messages = unmatched.map(function (name) {
        return { type: "warning", text: "Unmatched image: " + name };
      }).concat(oversized.map(function (item) {
        return {
          type: "warning",
          text: "Large image (" + window.IPCN.util.formatBytes(item.size) + "): " + item.name +
            " — consider downscaling for a smaller PDF."
        };
      }));
      window.IPCN.ui.renderMessages("unmatchedImages", messages);
      refreshAll();
    });
  }

  function bindPreview() {
    document.getElementById("previewBtn").addEventListener("click", function () {
      syncBrandingFromForm();
      refreshAll();
    });
  }

  function bindPdfExport() {
    document.getElementById("pdfBtn").addEventListener("click", function () {
      syncBrandingFromForm();
      refreshAll();
      window.IPCN.pdf.exportReport();
    });
  }

  function bindResetSettings() {
    const btn = document.getElementById("resetSettingsBtn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      const ok = window.confirm("Clear saved hospital details and logo from this browser?");
      if (!ok) return;
      window.IPCN.state.clearBranding();
      const branding = window.IPCN.state.getState().branding;
      applyBrandingToForm(branding);
      document.getElementById("logoInput").value = "";
      window.IPCN.ui.syncBrandingPreview(branding);
      refreshAll();
    });
  }

  function bindFiltersAndSort() {
    const fs = document.getElementById("filterStatus");
    const fc = document.getElementById("filterCategory");
    const sb = document.getElementById("sortBy");
    [fs, fc, sb].forEach(function (el) {
      if (!el) return;
      el.addEventListener("change", function () {
        window.IPCN.state.setView({
          filterStatus: fs ? fs.value : "All",
          filterCategory: fc ? fc.value : "All",
          sortBy: sb ? sb.value : "date-desc"
        });
        window.IPCN.ui.renderTable(window.IPCN.state.getState());
      });
    });
  }

  function bindEventTableActions() {
    const tbody = document.getElementById("eventTableBody");
    if (!tbody) return;
    tbody.addEventListener("click", function (e) {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const id = btn.getAttribute("data-id");
      const action = btn.getAttribute("data-action");
      if (action === "delete") {
        const ok = window.confirm("Delete event " + id + "?");
        if (!ok) return;
        window.IPCN.state.removeEvent(id);
        refreshAll();
      } else if (action === "edit") {
        const evt = window.IPCN.state.findEvent(id);
        if (!evt) return;
        fillManualForm(evt);
        const form = document.getElementById("manualEventForm");
        if (form && form.scrollIntoView) form.scrollIntoView({ behavior: "smooth", block: "start" });
        window.IPCN.ui.renderMessages("validationList", [{
          type: "info",
          text: "Editing " + id + ". Update the form and click Add event to save changes."
        }]);
      }
    });
  }

  function syncBrandingFromForm() {
    window.IPCN.state.setBranding({
      hospitalName: document.getElementById("hospitalName").value.trim(),
      ipcnName: document.getElementById("ipcnName").value.trim(),
      departmentName: document.getElementById("departmentName").value.trim(),
      reportTitle: document.getElementById("reportTitle").value.trim(),
      dateFrom: document.getElementById("dateFrom").value,
      dateTo: document.getElementById("dateTo").value,
      headerNote: document.getElementById("headerNote").value.trim(),
      footerNote: document.getElementById("footerNote").value.trim()
    });
    window.IPCN.ui.syncBrandingPreview(window.IPCN.state.getState().branding);
  }

  function refreshAll() {
    const state = window.IPCN.state.getState();
    window.IPCN.ui.renderSummary(state);
    window.IPCN.ui.renderTable(state);
    window.IPCN.ui.renderPreview(state);
  }

  function toDateInputValue(date) {
    return date.toISOString().slice(0, 10);
  }

  function toTimeInputValue(date) {
    return [pad(date.getHours()), pad(date.getMinutes())].join(":");
  }

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
