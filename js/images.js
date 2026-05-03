(function () {
  window.IPCN = window.IPCN || {};

  const MAX_BYTES = 3 * 1024 * 1024; // 3 MB recommended ceiling per image

  function attachImagesToEvents(events, files) {
    const fileList = Array.from(files || []);
    const unmatched = [];
    const oversized = [];

    events.forEach(function (event) {
      event.imagesBefore = [];
      event.imagesAfter = [];
      event.imagesOther = [];
    });

    fileList.forEach(function (file) {
      if (file.size > MAX_BYTES) {
        oversized.push({ name: file.name, size: file.size });
      }
      const match = findMatchingEvent(events, file.name);
      const image = {
        name: file.name,
        url: URL.createObjectURL(file),
        size: file.size,
        phase: detectImagePhase(file.name)
      };

      if (!match) {
        unmatched.push(file.name);
        return;
      }

      if (image.phase === "before") {
        match.imagesBefore.push(image);
      } else if (image.phase === "after") {
        match.imagesAfter.push(image);
      } else {
        match.imagesOther.push(image);
      }
    });

    return { unmatched: unmatched, oversized: oversized };
  }

  function findMatchingEvent(events, fileName) {
    const normalized = fileName.toLowerCase();
    return events.find(function (event) {
      return event.eventId && normalized.indexOf(event.eventId.toLowerCase()) !== -1;
    });
  }

  function detectImagePhase(fileName) {
    const lowerName = fileName.toLowerCase();
    if (lowerName.indexOf("before") !== -1) {
      return "before";
    }
    if (lowerName.indexOf("after") !== -1) {
      return "after";
    }
    return "other";
  }

  function countAttachedImages(event) {
    return event.imagesBefore.length + event.imagesAfter.length + event.imagesOther.length;
  }

  window.IPCN.images = {
    attachImagesToEvents,
    countAttachedImages,
    MAX_BYTES: MAX_BYTES
  };
})();