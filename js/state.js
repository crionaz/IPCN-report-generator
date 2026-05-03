(function () {
  window.IPCN = window.IPCN || {};

  const STORAGE_KEY = "ipcn.branding.v1";

  const defaultBranding = {
    hospitalName: "",
    ipcnName: "",
    departmentName: "Infection Prevention and Control",
    reportTitle: "IPCN Event Summary Report",
    dateFrom: "",
    dateTo: "",
    headerNote: "",
    footerNote: "Internal hospital use only",
    logoDataUrl: "assets/logo-placeholder.svg"
  };

  const state = {
    branding: Object.assign({}, defaultBranding),
    events: [],
    unmatchedImages: [],
    validations: [],
    importMeta: {
      fileName: "",
      importedAt: ""
    },
    view: {
      filterStatus: "All",
      filterCategory: "All",
      sortBy: "date-desc"
    }
  };

  function getState() {
    return state;
  }

  function persistBranding() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.branding));
    } catch (error) {
      // Storage may be unavailable (private mode, quota). Ignore silently.
    }
  }

  function loadBranding() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw);
      state.branding = Object.assign({}, defaultBranding, parsed);
      return state.branding;
    } catch (error) {
      return null;
    }
  }

  function clearBranding() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      // ignore
    }
    state.branding = Object.assign({}, defaultBranding);
  }

  function setBranding(nextBranding) {
    state.branding = Object.assign({}, state.branding, nextBranding);
    persistBranding();
  }

  function setEvents(events) {
    state.events = events;
  }

  function addEvent(event) {
    state.events.push(event);
  }

  function setValidations(validations) {
    state.validations = validations;
  }

  function setUnmatchedImages(images) {
    state.unmatchedImages = images;
  }

  function setImportMeta(importMeta) {
    state.importMeta = Object.assign({}, state.importMeta, importMeta);
  }

  function removeEvent(eventId) {
    if (!eventId) return null;
    const idx = state.events.findIndex(function (e) { return e.eventId === eventId; });
    if (idx === -1) return null;
    const removed = state.events.splice(idx, 1)[0];
    return removed;
  }

  function findEvent(eventId) {
    return state.events.find(function (e) { return e.eventId === eventId; }) || null;
  }

  function setView(partial) {
    state.view = Object.assign({}, state.view, partial);
  }

  window.IPCN.state = {
    getState,
    setBranding,
    loadBranding,
    clearBranding,
    setEvents,
    addEvent,
    removeEvent,
    findEvent,
    setView,
    setValidations,
    setUnmatchedImages,
    setImportMeta
  };
})();