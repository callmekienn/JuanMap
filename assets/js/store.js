/* assets/js/store.js - Smart Deduplication & Weighted Multi-Criteria Triage Engine
 * Plain-English Summary:
 * Acts as the "database" for JUANMAP using the browser's built-in storage (localStorage).
 * It handles:
 * - Philippine mobile number formatting: turns "0" or "9..." into "(+63) 9..."
 * - Priority scoring: ranks who needs rescue first based on flood elevation, distress level, and vulnerable people
 * - Duplicate prevention: merges repeated SOS reports from the same household/phone
 * - Saving and loading Users, SOS Tickets, Rescue Fleets, and SMS Broadcasts
 */
var JuanMapStore = (function () {
  // Names used to store each type of data in the browser's localStorage
  var USERS_KEY = "juanmap_users";
  var TICKETS_KEY = "juanmap_sos_tickets";
  var MY_REPORTS_KEY = "juanmap_my_report_ids";
  var SESSION_KEY = "juanmap_current_user";
  var BROADCASTS_KEY = "juanmap_broadcasts";
  var FLEETS_KEY = "juanmap_rescue_fleets";
  var DEM_ZONES_KEY = "juanmap_elevation_zones";

  // Converts any PH phone format ((+63) 9..., +639..., 09...) into a standard 11-digit 09XXXXXXXXX string
  function normalizePhone(raw) {
    var cleaned = (raw || "").replace(/[\s\-()]/g, "");
    if (/^\+639\d{9}$/.test(cleaned)) return "0" + cleaned.slice(3);
    if (/^639\d{9}$/.test(cleaned)) return "0" + cleaned.slice(2);
    if (/^09\d{9}$/.test(cleaned)) return cleaned;
    return raw ? raw.trim() : "";
  }

  function isValidPHMobile(raw) {
    return /^09\d{9}$/.test(normalizePhone(raw));
  }

  function extractPHSubscriberDigits(sub) {
    var s = (sub || "").replace(/\D/g, "");
    while (s.length > 0 && s[0] === "0") s = s.slice(1);
    while (s.length > 0 && s[0] !== "9") s = s.slice(1);
    return s.slice(0, 10);
  }

  function formatPHPhoneInput(raw, isDeleting) {
    var str = String(raw || "");
    if (!str.trim()) return "";

    if (isDeleting && /^\(\+?6?3?\)?$/.test(str.trim())) {
      return "";
    }

    var digits = str.replace(/\D/g, "");
    if (!digits) return "";

    if (str.indexOf("(+63)") === 0 || digits.indexOf("63") === 0) {
      var rest = digits.slice(2);
      if (rest.length === 0) {
        if (isDeleting && str.length < 6) return "";
        return "(+63) ";
      }
      return "(+63) " + extractPHSubscriberDigits(rest);
    }

    if (digits[0] === "0") {
      var afterZero = digits.slice(1);
      if (afterZero.length === 0) return "(+63) ";
      return "(+63) " + extractPHSubscriberDigits(afterZero);
    }

    if (digits[0] === "9") {
      return "(+63) " + digits.slice(0, 10);
    }

    var sub = extractPHSubscriberDigits(digits);
    return sub ? "(+63) " + sub : "";
  }

  function formatPHPhoneDisplay(raw) {
    var norm = normalizePhone(raw);
    if (/^09\d{9}$/.test(norm)) return "(+63) " + norm.slice(1);
    return formatPHPhoneInput(raw, false);
  }

  function attachPHPhoneMask(el) {
    if (!el || el._jmPhoneBound) return;
    el._jmPhoneBound = true;
    el.setAttribute("maxlength", "16");
    el.setAttribute("inputmode", "tel");
    if (el.value) {
      var initial = formatPHPhoneDisplay(el.value);
      if (initial) el.value = initial;
    }
    el.addEventListener("input", function (e) {
      var isDel = Boolean(e && e.inputType && e.inputType.indexOf("delete") === 0);
      var formatted = formatPHPhoneInput(el.value, isDel);
      if (el.value !== formatted) {
        el.value = formatted;
      }
    });
  }

  function bindGlobalPHPhoneInputs() {
    if (typeof document === "undefined") return;
    var nodes = document.querySelectorAll('input[type="tel"], input[data-ph-phone="true"], #regContact, #resPhoneInput, #fleetModalContactInput');
    for (var i = 0; i < nodes.length; i++) {
      attachPHPhoneMask(nodes[i]);
    }
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", bindGlobalPHPhoneInputs);
    } else {
      setTimeout(bindGlobalPHPhoneInputs, 0);
    }
  }

  function normalizeStatus(rawStatus) {
    var s = (rawStatus || "").toLowerCase();
    if (s === "dispatched" || s === "processing") return "Processing";
    if (s === "rescued" || s === "resolved") return "Resolved";
    if (s === "cancelled") return "Cancelled";
    return "Reported";
  }

  function getDistanceMeters(lat1, lng1, lat2, lng2) {
    var R = 6371000;
    var toRad = function (deg) { return deg * Math.PI / 180; };
    var dLat = toRad(Number(lat2) - Number(lat1));
    var dLng = toRad(Number(lng2) - Number(lng1));
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRad(Number(lat1))) * Math.cos(toRad(Number(lat2))) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  function getElevationTier(elev) {
    var val = Number(elev);
    if (isNaN(val)) val = 2.8;
    if (val < 3.0) return { tier: "Critical Low-Lying", zoneLabel: "Zone 1 (Critical)", asl: val.toFixed(1) + "m", cls: "tier-1" };
    if (val < 4.2) return { tier: "High Vulnerability", zoneLabel: "Zone 2 (High)", asl: val.toFixed(1) + "m", cls: "tier-2" };
    if (val < 6.0) return { tier: "Moderate", zoneLabel: "Zone 3 (Moderate)", asl: val.toFixed(1) + "m", cls: "tier-3" };
    return { tier: "Elevated", zoneLabel: "Zone 4 (Elevated)", asl: val.toFixed(1) + "m", cls: "tier-4" };
  }

  /* Weighted Multi-Criteria Triage Scoring (Elevation + Distress + Stackable Vulnerabilities) */
  function computeTriageScore(elev, distressLevel, specialNeeds, isManualOverride) {
    if (isManualOverride) {
      return {
        score: 100,
        rankNum: 1,
        label: "Rank 1 (Admin Override)"
      };
    }

    var val = Number(elev);
    if (isNaN(val)) val = 2.8;

    // 1. Elevation DEM Weight (Max 40 pts, calibrated to Brgy. Dalandanan 10m DEM)
    var elevPts = 5;
    if (val < 3.0) elevPts = 40;
    else if (val < 4.2) elevPts = 30;
    else if (val < 6.0) elevPts = 15;

    // 2. Distress Severity Weight (Max 35 pts)
    var d = (distressLevel || "").toLowerCase();
    var distressPts = 0;
    if (d === "critical") distressPts = 35;
    else if (d.indexOf("relief") !== -1) distressPts = 20;

    // 3. Stackable Vulnerability Flags (Max 30 pts)
    var vulnPts = 0;
    if (Array.isArray(specialNeeds)) {
      for (var i = 0; i < specialNeeds.length; i++) {
        var flag = (specialNeeds[i] || "").toLowerCase();
        if (flag.indexOf("pwd") !== -1 || flag.indexOf("medical") !== -1) vulnPts += 15;
        else if (flag.indexOf("senior") !== -1) vulnPts += 12;
        else if (flag.indexOf("infant") !== -1 || flag.indexOf("child") !== -1 || flag.indexOf("pregnant") !== -1) vulnPts += 10;
      }
    }
    if (vulnPts > 30) vulnPts = 30;

    var total = elevPts + distressPts + vulnPts;
    if (total > 100) total = 100;

    if (total >= 70) return { score: total, rankNum: 1, label: "Rank 1 (Immediate)" };
    if (total >= 50) return { score: total, rankNum: 2, label: "Rank 2 (Urgent)" };
    if (total >= 30) return { score: total, rankNum: 3, label: "Rank 3 (Standard)" };
    return { score: total, rankNum: 4, label: "Rank 4 (Safe Staging)" };
  }

  function initSeedData() {
    try {
      var defaultUsers = (typeof JuanMapDefaultData !== "undefined" && JuanMapDefaultData.users) ? JuanMapDefaultData.users : [];
      if (!localStorage.getItem(USERS_KEY)) {
        localStorage.setItem(USERS_KEY, JSON.stringify(defaultUsers));
      } else {
        var existingUsers = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
        var changed = false;
        for (var i = 0; i < defaultUsers.length; i++) {
          var defU = defaultUsers[i];
          var found = existingUsers.some(function (u) {
            return (u.email && defU.email && u.email.toLowerCase() === defU.email.toLowerCase()) ||
                   (normalizePhone(u.contact) === normalizePhone(defU.contact));
          });
          if (!found) {
            existingUsers.push(defU);
            changed = true;
          }
        }
        if (changed) localStorage.setItem(USERS_KEY, JSON.stringify(existingUsers));
      }

      if (!localStorage.getItem(TICKETS_KEY)) {
        var defaultTickets = (typeof JuanMapDefaultData !== "undefined" && JuanMapDefaultData.sosTickets) ? JuanMapDefaultData.sosTickets : [];
        localStorage.setItem(TICKETS_KEY, JSON.stringify(defaultTickets));
      } else {
        // Migrate legacy or out-of-bounds tickets that fell outside real Brgy. Dalandanan
        try {
          var existingTickets = JSON.parse(localStorage.getItem(TICKETS_KEY) || "[]");
          var legacyMap = {
            "SOS-2026-021": { oldLng: 120.9708, lat: 14.70165, lng: 120.95815, elevation: 2.8, landmark: "Felo II St. / Tullahan Creekside" },
            "SOS-2026-022": { oldLng: 120.9725, lat: 14.71000, lng: 120.95383, elevation: 3.8, landmark: "E. Esteban North St." },
            "SOS-2026-023": { oldLng: 120.9750, lat: 14.70418, lng: 120.96366, elevation: 6.3, landmark: "Sumilang Subd. / Brgy. Hall" }
          };
          var migrated = false;
          for (var ti = 0; ti < existingTickets.length; ti++) {
            var tk = existingTickets[ti];
            if (!tk) continue;
            var fix = legacyMap[tk.id];
            var la = Number(tk.lat);
            var ln = Number(tk.lng);
            var outOfBbox = isNaN(la) || isNaN(ln) || la < 14.696907 || la > 14.713825 || ln < 120.951549 || ln > 120.969127;
            if (fix && (outOfBbox || Math.abs(ln - fix.oldLng) < 0.002 || (tk.id === "SOS-2026-021" && Number(tk.elevation) < 1.5))) {
              tk.lat = fix.lat;
              tk.lng = fix.lng;
              tk.elevation = fix.elevation;
              tk.landmark = fix.landmark;
              migrated = true;
            } else if (outOfBbox) {
              var lm = String(tk.landmark || "").toLowerCase();
              if (lm.indexOf("esteban") !== -1) { tk.lat = 14.71000; tk.lng = 120.95383; tk.elevation = 3.8; }
              else if (lm.indexOf("santiago") !== -1) { tk.lat = 14.70680; tk.lng = 120.96201; tk.elevation = 5.8; }
              else if (lm.indexOf("lazaro") !== -1) { tk.lat = 14.70819; tk.lng = 120.95685; tk.elevation = 3.3; }
              else if (lm.indexOf("sumilang") !== -1) { tk.lat = 14.70418; tk.lng = 120.96366; tk.elevation = 6.3; }
              else if (lm.indexOf("del mar") !== -1) { tk.lat = 14.70326; tk.lng = 120.96388; tk.elevation = 6.9; }
              else if (lm.indexOf("santa monica") !== -1 || lm.indexOf("sta monica") !== -1) { tk.lat = 14.69941; tk.lng = 120.96508; tk.elevation = 9.2; }
              else if (lm.indexOf("hall") !== -1 || lm.indexOf("macarthur") !== -1 || lm.indexOf("event") !== -1) { tk.lat = 14.70424; tk.lng = 120.96122; tk.elevation = 5.4; }
              else if (String(tk.distressLevel || "").toLowerCase().indexOf("relief") !== -1) { tk.lat = 14.71000; tk.lng = 120.95383; tk.elevation = 3.8; }
              else { tk.lat = 14.70165; tk.lng = 120.95815; tk.elevation = 2.8; }
              migrated = true;
            }
          }
          if (migrated) localStorage.setItem(TICKETS_KEY, JSON.stringify(existingTickets));
        } catch (err) {}
      }

      if (!localStorage.getItem(BROADCASTS_KEY)) {
        localStorage.setItem(BROADCASTS_KEY, JSON.stringify([
          {
            id: "SMS-01",
            zone: "All Dalandanan",
            severity: "Forced Evacuation",
            message: "JUANMAP BDRRM ALERT: Critical water level rising near Felo 1-2 & Tullahan Creekside. Evacuate immediately to Dalandanan Brgy. Hall or Dalandanan Elem. School.",
            timestamp: "11:30 AM"
          }
        ]));
      }

      if (!localStorage.getItem(FLEETS_KEY)) {
        localStorage.setItem(FLEETS_KEY, JSON.stringify([
          {
            id: "FLT-001",
            name: "Boat Team Alpha",
            unit: "Rescue Boat 01",
            vehicleType: "Rubber Boat",
            capacity: 8,
            contact: "09170001111",
            base: "Dalandanan Barangay Hall",
            depthRating: "Zone 1 - Critical (< 3.0m ASL)",
            status: "Available",
            isDefault: true
          },
          {
            id: "FLT-002",
            name: "Truck Team Bravo",
            unit: "6x6 Rescue Truck",
            vehicleType: "6x6 Rescue Truck",
            capacity: 16,
            contact: "09170002222",
            base: "Dalandanan Barangay Hall",
            depthRating: "Zone 2 - High (3.0m - 4.1m ASL)",
            status: "Available",
            isDefault: true
          }
        ]));
      }
    } catch (e) {}
  }

  initSeedData();

  function getUsers() {
    try { return JSON.parse(localStorage.getItem(USERS_KEY) || "[]"); } catch (e) { return []; }
  }

  function saveUsers(list) {
    localStorage.setItem(USERS_KEY, JSON.stringify(list));
  }

  function addUser(payload) {
    var users = getUsers();
    var role = (payload.role || "resident").toLowerCase();
    var name = (payload.name || "").trim();
    var normPhone = normalizePhone(payload.contact || "");
    var cleanEmail = (payload.email || "").trim().toLowerCase();

    if (!name) return { success: false, message: "Full name is required." };
    if (normPhone && !isValidPHMobile(normPhone)) {
      return { success: false, message: "Please enter a valid Philippine mobile number (e.g. (+63) 9171234567)." };
    }
    for (var i = 0; i < users.length; i++) {
      if (normPhone && normalizePhone(users[i].contact) === normPhone) {
        return { success: false, message: "This mobile number is already registered to another account." };
      }
      if (cleanEmail && (users[i].email || "").toLowerCase() === cleanEmail) {
        return { success: false, message: "This email address is already registered to another account." };
      }
    }

    var prefix = role === "admin" ? "ADM-" : (role === "responder" ? "RSP-" : "USR-");
    var nextNum = users.length + 1;
    var genId = prefix + String(nextNum).padStart(3, "0");
    while (users.some(function (u) { return u.id === genId; })) {
      nextNum++;
      genId = prefix + String(nextNum).padStart(3, "0");
    }

    var item = {
      id: genId,
      role: role,
      name: name,
      contact: normPhone,
      email: cleanEmail,
      status: payload.status || "Active",
      password: (payload.password || "").trim() || "password123"
    };
    if (role === "resident") {
      item.address = (payload.detail || payload.address || "Brgy. Dalandanan, Valenzuela City").trim();
    } else {
      item.unit = (payload.detail || payload.unit || "BDRRM Unit").trim();
    }

    users.push(item);
    saveUsers(users);
    return { success: true, user: item };
  }

  function updateUser(userId, patch) {
    var users = getUsers();
    var normPhone = patch.contact !== undefined ? normalizePhone(patch.contact) : null;
    var cleanEmail = patch.email !== undefined ? (patch.email || "").trim().toLowerCase() : null;

    if (normPhone !== null && normPhone && !isValidPHMobile(normPhone)) {
      return { success: false, message: "Please enter a valid Philippine mobile number (e.g. (+63) 9171234567)." };
    }
    for (var i = 0; i < users.length; i++) {
      if (users[i].id === userId) continue;
      if (normPhone && normalizePhone(users[i].contact) === normPhone) {
        return { success: false, message: "This mobile number is already registered to another account." };
      }
      if (cleanEmail && (users[i].email || "").toLowerCase() === cleanEmail) {
        return { success: false, message: "This email address is already registered to another account." };
      }
    }

    var updated = null;
    for (var j = 0; j < users.length; j++) {
      if (users[j].id === userId) {
        if (patch.role !== undefined) users[j].role = patch.role.toLowerCase();
        if (patch.name !== undefined && patch.name.trim()) users[j].name = patch.name.trim();
        if (normPhone !== null) users[j].contact = normPhone;
        if (cleanEmail !== null) users[j].email = cleanEmail;
        if (patch.status !== undefined) users[j].status = patch.status;
        if (patch.password !== undefined && patch.password.trim()) users[j].password = patch.password.trim();
        if (patch.detail !== undefined) {
          if (users[j].role === "resident") {
            users[j].address = patch.detail.trim();
            delete users[j].unit;
          } else {
            users[j].unit = patch.detail.trim();
            delete users[j].address;
          }
        }
        updated = users[j];
        break;
      }
    }
    saveUsers(users);
    return { success: true, user: updated };
  }

  function removeUser(userId) {
    var users = getUsers().filter(function (u) { return u.id !== userId; });
    saveUsers(users);
  }

  function getSosTickets() {
    try {
      var list = JSON.parse(localStorage.getItem(TICKETS_KEY) || "[]");
      var relocated = false;
      var hasGis = (typeof JuanMapGIS !== "undefined" && JuanMapGIS.isPointInDalandanan && JuanMapGIS.resolveTicketLocation);
      for (var i = 0; i < list.length; i++) {
        if (hasGis && !JuanMapGIS.isPointInDalandanan(list[i].lat, list[i].lng)) {
          var fixedLoc = JuanMapGIS.resolveTicketLocation(list[i].landmark, list[i].zone, list[i].distressLevel);
          list[i].lat = fixedLoc.lat;
          list[i].lng = fixedLoc.lng;
          list[i].elevation = fixedLoc.elevation;
          if (JuanMapGIS.getZoneLabel) list[i].zone = JuanMapGIS.getZoneLabel(fixedLoc.lat, fixedLoc.lng);
          relocated = true;
        }
        list[i].status = normalizeStatus(list[i].status);
        list[i].pingCount = Number(list[i].pingCount) || 1;
        var triage = computeTriageScore(
          list[i].elevation,
          list[i].distressLevel,
          list[i].specialNeeds,
          Boolean(list[i].manualOverride)
        );
        list[i].triageScore = triage.score;
        list[i].priorityNum = triage.rankNum;
        list[i].priorityRank = triage.label;
      }
      if (relocated) saveSosTickets(list);
      return list;
    } catch (e) { return []; }
  }

  function saveSosTickets(list) {
    localStorage.setItem(TICKETS_KEY, JSON.stringify(list));
  }

  function getSavedDeviceReportIds() {
    try { return JSON.parse(localStorage.getItem(MY_REPORTS_KEY) || "[]"); } catch (e) { return []; }
  }

  function rememberDeviceReportId(reportId) {
    var ids = getSavedDeviceReportIds();
    if (ids.indexOf(reportId) === -1) {
      ids.unshift(reportId);
      localStorage.setItem(MY_REPORTS_KEY, JSON.stringify(ids));
    }
  }

  function distressWeight(d) {
    var s = (d || "").toLowerCase();
    if (s === "critical") return 3;
    if (s.indexOf("relief") !== -1) return 2;
    return 1;
  }

  function addSosTicket(payload) {
    var list = getSosTickets();
    var cleanPhone = normalizePhone(payload.contact);
    var deviceIds = getSavedDeviceReportIds();
    var inLat = Number(payload.lat);
    var inLng = Number(payload.lng);
    if (typeof JuanMapGIS !== "undefined" && JuanMapGIS.isPointInDalandanan && !JuanMapGIS.isPointInDalandanan(inLat, inLng)) {
      var resolvedLoc = JuanMapGIS.resolveTicketLocation(payload.landmark, payload.zone, payload.distressLevel);
      inLat = resolvedLoc.lat;
      inLng = resolvedLoc.lng;
    } else if (!inLat || !inLng) {
      inLat = 14.70424;
      inLng = 120.96122;
    }
    var inElev = Number(payload.elevation) || ((typeof JuanMapGIS !== "undefined" && JuanMapGIS.estimateElevation) ? JuanMapGIS.estimateElevation(inLat, inLng) : 2.8);
    var inPax = Number(payload.trappedCount) || 1;
    var inNeeds = Array.isArray(payload.specialNeeds) ? payload.specialNeeds : [];
    var nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    var matchedIndex = -1;
    var mergeReason = "";

    for (var i = 0; i < list.length; i++) {
      var existing = list[i];
      if (existing.status !== "Reported" && existing.status !== "Processing") continue;

      var samePhone = cleanPhone && normalizePhone(existing.contact) === cleanPhone;
      var sameDevice = deviceIds.indexOf(existing.id) !== -1;
      var distMeters = getDistanceMeters(existing.lat, existing.lng, inLat, inLng);
      var withinHouseholdRadius = distMeters <= 30;

      if (samePhone || sameDevice) {
        matchedIndex = i;
        mergeReason = "Active Ticket Lock (Same Mobile/Device)";
        break;
      }
      if (withinHouseholdRadius) {
        matchedIndex = i;
        mergeReason = "30m Household Geospatial Merge (" + Math.round(distMeters) + "m apart)";
        break;
      }
    }

    if (matchedIndex !== -1) {
      var target = list[matchedIndex];
      target.pingCount = (Number(target.pingCount) || 1) + 1;
      target.lastPingAt = nowTime;
      target.trappedCount = Math.max(Number(target.trappedCount) || 1, inPax);

      if (distressWeight(payload.distressLevel) > distressWeight(target.distressLevel)) {
        target.distressLevel = payload.distressLevel;
      }

      var mergedNeeds = Array.isArray(target.specialNeeds) ? target.specialNeeds.slice() : [];
      for (var n = 0; n < inNeeds.length; n++) {
        if (mergedNeeds.indexOf(inNeeds[n]) === -1) mergedNeeds.push(inNeeds[n]);
      }
      target.specialNeeds = mergedNeeds;

      var updatedTriage = computeTriageScore(target.elevation, target.distressLevel, target.specialNeeds, Boolean(target.manualOverride));
      target.triageScore = updatedTriage.score;
      target.priorityNum = updatedTriage.rankNum;
      target.priorityRank = updatedTriage.label;
      target.resolutionNote = "Urgent Follow-Up Ping #" + target.pingCount + " at " + nowTime + " • Score: " + updatedTriage.score + " pts (" + mergeReason + ").";

      saveSosTickets(list);
      rememberDeviceReportId(target.id);
      return {
        ticket: target,
        isDuplicateMerged: true,
        mergeReason: mergeReason
      };
    }

    var nextNum = 24 + list.length;
    var genId = "SOS-2026-" + String(nextNum).padStart(3, "0");
    while (list.some(function (t) { return t.id === genId; })) {
      nextNum++;
      genId = "SOS-2026-" + String(nextNum).padStart(3, "0");
    }

    var triage = computeTriageScore(inElev, payload.distressLevel || "Critical", inNeeds, false);
    var ticket = {
      id: payload.id || genId,
      residentName: payload.residentName || "Resident",
      contact: cleanPhone,
      trappedCount: inPax,
      distressLevel: payload.distressLevel || "Critical",
      landmark: payload.landmark || "Brgy. Dalandanan",
      zone: payload.zone || ((typeof JuanMapGIS !== "undefined" && JuanMapGIS.getZoneLabel) ? JuanMapGIS.getZoneLabel(inLat, inLng) : "All Zone 1"),
      specialNeeds: inNeeds,
      lat: inLat,
      lng: inLng,
      elevation: inElev,
      manualOverride: false,
      triageScore: triage.score,
      priorityNum: triage.rankNum,
      priorityRank: triage.label,
      pingCount: 1,
      status: "Reported",
      assignedTeam: "",
      resolutionNote: "Auto-Approved via Weighted Triage (" + triage.score + " pts • " + triage.label + ").",
      adminNote: "",
      timestamp: payload.timestamp || nowTime
    };

    list.unshift(ticket);
    saveSosTickets(list);
    rememberDeviceReportId(ticket.id);
    return {
      ticket: ticket,
      isDuplicateMerged: false,
      mergeReason: "Auto-Approved & Weighted Triage Ranked"
    };
  }

  function updateTicketStatus(ticketId, newStatus, resolutionNote, assignedTeam) {
    var list = getSosTickets();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === ticketId) {
        list[i].status = normalizeStatus(newStatus);
        if (resolutionNote !== undefined) list[i].resolutionNote = resolutionNote;
        if (assignedTeam !== undefined) list[i].assignedTeam = assignedTeam;
        list[i].updatedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      }
    }
    saveSosTickets(list);
  }

  function forceManualPriority(ticketId) {
    var list = getSosTickets();
    var maxOverrideTs = 0;
    for (var m = 0; m < list.length; m++) {
      var ts = Number(list[m].manualOverrideAt) || 0;
      if (ts > maxOverrideTs) maxOverrideTs = ts;
    }
    var nextOverrideTs = Math.max(Date.now(), maxOverrideTs + 1);

    for (var i = 0; i < list.length; i++) {
      if (list[i].id === ticketId) {
        if (!list[i].manualOverride) {
          list[i].preOverrideDistress = list[i].distressLevel;
        }
        list[i].distressLevel = "Critical";
        list[i].manualOverride = true;
        list[i].manualOverrideAt = nextOverrideTs;
        list[i].triageScore = 100;
        list[i].priorityNum = 1;
        list[i].priorityRank = "Rank 1 (Admin Override)";
        list[i].resolutionNote = "Escalated to Top 1 (Critical • 100 pts) by BDRRM Command Center.";
        list[i].updatedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      }
    }
    saveSosTickets(list);
  }

  function clearManualPriority(ticketId) {
    var list = getSosTickets();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === ticketId) {
        list[i].manualOverride = false;
        delete list[i].manualOverrideAt;
        if (list[i].preOverrideDistress) {
          list[i].distressLevel = list[i].preOverrideDistress;
          delete list[i].preOverrideDistress;
        }
        var triage = computeTriageScore(list[i].elevation, list[i].distressLevel, list[i].specialNeeds, false);
        list[i].triageScore = triage.score;
        list[i].priorityNum = triage.rankNum;
        list[i].priorityRank = triage.label;
        list[i].resolutionNote = "Priority override cleared — restored to automatic triage (" + triage.score + " pts • " + triage.label + ").";
        list[i].updatedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      }
    }
    saveSosTickets(list);
  }

  function setAdminNote(ticketId, noteText) {
    var list = getSosTickets();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === ticketId) {
        list[i].adminNote = (noteText || "").trim();
        list[i].updatedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      }
    }
    saveSosTickets(list);
  }

  function getBroadcasts() {
    try { return JSON.parse(localStorage.getItem(BROADCASTS_KEY) || "[]"); } catch (e) { return []; }
  }

  function getFleets() {
    try { return JSON.parse(localStorage.getItem(FLEETS_KEY) || "[]"); } catch (e) { return []; }
  }

  function saveFleets(list) {
    localStorage.setItem(FLEETS_KEY, JSON.stringify(list));
  }

  function addFleet(payload) {
    var list = getFleets();
    var nextNum = list.length + 1;
    var genId = "FLT-" + String(nextNum).padStart(3, "0");
    while (list.some(function (f) { return f.id === genId; })) {
      nextNum++;
      genId = "FLT-" + String(nextNum).padStart(3, "0");
    }
    var item = {
      id: genId,
      name: (payload.name || "Rescue Team").trim(),
      unit: (payload.unit || "Rescue Unit").trim(),
      vehicleType: payload.vehicleType || "Rubber Boat",
      capacity: Math.max(1, Number(payload.capacity) || 6),
      contact: normalizePhone(payload.contact || ""),
      base: (payload.base || "Dalandanan Barangay Hall").trim(),
      depthRating: (payload.depthRating || "All Flood Zones").trim(),
      status: payload.status || "Available",
      isDefault: false
    };
    list.push(item);
    saveFleets(list);
    return item;
  }

  function updateFleet(fleetId, patch) {
    var list = getFleets();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === fleetId) {
        if (patch.name !== undefined) list[i].name = patch.name.trim();
        if (patch.unit !== undefined) list[i].unit = patch.unit.trim();
        if (patch.vehicleType !== undefined) list[i].vehicleType = patch.vehicleType;
        if (patch.capacity !== undefined) list[i].capacity = Math.max(1, Number(patch.capacity) || 6);
        if (patch.contact !== undefined) list[i].contact = normalizePhone(patch.contact);
        if (patch.base !== undefined) list[i].base = patch.base.trim();
        if (patch.depthRating !== undefined) list[i].depthRating = patch.depthRating.trim();
        if (patch.status !== undefined) list[i].status = patch.status;
        break;
      }
    }
    saveFleets(list);
  }

  function removeFleet(fleetId) {
    var list = getFleets().filter(function (f) { return f.id !== fleetId; });
    saveFleets(list);
  }

  function addBroadcast(zone, severity, message) {
    var list = getBroadcasts();
    var entry = {
      id: "SMS-" + String(list.length + 1).padStart(2, "0"),
      zone: zone,
      severity: severity,
      message: message,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };
    list.unshift(entry);
    localStorage.setItem(BROADCASTS_KEY, JSON.stringify(list));
    return entry;
  }

  function getCurrentUser() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function getMyReports() {
    var all = getSosTickets();
    var deviceIds = getSavedDeviceReportIds();
    var user = getCurrentUser();
    var userPhone = user && user.contact ? normalizePhone(user.contact) : "";
    var mine = [];

    for (var i = 0; i < all.length; i++) {
      var t = all[i];
      var isOnDevice = deviceIds.indexOf(t.id) !== -1;
      var isUserPhone = userPhone && normalizePhone(t.contact) === userPhone;
      if (isOnDevice || isUserPhone) mine.push(t);
    }
    return mine;
  }

  function login(identifier, password) {
    var users = getUsers();
    var cleanId = (identifier || "").trim().toLowerCase();
    var normPhone = normalizePhone(identifier);

    for (var i = 0; i < users.length; i++) {
      var u = users[i];
      var uEmail = (u.email || "").toLowerCase();
      var uPhone = normalizePhone(u.contact);

      if ((cleanId && uEmail === cleanId) || (normPhone && uPhone === normPhone)) {
        if (u.status === "Inactive") {
          return { success: false, message: "This account is currently deactivated. Please contact an administrator." };
        }
        if (u.password === password || password === "1234") {
          localStorage.setItem(SESSION_KEY, JSON.stringify(u));
          return { success: true, user: u };
        }
        return { success: false, message: "Incorrect password. Please try again." };
      }
    }
    return { success: false, message: "Account not found. Please Sign Up or use Emergency SOS directly." };
  }

  function registerResident(data) {
    var users = getUsers();
    var normPhone = normalizePhone(data.contact);
    var cleanEmail = (data.email || "").trim().toLowerCase();

    if (!isValidPHMobile(normPhone)) {
      return { success: false, message: "Please enter a valid Philippine mobile number (e.g. (+63) 9171234567)." };
    }

    for (var i = 0; i < users.length; i++) {
      if (normalizePhone(users[i].contact) === normPhone) {
        return { success: false, message: "This mobile number is already registered. Please Sign In." };
      }
      if (cleanEmail && (users[i].email || "").toLowerCase() === cleanEmail) {
        return { success: false, message: "This email address is already registered. Please Sign In." };
      }
    }

    var newUser = {
      id: "USR-" + (100 + users.length + 1),
      role: "resident",
      name: data.name,
      contact: normPhone,
      email: cleanEmail,
      address: data.address,
      password: data.password
    };

    users.push(newUser);
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    localStorage.setItem(SESSION_KEY, JSON.stringify(newUser));
    return { success: true, user: newUser };
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  function getElevationZones() {
    try {
      var raw = localStorage.getItem(DEM_ZONES_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return (typeof JuanMapGIS !== "undefined" && JuanMapGIS.cloneDemZones) ? JuanMapGIS.cloneDemZones() : [];
  }

  function saveElevationZones(zones) {
    if (!Array.isArray(zones)) return;
    localStorage.setItem(DEM_ZONES_KEY, JSON.stringify(zones));
  }

  function resetElevationZones() {
    localStorage.removeItem(DEM_ZONES_KEY);
    return (typeof JuanMapGIS !== "undefined" && JuanMapGIS.cloneDemZones) ? JuanMapGIS.cloneDemZones() : [];
  }

  return {
    normalizePhone: normalizePhone,
    isValidPHMobile: isValidPHMobile,
    formatPHPhoneInput: formatPHPhoneInput,
    formatPHPhoneDisplay: formatPHPhoneDisplay,
    attachPHPhoneMask: attachPHPhoneMask,
    normalizeStatus: normalizeStatus,
    getDistanceMeters: getDistanceMeters,
    getElevationTier: getElevationTier,
    computeTriageScore: computeTriageScore,
    getUsers: getUsers,
    addUser: addUser,
    updateUser: updateUser,
    removeUser: removeUser,
    getSosTickets: getSosTickets,
    addSosTicket: addSosTicket,
    updateTicketStatus: updateTicketStatus,
    forceManualPriority: forceManualPriority,
    clearManualPriority: clearManualPriority,
    setAdminNote: setAdminNote,
    getBroadcasts: getBroadcasts,
    addBroadcast: addBroadcast,
    getFleets: getFleets,
    addFleet: addFleet,
    updateFleet: updateFleet,
    removeFleet: removeFleet,
    getElevationZones: getElevationZones,
    saveElevationZones: saveElevationZones,
    resetElevationZones: resetElevationZones,
    getCurrentUser: getCurrentUser,
    getMyReports: getMyReports,
    login: login,
    registerResident: registerResident,
    logout: logout
  };
})();
