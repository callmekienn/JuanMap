/* assets/js/resident-layout.js */
var JuanMapLayout = (function () {
  function init(options) {
    var opts = options || {};
    var root = opts.rootPath || "";
    var activePage = opts.activePage || "";
    var currentUser = (typeof JuanMapStore !== "undefined" && JuanMapStore.getCurrentUser)
      ? JuanMapStore.getCurrentUser()
      : null;
    var isLoggedInResident = opts.isLoggedInResident === true || (currentUser && currentUser.role === "resident");

    var headerEl = document.getElementById("sharedTopHeader");
    if (headerEl) {
      var sosHtml = typeof opts.onSosClick === "function"
        ? '<button type="button" class="nav-sos-btn' + (activePage === "sos" ? " active" : "") + '" id="navSharedSosBtn">Emergency SOS</button>'
        : '<a href="' + (isLoggedInResident ? root + "residents/sos-portal.html" : root + "index.html?sos=1") + '" class="nav-sos-btn' + (activePage === "sos" ? " active" : "") + '">Emergency SOS</a>';

      var trackerHtml = typeof opts.onTrackerClick === "function"
        ? '<button type="button" class="' + (activePage === "tracker" ? "active" : "") + '" id="navSharedTrackerBtn">Track Ticket</button>'
        : '<a href="' + root + 'residents/ticket-tracker.html" class="' + (activePage === "tracker" ? "active" : "") + '">Track Ticket</a>';

      var hazardHtml = '<a href="' + root + 'residents/hazard-map.html" class="' + (activePage === "hazard" ? "active" : "") + '">Flood Hazard Map</a>';

      var authHtml = "";
      if (isLoggedInResident) {
        authHtml = '<a href="' + root + 'index.html" id="navSharedLogoutBtn">Sign Out</a>';
      } else {
        authHtml = typeof opts.onSignInClick === "function"
          ? '<button type="button" class="' + (activePage === "signin" ? "active" : "") + '" id="navSharedSignInBtn">Sign In</button>'
          : '<a href="' + root + 'index.html" class="' + (activePage === "signin" ? "active" : "") + '">Sign In</a>';
      }

      var subtitleText = opts.subtitle || (isLoggedInResident && currentUser && currentUser.name
        ? "Resident: " + currentUser.name
        : "Barangay Dalandanan DRRMO");

      headerEl.className = "top-header";
      headerEl.innerHTML =
        '<div class="brand-group">' +
        '  <div class="logo-circle">LOGO</div>' +
        '  <div class="brand-title">' +
        '    <h1>JUANMAP</h1>' +
        '    <small id="sharedHeaderSubtitle">' + subtitleText + '</small>' +
        '  </div>' +
        '</div>' +
        '<nav class="header-nav">' +
        sosHtml +
        trackerHtml +
        hazardHtml +
        authHtml +
        '</nav>';

      var sosBtn = document.getElementById("navSharedSosBtn");
      if (sosBtn && typeof opts.onSosClick === "function") sosBtn.onclick = opts.onSosClick;

      var trackerBtn = document.getElementById("navSharedTrackerBtn");
      if (trackerBtn && typeof opts.onTrackerClick === "function") trackerBtn.onclick = opts.onTrackerClick;

      var signInBtn = document.getElementById("navSharedSignInBtn");
      if (signInBtn && typeof opts.onSignInClick === "function") signInBtn.onclick = opts.onSignInClick;

      var logoutBtn = document.getElementById("navSharedLogoutBtn");
      if (logoutBtn) {
        logoutBtn.onclick = function () {
          if (typeof JuanMapStore !== "undefined" && JuanMapStore.logout) JuanMapStore.logout();
        };
      }
    }

    var bgMapEl = document.getElementById("bgMap");
    if (bgMapEl && typeof L !== "undefined") {
      var bgMap = L.map("bgMap", {
        zoomControl: false,
        attributionControl: false,
        dragging: false,
        scrollWheelZoom: false
      }).setView([14.6972, 120.9735], 15);

      var osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19
      }).addTo(bgMap);

      osmLayer.on("tileerror", function () {
        L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
          maxZoom: 19
        }).addTo(bgMap);
      });

      window.addEventListener("load", function () { bgMap.invalidateSize(); });
      window.addEventListener("resize", function () {
        bgMap.invalidateSize();
        bgMap.setView([14.6972, 120.9735], 15);
      });

      return bgMap;
    }

    return null;
  }

  function setNavActive(activeKey) {
    var nav = document.querySelector(".header-nav");
    if (!nav) return;
    var items = nav.querySelectorAll("a, button");
    for (var i = 0; i < items.length; i++) items[i].classList.remove("active");
    if (activeKey === "sos") {
      var sos = document.getElementById("navSharedSosBtn");
      if (sos) sos.classList.add("active");
    } else if (activeKey === "tracker") {
      var trk = document.getElementById("navSharedTrackerBtn");
      if (trk) trk.classList.add("active");
    } else if (activeKey === "signin") {
      var si = document.getElementById("navSharedSignInBtn");
      if (si) si.classList.add("active");
    }
  }

  return { init: init, setNavActive: setNavActive };
})();
