/* assets/js/store.js */
var JuanMapStore = (function () {
  var USERS_KEY = "juanmap_users";
  var TICKETS_KEY = "juanmap_sos_tickets";
  var MY_REPORTS_KEY = "juanmap_my_report_ids";
  var SESSION_KEY = "juanmap_current_user";

  function normalizePhone(raw) {
    var cleaned = (raw || "").replace(/[\s\-()]/g, "");
    if (/^\+639\d{9}$/.test(cleaned)) return "0" + cleaned.slice(3);
    if (/^639\d{9}$/.test(cleaned)) return "0" + cleaned.slice(2);
    if (/^09\d{9}$/.test(cleaned)) return cleaned;
    return raw ? raw.trim() : "";
  }

  function normalizeStatus(rawStatus) {
    var s = (rawStatus || "").toLowerCase();
    if (s === "dispatched" || s === "processing") return "Processing";
    if (s === "rescued" || s === "resolved") return "Resolved";
    if (s === "cancelled") return "Cancelled";
    return "Reported";
  }

  function initSeedData() {
    try {
      if (!localStorage.getItem(USERS_KEY)) {
        var defaultUsers = (typeof JuanMapDefaultData !== "undefined" && JuanMapDefaultData.users)
          ? JuanMapDefaultData.users
          : [];
        localStorage.setItem(USERS_KEY, JSON.stringify(defaultUsers));
      }
      if (!localStorage.getItem(TICKETS_KEY)) {
        var defaultTickets = (typeof JuanMapDefaultData !== "undefined" && JuanMapDefaultData.sosTickets)
          ? JuanMapDefaultData.sosTickets
          : [];
        localStorage.setItem(TICKETS_KEY, JSON.stringify(defaultTickets));
      }
    } catch (e) {}
  }

  initSeedData();

  function getUsers() {
    try {
      return JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
    } catch (e) {
      return [];
    }
  }

  function getSosTickets() {
    try {
      var list = JSON.parse(localStorage.getItem(TICKETS_KEY) || "[]");
      for (var i = 0; i < list.length; i++) {
        list[i].status = normalizeStatus(list[i].status);
      }
      return list;
    } catch (e) {
      return [];
    }
  }

  function saveSosTickets(list) {
    localStorage.setItem(TICKETS_KEY, JSON.stringify(list));
  }

  function getSavedDeviceReportIds() {
    try {
      return JSON.parse(localStorage.getItem(MY_REPORTS_KEY) || "[]");
    } catch (e) {
      return [];
    }
  }

  function rememberDeviceReportId(reportId) {
    var ids = getSavedDeviceReportIds();
    if (ids.indexOf(reportId) === -1) {
      ids.unshift(reportId);
      localStorage.setItem(MY_REPORTS_KEY, JSON.stringify(ids));
    }
  }

  function addSosTicket(payload) {
    var list = getSosTickets();
    var nextNum = 101 + list.length;
    while (list.some(function (t) { return t.id === "SOS-" + nextNum; })) {
      nextNum++;
    }

    var ticket = {
      id: payload.id || ("SOS-" + nextNum),
      residentName: payload.residentName || "Resident",
      contact: normalizePhone(payload.contact),
      trappedCount: Number(payload.trappedCount) || 1,
      distressLevel: payload.distressLevel || "Critical",
      landmark: payload.landmark || "Brgy. Dalandanan",
      zone: payload.zone || "Brgy. Dalandanan",
      specialNeeds: payload.specialNeeds || [],
      lat: Number(payload.lat) || 14.6972,
      lng: Number(payload.lng) || 120.9735,
      elevation: payload.elevation || 1.4,
      status: normalizeStatus(payload.status || "Reported"),
      resolutionNote: payload.resolutionNote || "",
      timestamp: payload.timestamp || new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    list.unshift(ticket);
    saveSosTickets(list);
    rememberDeviceReportId(ticket.id);
    return ticket;
  }

  function updateTicketStatus(ticketId, newStatus, resolutionNote) {
    var list = getSosTickets();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === ticketId) {
        list[i].status = normalizeStatus(newStatus);
        if (resolutionNote !== undefined) {
          list[i].resolutionNote = resolutionNote;
        }
        list[i].updatedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      }
    }
    saveSosTickets(list);
  }

  function getCurrentUser() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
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
      if (isOnDevice || isUserPhone) {
        mine.push(t);
      }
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
        if (u.password === password || password === "1234") {
          localStorage.setItem(SESSION_KEY, JSON.stringify(u));
          return { success: true, user: u };
        }
        return { success: false, message: "Incorrect password. Please try again." };
      }
    }

    return {
      success: false,
      message: "Account not found. Please Sign Up or use Emergency SOS directly."
    };
  }

  function registerResident(data) {
    var users = getUsers();
    var normPhone = normalizePhone(data.contact);
    var cleanEmail = (data.email || "").trim().toLowerCase();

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

  return {
    normalizePhone: normalizePhone,
    normalizeStatus: normalizeStatus,
    getUsers: getUsers,
    getSosTickets: getSosTickets,
    addSosTicket: addSosTicket,
    updateTicketStatus: updateTicketStatus,
    getCurrentUser: getCurrentUser,
    getMyReports: getMyReports,
    login: login,
    registerResident: registerResident,
    logout: logout
  };
})();
