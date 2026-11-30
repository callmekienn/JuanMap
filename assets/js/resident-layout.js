/* assets/js/resident-layout.js
 * Shared header bar and background map helper for legacy/shared Resident Portal pages.
 * Builds the top navigation links (Emergency SOS, My Reports, Flood Hazard Map, Sign Out)
 * and optionally draws a faded Barangay Dalandanan map in the background.
 */
var JuanMapLayout = (function () {
  function init(options) {
    var opts = options || {};
    var root = opts.rootPath || "";
    var activePage = opts.activePage || ""; // "signin", "sos", "reports", "hazard"
    var currentUser = (typeof JuanMapStore !== "undefined" && JuanMapStore.getCurrentUser)
      ? JuanMapStore.getCurrentUser()
      : null;
    var isLoggedInResident = opts.isLoggedInResident === true || (currentUser && currentUser.role === "resident");

    var headerEl = document.getElementById("sharedTopHeader");
    if (headerEl) {
      var sosHtml = typeof opts.onSosClick === "function"
        ? '<button type="button" class="nav-sos-btn' + (activePage === "sos" ? " active" : "") + '" id="navSharedSosBtn">Emergency SOS</button>'
        : '<a href="' + (isLoggedInResident ? root + "residents/sos-portal.html" : root + "index.html?sos=1") + '" class="nav-sos-btn' + (activePage === "sos" ? " active" : "") + '">Emergency SOS</a>';

      var reportsHtml = typeof opts.onReportsClick === "function"
        ? '<button type="button" class="' + (activePage === "reports" ? "active" : "") + '" id="navSharedReportsBtn">My Reports</button>'
        : '<a href="' + root + 'residents/my-reports.html" class="' + (activePage === "reports" ? "active" : "") + '">My Reports</a>';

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
        reportsHtml +
        hazardHtml +
        authHtml +
        '</nav>';

      var sosBtn = document.getElementById("navSharedSosBtn");
      if (sosBtn && typeof opts.onSosClick === "function") sosBtn.onclick = opts.onSosClick;

      var reportsBtn = document.getElementById("navSharedReportsBtn");
      if (reportsBtn && typeof opts.onReportsClick === "function") reportsBtn.onclick = opts.onReportsClick;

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
      var bgMap;
      if (typeof JuanMapGIS !== "undefined") {
        bgMap = JuanMapGIS.createDalandananMap("bgMap", {
          zoomControl: false,
          attributionControl: false,
          interactive: false,
          showBoundaryBadge: false,
          maskOpacity: 0.35
        }).map;
      } else {
        bgMap = L.map("bgMap", {
          zoomControl: false,
          attributionControl: false,
          dragging: false,
          scrollWheelZoom: false
        }).setView([14.7049, 120.9612], 15);

        var osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19
        }).addTo(bgMap);

        osmLayer.on("tileerror", function () {
          L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
            maxZoom: 19
          }).addTo(bgMap);
        });
      }

      window.addEventListener("load", function () { bgMap.invalidateSize(); });
      window.addEventListener("resize", function () {
        bgMap.invalidateSize();
        if (typeof JuanMapGIS !== "undefined") JuanMapGIS.fitDalandanan(bgMap, [18, 18]);
        else bgMap.setView([14.7049, 120.9612], 15);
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
    } else if (activeKey === "reports") {
      var rep = document.getElementById("navSharedReportsBtn");
      if (rep) rep.classList.add("active");
    } else if (activeKey === "signin") {
      var si = document.getElementById("navSharedSignInBtn");
      if (si) si.classList.add("active");
    }
  }

  return { init: init, setNavActive: setNavActive };
})();
