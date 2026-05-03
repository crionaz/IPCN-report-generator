(function () {
  window.IPCN = window.IPCN || {};

  function escapeCsvValue(value) {
    const stringValue = value == null ? "" : String(value);
    if (/[",\n]/.test(stringValue)) {
      return '"' + stringValue.replace(/"/g, '""') + '"';
    }
    return stringValue;
  }

  function createTemplateCsv() {
    const columns = window.IPCN.config.templateColumns;
    const sampleRow = window.IPCN.config.sampleRow;
    const header = columns.join(",");
    const sample = columns.map(function (column) {
      return escapeCsvValue(sampleRow[column] || "");
    }).join(",");
    return [header, sample].join("\n");
  }

  function downloadTemplate() {
    const csvContent = createTemplateCsv();
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ipcn-event-template.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function parseCsv(text) {
    const rows = [];
    let current = "";
    let row = [];
    let insideQuotes = false;

    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      const next = text[index + 1];

      if (char === '"') {
        if (insideQuotes && next === '"') {
          current += '"';
          index += 1;
        } else {
          insideQuotes = !insideQuotes;
        }
      } else if (char === "," && !insideQuotes) {
        row.push(current);
        current = "";
      } else if ((char === "\n" || char === "\r") && !insideQuotes) {
        if (char === "\r" && next === "\n") {
          index += 1;
        }
        row.push(current);
        if (row.some(function (cell) { return cell.trim() !== ""; })) {
          rows.push(row);
        }
        row = [];
        current = "";
      } else {
        current += char;
      }
    }

    if (current !== "" || row.length) {
      row.push(current);
      rows.push(row);
    }

    if (!rows.length) {
      return [];
    }

    const headers = rows[0].map(function (value) {
      return value.trim();
    });

    return rows.slice(1).map(function (cells) {
      const record = {};
      headers.forEach(function (header, index) {
        record[header] = (cells[index] || "").trim();
      });
      return record;
    });
  }

  function normalizeRecord(record) {
    return {
      eventId: (record["Event ID"] || "").trim(),
      eventDate: (record["Event Date"] || "").trim(),
      eventTime: (record["Event Time"] || "").trim(),
      ward: (record["Ward or Unit"] || "").trim(),
      reporterName: (record["Reporter Name"] || "").trim(),
      ipcnName: (record["IPCN Name"] || "").trim(),
      eventCategory: (record["Event Category"] || "").trim(),
      eventType: (record["Event Type"] || "").trim(),
      severity: (record["Severity"] || "").trim(),
      patientRef: (record["Patient or Case Reference"] || "").trim(),
      description: (record["Description"] || "").trim(),
      immediateAction: (record["Immediate Action"] || "").trim(),
      escalated: (record["Escalated"] || "No").trim(),
      escalationReason: (record["Escalation Reason"] || "").trim(),
      escalationResponsibleName: (record["Escalation Responsible Person"] || "").trim(),
      escalationResponsibleRole: (record["Escalation Responsible Role"] || "").trim(),
      escalationResponsibleContact: (record["Escalation Responsible Contact"] || "").trim(),
      status: (record["Current Status"] || "Open").trim(),
      closureNote: (record["Closure Note"] || "").trim(),
      followUpDate: (record["Follow-up Due Date"] || "").trim(),
      finalOutcome: (record["Final Outcome"] || "").trim(),
      imageRefsBefore: splitRefs(record["Before Image Reference"] || ""),
      imageRefsAfter: splitRefs(record["After Image Reference"] || ""),
      imagesBefore: [],
      imagesAfter: [],
      imagesOther: []
    };
  }

  function splitRefs(value) {
    return String(value)
      .split(/[,;]+/)
      .map(function (item) { return item.trim(); })
      .filter(Boolean);
  }

  function validateRecords(records) {
    const validations = [];
    const seenIds = new Set();
    const allowedStatuses = window.IPCN.config.statuses.map(function (status) {
      return status.toLowerCase();
    });

    records.forEach(function (record, index) {
      const label = record.eventId || "Row " + (index + 2);
      if (!record.eventId) {
        validations.push({ type: "error", text: label + ": Event ID is required." });
      }
      if (record.eventId && seenIds.has(record.eventId.toLowerCase())) {
        validations.push({ type: "error", text: label + ": Event ID must be unique." });
      }
      if (record.eventId) {
        seenIds.add(record.eventId.toLowerCase());
      }
      if (!record.eventDate) {
        validations.push({ type: "error", text: label + ": Event Date is required." });
      }
      if (!record.eventTime) {
        validations.push({ type: "warning", text: label + ": Event Time is missing." });
      }
      if (!record.ward) {
        validations.push({ type: "warning", text: label + ": Ward or Unit is missing." });
      }
      if (!record.eventCategory) {
        validations.push({ type: "warning", text: label + ": Event Category is missing." });
      }
      if (!record.eventType) {
        validations.push({ type: "warning", text: label + ": Event Type is missing." });
      }
      if (record.status && allowedStatuses.indexOf(record.status.toLowerCase()) === -1) {
        validations.push({ type: "error", text: label + ": Current Status is not valid." });
      }
      if (record.escalated.toLowerCase() === "yes" && !record.escalationReason) {
        validations.push({ type: "warning", text: label + ": Escalation Reason is recommended for escalated events." });
      }
      if (record.escalated.toLowerCase() === "yes" && !record.escalationResponsibleName) {
        validations.push({ type: "warning", text: label + ": Responsible person details are missing for escalation." });
      }
    });

    return validations;
  }

  function readWorkbook(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function (event) {
        try {
          const workbook = window.XLSX.read(event.target.result, { type: "array" });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const jsonRecords = window.XLSX.utils.sheet_to_json(firstSheet, { defval: "" });
          resolve(jsonRecords);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }

  function readCsv(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function (event) {
        try {
          resolve(parseCsv(event.target.result));
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = reject;
      reader.readAsText(file);
    });
  }

  function parseUpload(file) {
    const name = file.name.toLowerCase();
    const isCsv = name.endsWith(".csv");

    if (!isCsv && !window.XLSX) {
      return Promise.reject(new Error("Excel library is unavailable. Use the CSV template or restore internet access for XLSX support."));
    }

    return (isCsv ? readCsv(file) : readWorkbook(file)).then(function (records) {
      const normalized = records.map(normalizeRecord).filter(function (record) {
        return Object.keys(record).some(function (key) {
          if (Array.isArray(record[key])) {
            return record[key].length > 0;
          }
          return record[key] !== "";
        });
      });

      return {
        records: normalized,
        validations: validateRecords(normalized)
      };
    });
  }

  window.IPCN.excel = {
    downloadTemplate,
    parseUpload,
    normalizeRecord,
    validateRecords
  };
})();