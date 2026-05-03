# IPCN Report App

This is a simple local-only browser app for Infection Prevention and Control Nurse reporting.

## What It Supports

- hospital branding with logo, title, and footer note
- date range selection
- Excel-ready template download
- upload of CSV, XLSX, or XLS files
- manual event entry with date and time pickers
- event categories for common IPCN domains
- escalation owner details
- multiple before and after images per event
- summary dashboard
- printable report preview
- PDF generation through browser print

## How to Use

1. Open [index.html](index.html) in a browser.
2. Fill hospital name, IPCN name, date range, and logo.
3. Click `Download Excel-ready template`.
4. Fill the template in Excel and save it.
5. Upload the completed CSV, XLSX, or XLS file.
6. Select event images. Include the Event ID in each filename.
7. Review the summary and report preview.
8. Click `Generate PDF` and save the browser print output as PDF.

## Recommended Image Naming

- `EVT-001_before_1.jpg`
- `EVT-001_before_2.jpg`
- `EVT-001_after_1.jpg`
- `EVT-002_after_1.png`

The app matches images to an event when the filename contains the Event ID.

## Template File

The starter template is available at [templates/ipcn-event-template.csv](templates/ipcn-event-template.csv).

This CSV file is Excel-ready and works fully offline. It can be opened and edited in Microsoft Excel.

## Important Note About Excel Upload

- CSV upload works fully offline.
- XLSX and XLS upload use the browser Excel library loaded from CDN.
- If the browser cannot load that library, use the CSV template instead.

## Main Files

- [index.html](index.html)
- [assets/styles.css](assets/styles.css)
- [js/app.js](js/app.js)
- [js/excel.js](js/excel.js)
- [js/images.js](js/images.js)
- [js/report.js](js/report.js)
