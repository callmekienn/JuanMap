/* assets/js/ticket-status.js */
/* Bulletproof Shared PH Mobile Validator, Storage Sync & Live SOS Ticket Renderer */
/* Plain-English Summary:
 * Checks that Philippine mobile numbers are valid (09XXXXXXXXX or +639XXXXXXXXX) and keeps
 * SOS ticket lists synchronized across browser tabs using localStorage.
 */

var JuanMapTicketStatus = (function () {
  var STORAGE_KEY = "juanmap_sos_tickets";

  function validateAndFormatPHMobile(rawInput) {
    var cleaned = (rawInput || "").replace(/[\s\-()]/g, "");

    if (/^\+639\d{9}$/.test(cleaned)) {
      return { valid: true, formatted: "0" + cleaned.slice(3) };
    }
    if (/^639\d{9}$/.test(cleaned)) {
      return { valid: true, formatted: "0" + cleaned.slice(2) };
    }
    if (/^09\d{9}$/.test(cleaned)) {
      return { valid: true, formatted: cleaned };
    }

    return {
      valid: false,
      message: "Please enter a valid 11-digit PH mobile number (e.g. 0917-555-4321)."
    };
  }

  // Unified read from JuanMapStore or direct localStorage
  function getAllTickets() {
    var fromStore = [];
    if (typeof JuanMapStore !== "undefined" && typeof JuanMapStore.getSosTickets === "function") {
      fromStore = JuanMapStore.getSosTickets() || [];
    }

    var fromLocal = [];
    try {
      fromLocal = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch (e) {
      fromLocal = [];
    }

    // Merge unique tickets by ID so nothing is ever lost
    var merged = [];
    var seen = {};
    var combined = fromLocal.concat(fromStore);

    for (var i = 0; i < combined.length; i++) {
      var item = combined[i];
      if (item && item.id && !seen[item.id]) {
        seen[item.id] = true;
        merged.push(item);
      }
    }
    return merged;
  }

  // Unified save so both JuanMapStore and localStorage always have the new ticket
  function saveNewTicket(payload) {
    var saved = null;

    if (typeof JuanMapStore !== "undefined" && typeof JuanMapStore.addSosTicket === "function") {
      try {
        saved = JuanMapStore.addSosTicket(payload);
      } catch (e) {
        saved = null;
      }
    }

    var currentList = getAllTickets();
    if (!saved || !saved.id) {
      saved = {
        id: "SOS-" + (101 + currentList.length),
        residentName: payload.residentName,
        contact: payload.contact,
        trappedCount: payload.trappedCount || 1,
        distressLevel: payload.distressLevel || "Critical",
        landmark: payload.landmark || "Brgy. Dalandanan",
        zone: payload.zone || "Brgy. Dalandanan",
        specialNeeds: payload.specialNeeds || [],
        lat: payload.lat || 14.70424,
        lng: payload.lng || 120.96122,
        elevation: payload.elevation || 1.4,
        status: "Pending",
        assignedTeam: null,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };
    }

    // Ensure it is stored in localStorage under STORAGE_KEY
    var exists = false;
    for (var i = 0; i < currentList.length; i++) {
      if (currentList[i].id === saved.id) {
        exists = true;
        break;
      }
    }
    if (!exists) {
      currentList.unshift(saved);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(currentList));

    return saved;
  }

  function markTicketSafe(ticketId, onUpdated) {
    if (!ticketId) return;

    if (typeof JuanMapStore !== "undefined" && typeof JuanMapStore.updateTicketStatus === "function") {
      try {
        JuanMapStore.updateTicketStatus(ticketId, "Rescued", "Self-Evacuated / Safe");
      } catch (e) {}
    }

    var list = getAllTickets();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === ticketId) {
        list[i].status = "Rescued";
        list[i].assignedTeam = "Self-Evacuated / Safe";
      }
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));

    if (typeof onUpdated === "function") {
      onUpdated();
    }
  }

  function getStepperHTML(status) {
    var s1 = "step-pill active";
    var s2 = "step-pill";
    var s3 = "step-pill";

    if (status === "Rescued") {
      s1 = "step-pill done";
      s2 = "step-pill done";
      s3 = "step-pill done";
    } else if (status === "Dispatched") {
      s1 = "step-pill done";
      s2 = "step-pill active";
    }

    return (
      '<div class="rescue-stepper">' +
      '  <div class="' + s1 + '">1. Received</div>' +
      '  <div class="' + s2 + '">2. Dispatched</div>' +
      '  <div class="' + s3 + '">3. Rescued</div>' +
      '</div>'
    );
  }

  function getSafetyAdvisoryHTML(ticket) {
    if (ticket.status === "Rescued") {
      return (
        '<div class="safety-advisory-box">' +
        '  <strong>Status: Accounted For / Rescued</strong>' +
        '  This SOS ticket is now closed. Remain at a safe evacuation center until floodwaters subside.' +
        '</div>'
      );
    }

    if (ticket.distressLevel === "Critical") {
      return (
        '<div class="safety-advisory-box critical">' +
        '  <strong>CRITICAL SAFETY REMINDER:</strong>' +
        '  Move to the highest floor immediately, turn off your main power breaker, and keep your phone line open for the rescue team.' +
        '</div>'
      );
    }

    return (
      '<div class="safety-advisory-box">' +
      '  <strong>SAFETY &amp; EVACUATION REMINDER:</strong>' +
      '  Prepare essential medicines, IDs, and drinking water while awaiting rescue or evacuation assistance.' +
      '</div>'
    );
  }

  function buildTicketCardHTML(ticket, options) {
    var opts = options || {};
    var showStepper = opts.showStepper !== false;
    var showAdvisory = opts.showAdvisory !== false;
    var showHotline = opts.showHotline !== false;
    var showActions = opts.showActions !== false;

    var statusClass = (ticket.status || "Pending").toLowerCase();
    var needsText =
      ticket.specialNeeds && ticket.specialNeeds.length > 0
        ? ticket.specialNeeds.join(", ")
        : "None";

    var html = "";
    if (showStepper) html += getStepperHTML(ticket.status);
    if (showAdvisory) html += getSafetyAdvisoryHTML(ticket);

    html +=
      '<div class="status-card-box">' +
      '  <div class="status-top-row">' +
      '    <span class="ticket-code">' + ticket.id + '</span>' +
      '    <span class="status-pill-badge ' + statusClass + '">' + ticket.status + '</span>' +
      '  </div>' +
      '  <div class="status-detail-list">' +
      '    <div><strong>Resident:</strong> ' + ticket.residentName + ' (' + ticket.contact + ')</div>' +
      '    <div><strong>Location:</strong> ' + ticket.landmark + ' (' + (ticket.zone || "Brgy. Dalandanan") + ')</div>' +
      '    <div><strong>Trapped:</strong> ' + ticket.trappedCount + ' person(s) &bull; ' + ticket.distressLevel + '</div>' +
      '    <div><strong>Special Needs:</strong> ' + needsText + '</div>' +
      '    <div><strong>Rescue Team:</strong> ' + (ticket.assignedTeam || "Waiting for DRRMO dispatch") + '</div>' +
      '  </div>' +
      '</div>';

    if (showHotline) {
      html +=
        '<div class="hotline-bar">' +
        '  <span><strong>Brgy. DRRMO Hotline:</strong> (02) 8292-1405</span>' +
        '  <a href="tel:0282921405">Call Post</a>' +
        '</div>';
    }

    if (showActions) {
      var hazardPath = opts.hazardMapUrl || "hazard-map.html";
      html +=
        '<div class="status-actions">' +
        '  <button type="button" class="btn-secondary" data-action="refresh-ticket">Refresh Status</button>' +
        '  <a href="' + hazardPath + '" class="btn-secondary">View Hazard Map</a>' +
        '</div>';
    }

    if (ticket.status !== "Rescued") {
      html +=
        '<button type="button" class="btn-safe-mark" data-action="mark-safe" data-ticket-id="' + ticket.id + '">' +
        '  I Am Now Safe / Cancel Rescue Dispatch' +
        '</button>';
    }

    return html;
  }

  function bindContainerEvents(container, rerenderFn) {
    var refreshBtn = container.querySelector('[data-action="refresh-ticket"]');
    if (refreshBtn) {
      refreshBtn.onclick = rerenderFn;
    }

    var safeBtns = container.querySelectorAll('[data-action="mark-safe"]');
    for (var i = 0; i < safeBtns.length; i++) {
      safeBtns[i].onclick = function () {
        var id = this.getAttribute("data-ticket-id");
        markTicketSafe(id, rerenderFn);
      };
    }
  }

  function renderSingleTicket(containerId, ticketId, options) {
    var container = document.getElementById(containerId);
    if (!container) return;

    var tickets = getAllTickets();
    var found = null;
    for (var i = 0; i < tickets.length; i++) {
      if (tickets[i].id === ticketId) {
        found = tickets[i];
        break;
      }
    }

    if (!found) {
      container.innerHTML = '<p class="subtitle">Ticket not found.</p>';
      return;
    }

    container.innerHTML = buildTicketCardHTML(found, options);
    bindContainerEvents(container, function () {
      renderSingleTicket(containerId, ticketId, options);
      if (options && typeof options.onAfterRender === "function") {
        options.onAfterRender();
      }
    });

    if (options && typeof options.onAfterRender === "function") {
      options.onAfterRender();
    }
  }

  function renderTicketListByContact(containerId, query, options) {
    var container = document.getElementById(containerId);
    if (!container) return;

    var rawQuery = (query || "").trim();
    var phoneCheck = validateAndFormatPHMobile(rawQuery);
    var normalizedQuery = phoneCheck.valid ? phoneCheck.formatted : rawQuery.toLowerCase();

    var allTickets = getAllTickets();
    var mine = [];

    for (var i = 0; i < allTickets.length; i++) {
      var t = allTickets[i];
      var tPhoneCheck = validateAndFormatPHMobile(t.contact);
      var tNormPhone = tPhoneCheck.valid ? tPhoneCheck.formatted : (t.contact || "").toLowerCase();
      var tId = (t.id || "").toLowerCase();

      if (normalizedQuery && (tNormPhone === normalizedQuery || tId === normalizedQuery)) {
        mine.push(t);
      }
    }

    if (options && typeof options.onCountChange === "function") {
      options.onCountChange(mine.length);
    }

    if (mine.length === 0) {
      container.innerHTML =
        '<div class="safety-advisory-box" style="margin-top:8px;">' +
        '  <strong>No matching SOS ticket found.</strong>' +
        '  Double-check your 11-digit mobile number or Ticket ID (e.g. SOS-101), or submit a new Emergency SOS.' +
        '</div>';
      if (options && typeof options.onAfterRender === "function") {
        options.onAfterRender();
      }
      return;
    }

    var html = "";
    for (var j = 0; j < mine.length; j++) {
      var isLatest = j === 0;
      html += buildTicketCardHTML(mine[j], {
        showStepper: isLatest,
        showAdvisory: isLatest,
        showHotline: isLatest,
        showActions: isLatest && options && options.showActionsOnLatest,
        hazardMapUrl: (options && options.hazardMapUrl) || "hazard-map.html"
      });
    }

    container.innerHTML = html;
    bindContainerEvents(container, function () {
      renderTicketListByContact(containerId, query, options);
    });

    if (options && typeof options.onAfterRender === "function") {
      options.onAfterRender();
    }
  }

  return {
    validateAndFormatPHMobile: validateAndFormatPHMobile,
    getAllTickets: getAllTickets,
    saveNewTicket: saveNewTicket,
    renderSingleTicket: renderSingleTicket,
    renderTicketListByContact: renderTicketListByContact
  };
})();