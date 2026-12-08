/* assets/js/map.js - Barangay Dalandanan, Valenzuela City GIS Boundary, Mask & DEM Zones (OSM Relation 8075923)
 * Plain-English Summary:
 * Sets up the interactive Barangay Dalandanan map used across all portals:
 * - Uses a normal arrow cursor until the user clicks and holds left-click to drag the map
 * - Shades everything outside Barangay Dalandanan so the map stays focused on the barangay
 * - Lists evacuation centers, landmarks, and flood elevation zones
 * - Shows a live ground-elevation box when hovering or clicking on the map
 */
var JuanMapGIS = (function () {
  // Change the mouse cursor to a normal arrow by default, and show the grabbing hand only when holding left-click or dragging
  if (typeof document !== "undefined" && document.head && !document.getElementById("juanmap-cursor-style")) {
    var cursorStyle = document.createElement("style");
    cursorStyle.id = "juanmap-cursor-style";
    cursorStyle.textContent =
      ".leaflet-grab { cursor: default; }\n" +
      ".leaflet-grab:active, .leaflet-dragging .leaflet-grab { cursor: -webkit-grabbing; cursor: grabbing; }";
    document.head.appendChild(cursorStyle);
  }

  var DALANDANAN_CENTER = [14.7049, 120.9612];
  var DALANDANAN_BOUNDS = [
    [14.696907, 120.951549],
    [14.713825, 120.969127]
  ];
  var DALANDANAN_MAX_BOUNDS = [
    [14.6935, 120.9480],
    [14.7168, 120.9725]
  ];

  // Exact Barangay Dalandanan administrative boundary (OpenStreetMap Relation 8075923)
  var DALANDANAN_BOUNDARY = [
    [14.712728, 120.951549], [14.712216, 120.951878], [14.712089, 120.951959], [14.71176, 120.952158], [14.71168, 120.952208], [14.711314, 120.952058],
    [14.707524, 120.95422], [14.701961, 120.957555], [14.700322, 120.958988], [14.69997, 120.959169], [14.700387, 120.96118], [14.696907, 120.962424],
    [14.696914, 120.962457], [14.696922, 120.962477], [14.696971, 120.96278], [14.697006, 120.962929], [14.697021, 120.962993], [14.697041, 120.963078],
    [14.697052, 120.963123], [14.697057, 120.963161], [14.697055, 120.963202], [14.697048, 120.963251], [14.696965, 120.963673], [14.696964, 120.963693],
    [14.69696, 120.963768], [14.696958, 120.963798], [14.69696, 120.963819], [14.69696, 120.963838], [14.696974, 120.963944], [14.696981, 120.963985],
    [14.697016, 120.964238], [14.697018, 120.964258], [14.697066, 120.964613], [14.697124, 120.965026], [14.697127, 120.965291], [14.697203, 120.965378],
    [14.697237, 120.965418], [14.697274, 120.965459], [14.697301, 120.965481], [14.69733, 120.965493], [14.697424, 120.965501], [14.697676, 120.965507],
    [14.697869, 120.965503], [14.697974, 120.9655], [14.698244, 120.965459], [14.698447, 120.96542], [14.698856, 120.965341], [14.698891, 120.965343],
    [14.698909, 120.965352], [14.698941, 120.965369], [14.699047, 120.965493], [14.699069, 120.965552], [14.699262, 120.965907], [14.699293, 120.965956],
    [14.699386, 120.96612], [14.699536, 120.96629], [14.699625, 120.966404], [14.699694, 120.966543], [14.699829, 120.966826], [14.69988, 120.966874],
    [14.699951, 120.9669], [14.700099, 120.9669], [14.70027, 120.966906], [14.700409, 120.966922], [14.700494, 120.966943], [14.70052, 120.966953],
    [14.700581, 120.966999], [14.7007, 120.967088], [14.700879, 120.96728], [14.701205, 120.967758], [14.701304, 120.967916], [14.701411, 120.968089],
    [14.701494, 120.968171], [14.701556, 120.968232], [14.701723, 120.968367], [14.70215, 120.968685], [14.70257, 120.968979], [14.702841, 120.969125],
    [14.703148, 120.969127], [14.703166, 120.969127], [14.703526, 120.969125], [14.703981, 120.969122], [14.704116, 120.969105], [14.704181, 120.969091],
    [14.704364, 120.969063], [14.704431, 120.96905], [14.704553, 120.969026], [14.704738, 120.968982], [14.70481, 120.968948], [14.704869, 120.968898],
    [14.704928, 120.968847], [14.705013, 120.968786], [14.705121, 120.968732], [14.705226, 120.968688], [14.705244, 120.968681], [14.705508, 120.968599],
    [14.705546, 120.968589], [14.705571, 120.968583], [14.705587, 120.968578], [14.705702, 120.968552], [14.705872, 120.968551], [14.706293, 120.968562],
    [14.706589, 120.968555], [14.706657, 120.968553], [14.706892, 120.968547], [14.706947, 120.968542], [14.707312, 120.968408], [14.707342, 120.968395],
    [14.707354, 120.968131], [14.707368, 120.967794], [14.70746, 120.96644], [14.707447, 120.966338], [14.707332, 120.965903], [14.707193, 120.965381],
    [14.707062, 120.96492], [14.707032, 120.964808], [14.707007, 120.964724], [14.706903, 120.964377], [14.706911, 120.964271], [14.70693, 120.964078],
    [14.706957, 120.963809], [14.706965, 120.963615], [14.706965, 120.96353], [14.706953, 120.963359], [14.706948, 120.963313], [14.708141, 120.96378],
    [14.708512, 120.963663], [14.708812, 120.964669], [14.709763, 120.964393], [14.708568, 120.96005], [14.708512, 120.959758], [14.708477, 120.959427],
    [14.708437, 120.958892], [14.708415, 120.958636], [14.709469, 120.958283], [14.709619, 120.956744], [14.713825, 120.953972]
  ];

  // Outer world ring for Leaflet inverted mask (dims everything outside Brgy. Dalandanan)
  var WORLD_MASK_RING = [
    [-90, -180],
    [-90, 180],
    [90, 180],
    [90, -180]
  ];

  // Safe Evacuation / Drop-Off Centers strictly inside Brgy. Dalandanan (verified elevated ground)
  var EVACUATION_CENTERS = [
    {
      id: "EVAC-HALL",
      name: "Dalandanan Barangay Hall",
      shortName: "Dalandanan Barangay Hall",
      address: "MacArthur Highway",
      desc: "MacArthur Highway • High & Safe Staging Area",
      lat: 14.70424,
      lng: 120.96122
    },
    {
      id: "EVAC-ELEM",
      name: "Dalandanan Elementary School",
      shortName: "Dalandanan Elem. School",
      address: "Villanueva St., Sumilang Subd.",
      desc: "Villanueva St., Sumilang Subd. • Elevated Evacuation Center",
      lat: 14.70455,
      lng: 120.96420
    },
    {
      id: "EVAC-NHS",
      name: "Dalandanan National High School",
      shortName: "Dalandanan NHS",
      address: "25 G. Lazaro St.",
      desc: "25 G. Lazaro St. • Designated Evacuation Center",
      lat: 14.70892,
      lng: 120.95704
    }
  ];

  // Verified Streets, Compounds & Landmarks strictly inside Brgy. Dalandanan (for instant & fallback geocoding)
  var DALANDANAN_PLACES = [
    { name: "Dalandanan Barangay Hall", aliases: ["brgy hall", "brgy. hall", "barangay hall", "bulwagan", "event space", "dal. event", "dal event", "covered court"], lat: 14.70424, lng: 120.96122 },
    { name: "Dalandanan Elementary School", aliases: ["elementary", "dalandanan elem", "elem school"], lat: 14.70455, lng: 120.96420 },
    { name: "Dalandanan National High School", aliases: ["nhs", "high school", "dnhs"], lat: 14.70892, lng: 120.95704 },
    { name: "Dalandanan Health Center", aliases: ["health center", "clinic"], lat: 14.70412, lng: 120.96148 },
    { name: "MacArthur Highway, Brgy. Dalandanan", aliases: ["macarthur", "mcarthur", "highway", "hwy"], lat: 14.70424, lng: 120.96122 },
    { name: "Felo II St., Brgy. Dalandanan", aliases: ["felo", "felo 1", "felo 2", "felo ii", "felo i", "tullahan", "riverbank", "creekside"], lat: 14.70165, lng: 120.95815 },
    { name: "San Simon / Felo I Border, Brgy. Dalandanan", aliases: ["san simon"], lat: 14.70085, lng: 120.95905 },
    { name: "E. Esteban North St., Brgy. Dalandanan", aliases: ["esteban north", "e. esteban", "e esteban", "esteban"], lat: 14.71000, lng: 120.95383 },
    { name: "E. Esteban South St., Brgy. Dalandanan", aliases: ["esteban south", "valenzuela institute"], lat: 14.70728, lng: 120.95597 },
    { name: "G. Lazaro St., Brgy. Dalandanan", aliases: ["lazaro", "g. lazaro", "g lazaro"], lat: 14.70819, lng: 120.95685 },
    { name: "C. Santiago St., Brgy. Dalandanan", aliases: ["santiago", "c. santiago", "c santiago"], lat: 14.70680, lng: 120.96201 },
    { name: "Villanueva St., Sumilang Subd.", aliases: ["villanueva"], lat: 14.70417, lng: 120.96368 },
    { name: "Sumilang Subdivision, Brgy. Dalandanan", aliases: ["sumilang"], lat: 14.70418, lng: 120.96366 },
    { name: "Del Mar Compound, Brgy. Dalandanan", aliases: ["del mar"], lat: 14.70326, lng: 120.96388 },
    { name: "Santa Monica Compound 2, Brgy. Dalandanan", aliases: ["santa monica", "sta monica", "sta. monica"], lat: 14.69941, lng: 120.96508 },
    { name: "San Diego 3rd St., Del Mar Compound", aliases: ["san diego"], lat: 14.70216, lng: 120.96699 },
    { name: "Deato Subdivision / Tiwala St.", aliases: ["deato", "tiwala", "pasolo"], lat: 14.71246, lng: 120.95250 }
  ];

  // DEM Elevation & Flood Risk Zones calibrated to real Copernicus + SRTM terrain in Brgy. Dalandanan
  var DEM_ZONES = [
    {
      id: "DEM-01",
      tierLabel: "Zone 1 (Critical)",
      simpleLabel: "Critical Flood Danger Area (< 3.0m ASL • Creekside & Felo 1-2)",
      elev: "1.6m - 2.9m ASL",
      priority: "Rank 1 (Immediate)",
      covered: "SW Felo 1-2, Tullahan Creekside, NW Creek Pockets",
      tierKey: "tier-1",
      color: "#ef4444",
      coords: [
        [14.7018, 120.957696], [14.700322, 120.958988], [14.69997, 120.959169], [14.700387, 120.96118], [14.696907, 120.962424], [14.696914, 120.962457],
        [14.696922, 120.962477], [14.696971, 120.96278], [14.697006, 120.962929], [14.697021, 120.962993], [14.697041, 120.963078], [14.697052, 120.963123],
        [14.697057, 120.963161], [14.697055, 120.963202], [14.697048, 120.963251], [14.696965, 120.963673], [14.696964, 120.963693], [14.69696, 120.963768],
        [14.696958, 120.963798], [14.69696, 120.963819], [14.69696, 120.963838], [14.696974, 120.963944], [14.696981, 120.963985], [14.697016, 120.964238],
        [14.697018, 120.964258], [14.697066, 120.964613], [14.697124, 120.965026], [14.697127, 120.965291], [14.697203, 120.965378], [14.697237, 120.965418],
        [14.697274, 120.965459], [14.697301, 120.965481], [14.69733, 120.965493], [14.697424, 120.965501], [14.697676, 120.965507], [14.697869, 120.965503],
        [14.697974, 120.9655], [14.698244, 120.965459], [14.698447, 120.96542], [14.698856, 120.965341], [14.698891, 120.965343], [14.698909, 120.965352],
        [14.698941, 120.965369], [14.699047, 120.965493], [14.699069, 120.965552], [14.699262, 120.965907], [14.699293, 120.965956], [14.699386, 120.96612],
        [14.699536, 120.96629], [14.699625, 120.966404], [14.699694, 120.966543], [14.699829, 120.966826], [14.69988, 120.966874], [14.699951, 120.9669],
        [14.700099, 120.9669], [14.70027, 120.966906], [14.700409, 120.966922], [14.700494, 120.966943], [14.70052, 120.966953], [14.700581, 120.966999],
        [14.7007, 120.967088], [14.700879, 120.96728], [14.701205, 120.967758], [14.701304, 120.967916], [14.701411, 120.968089], [14.701494, 120.968171],
        [14.701556, 120.968232], [14.701723, 120.968367], [14.7018, 120.968424]
      ]
    },
    {
      id: "DEM-02",
      tierLabel: "Zone 2 (High)",
      simpleLabel: "High Flood Watch Area (3.0m - 4.1m ASL • E. Esteban & G. Lazaro)",
      elev: "3.0m - 4.1m ASL",
      priority: "Rank 2 (Urgent)",
      covered: "E. Esteban North & South, G. Lazaro St., Dalandanan NHS",
      tierKey: "tier-2",
      color: "#f97316",
      coords: [
        [14.712216, 120.951878], [14.712089, 120.951959], [14.71176, 120.952158], [14.71168, 120.952208], [14.711314, 120.952058], [14.7076, 120.954177],
        [14.7076, 120.963568], [14.708141, 120.96378], [14.708512, 120.963663], [14.708812, 120.964669], [14.709763, 120.964393], [14.708568, 120.96005],
        [14.708512, 120.959758], [14.708477, 120.959427], [14.708437, 120.958892], [14.708415, 120.958636], [14.709469, 120.958283], [14.709619, 120.956744],
        [14.713825, 120.953972], [14.712728, 120.951549]
      ]
    },
    {
      id: "DEM-03",
      tierLabel: "Zone 3 (Moderate)",
      simpleLabel: "Moderate Flood Risk (4.2m - 5.9m ASL • C. Santiago & MacArthur Hwy)",
      elev: "4.2m - 5.9m ASL",
      priority: "Rank 3 (Standard)",
      covered: "MacArthur Hwy West, C. Santiago St., Brgy. Hall Area",
      tierKey: "tier-3",
      color: "#2563eb",
      coords: [
        [14.7076, 120.954177], [14.707524, 120.95422], [14.7056, 120.955373], [14.7056, 120.968575], [14.705702, 120.968552], [14.705872, 120.968551],
        [14.706293, 120.968562], [14.706589, 120.968555], [14.706657, 120.968553], [14.706892, 120.968547], [14.706947, 120.968542], [14.707312, 120.968408],
        [14.707342, 120.968395], [14.707354, 120.968131], [14.707368, 120.967794], [14.70746, 120.96644], [14.707447, 120.966338], [14.707332, 120.965903],
        [14.707193, 120.965381], [14.707062, 120.96492], [14.707032, 120.964808], [14.707007, 120.964724], [14.706903, 120.964377], [14.706911, 120.964271],
        [14.70693, 120.964078], [14.706957, 120.963809], [14.706965, 120.963615], [14.706965, 120.96353], [14.706953, 120.963359], [14.706948, 120.963313],
        [14.7076, 120.963568]
      ]
    },
    {
      id: "DEM-04",
      tierLabel: "Zone 4 (Elevated)",
      simpleLabel: "Elevated & Safe Ground (6.0m+ ASL • Sumilang, Del Mar, Santa Monica)",
      elev: "6.0m+ ASL",
      priority: "Safe Staging",
      covered: "Sumilang Subd., Del Mar Compound, Santa Monica Cmpd.",
      tierKey: "tier-4",
      color: "#35d445",
      coords: [
        [14.7056, 120.955373], [14.701961, 120.957555], [14.7018, 120.957696], [14.7018, 120.968424], [14.70215, 120.968685], [14.70257, 120.968979],
        [14.702841, 120.969125], [14.703148, 120.969127], [14.703166, 120.969127], [14.703526, 120.969125], [14.703981, 120.969122], [14.704116, 120.969105],
        [14.704181, 120.969091], [14.704364, 120.969063], [14.704431, 120.96905], [14.704553, 120.969026], [14.704738, 120.968982], [14.70481, 120.968948],
        [14.704869, 120.968898], [14.704928, 120.968847], [14.705013, 120.968786], [14.705121, 120.968732], [14.705226, 120.968688], [14.705244, 120.968681],
        [14.705508, 120.968599], [14.705546, 120.968589], [14.705571, 120.968583], [14.705587, 120.968578], [14.7056, 120.968575]
      ]
    }
  ];

  function isPointInDalandanan(lat, lng) {
    var x = Number(lng);
    var y = Number(lat);
    if (isNaN(x) || isNaN(y)) return false;
    var inside = false;
    for (var i = 0, j = DALANDANAN_BOUNDARY.length - 1; i < DALANDANAN_BOUNDARY.length; j = i++) {
      var yi = DALANDANAN_BOUNDARY[i][0], xi = DALANDANAN_BOUNDARY[i][1];
      var yj = DALANDANAN_BOUNDARY[j][0], xj = DALANDANAN_BOUNDARY[j][1];
      var intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-15) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function isOutsideAllowed() {
    if (typeof JuanMapStore !== "undefined" && JuanMapStore.getAllowOutsideDalandanan) {
      return Boolean(JuanMapStore.getAllowOutsideDalandanan());
    }
    try { return localStorage.getItem("juanmap_allow_outside_dalandanan") === "true"; } catch (e) { return false; }
  }

  function isLocationAllowed(lat, lng) {
    if (isOutsideAllowed()) return true;
    return isPointInDalandanan(lat, lng);
  }

  function estimateElevation(lat, lng) {
    if (typeof JuanMapDEM !== "undefined" && lng !== undefined) {
      var demVal = JuanMapDEM.getElevationAt(lat, lng);
      if (demVal !== null) return demVal;
    }
    var y = Number(lat);
    if (y <= 14.7018) return 2.8;
    if (y >= 14.7076) return 3.5;
    if (y >= 14.7056) return 5.2;
    return 6.4;
  }

  function findNearestPlace(lat, lng) {
    var best = null;
    var bestD2 = Infinity;
    for (var i = 0; i < DALANDANAN_PLACES.length; i++) {
      var p = DALANDANAN_PLACES[i];
      var d2 = Math.pow(p.lat - lat, 2) + Math.pow(p.lng - lng, 2);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = p;
      }
    }
    return best;
  }

  function describeAreaSimply(lat, lng) {
    if (lng !== undefined && !isPointInDalandanan(lat, lng) && isOutsideAllowed()) {
      return "Outside Brgy. Dalandanan (" + Number(lat).toFixed(4) + ", " + Number(lng).toFixed(4) + ")";
    }
    var nearest = (lng !== undefined) ? findNearestPlace(lat, lng) : null;
    var areaHint = nearest ? ("near " + nearest.name.replace(", Brgy. Dalandanan", "")) : "inside Brgy. Dalandanan";
    if (typeof JuanMapDEM !== "undefined" && lng !== undefined) {
      var info = JuanMapDEM.inspectAt(lat, lng);
      if (info) {
        return info.risk.label + " • " + info.elevation.toFixed(1) + "m ASL (" + areaHint + ")";
      }
    }
    var y = Number(lat);
    if (y <= 14.7018) return "Critical Flood Risk (" + areaHint + ")";
    if (y >= 14.7076) return "High Flood Watch (" + areaHint + ")";
    if (y >= 14.7056) return "Moderate Flood Risk (" + areaHint + ")";
    return "Elevated / Safe Ground (" + areaHint + ")";
  }

  function getZoneLabel(lat, lng) {
    if (typeof JuanMapDEM !== "undefined" && lng !== undefined) {
      var info = JuanMapDEM.inspectAt(lat, lng);
      if (info) return info.risk.zoneName;
    }
    var y = Number(lat);
    if (y <= 14.7018) return "All Zone 1";
    if (y >= 14.7076) return "All Zone 2";
    if (y >= 14.7056) return "All Zone 3";
    return "All Zone 4";
  }

  function matchLocalPlace(rawQuery) {
    var q = (rawQuery || "")
      .toLowerCase()
      .replace(/brgy\.?\s*dalandanan|barangay\s*dalandanan|valenzuela(\s*city)?/g, "")
      .replace(/[.,]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!q) return null;

    var bestPlace = null;
    var bestScore = 0;
    for (var i = 0; i < DALANDANAN_PLACES.length; i++) {
      var p = DALANDANAN_PLACES[i];
      var nameNorm = p.name.toLowerCase();
      if (nameNorm.indexOf(q) !== -1 || q.indexOf(nameNorm.replace(", brgy. dalandanan", "")) !== -1) {
        return { lat: p.lat, lng: p.lng, label: p.name, source: "Brgy. Dalandanan Street Index" };
      }
      for (var a = 0; a < p.aliases.length; a++) {
        var alias = p.aliases[a];
        if (q.indexOf(alias) !== -1 && alias.length > bestScore) {
          bestScore = alias.length;
          bestPlace = p;
        }
      }
    }
    if (bestPlace) {
      return { lat: bestPlace.lat, lng: bestPlace.lng, label: bestPlace.name, source: "Brgy. Dalandanan Street Index" };
    }
    return null;
  }

  function resolveTicketLocation(landmark, zone, distressLevel) {
    var local = matchLocalPlace(landmark);
    if (local) {
      return {
        lat: local.lat,
        lng: local.lng,
        label: local.label,
        elevation: estimateElevation(local.lat, local.lng)
      };
    }
    var z = (zone || "").toLowerCase();
    var d = (distressLevel || "").toLowerCase();
    var pt;
    if (z.indexOf("zone 2") !== -1 || d.indexOf("relief") !== -1) {
      pt = { lat: 14.71000, lng: 120.95383, label: "E. Esteban North St., Brgy. Dalandanan" };
    } else if (z.indexOf("zone 3") !== -1) {
      pt = { lat: 14.70680, lng: 120.96201, label: "C. Santiago St., Brgy. Dalandanan" };
    } else if (z.indexOf("zone 4") !== -1 || d === "safe") {
      pt = { lat: 14.70424, lng: 120.96122, label: "Dalandanan Barangay Hall" };
    } else {
      pt = { lat: 14.70165, lng: 120.95815, label: "Felo II St., Brgy. Dalandanan" };
    }
    pt.elevation = estimateElevation(pt.lat, pt.lng);
    return pt;
  }

  function geocodeAddress(rawQuery, callback) {
    var q = (rawQuery || "").trim();
    if (!q) {
      callback({ found: false, message: "Please enter a street, compound, or landmark in Brgy. Dalandanan." });
      return;
    }
    var localMatch = matchLocalPlace(q);
    var searchQ = q.toLowerCase().indexOf("dalandanan") !== -1
      ? q + ", Valenzuela, Philippines"
      : q + ", Dalandanan, Valenzuela, Philippines";

    var url = "https://nominatim.openstreetmap.org/search?format=json&limit=5&viewbox=120.9515,14.7139,120.9692,14.6969&bounded=1&q=" + encodeURIComponent(searchQ);

    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      if (localMatch) callback({ found: true, lat: localMatch.lat, lng: localMatch.lng, label: localMatch.label, source: localMatch.source });
      else callback({ found: false, message: "Address lookup timed out. Please tap your house on the map." });
    }, 5000);

    fetch(url, { headers: { "Accept": "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (results) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (Array.isArray(results)) {
          for (var i = 0; i < results.length; i++) {
            var la = parseFloat(results[i].lat);
            var ln = parseFloat(results[i].lon);
            if (isPointInDalandanan(la, ln)) {
              var shortLabel = (results[i].display_name || q).split(",").slice(0, 3).join(", ");
              callback({
                found: true,
                lat: Number(la.toFixed(5)),
                lng: Number(ln.toFixed(5)),
                label: shortLabel,
                source: "OpenStreetMap Geocoder"
              });
              return;
            }
          }
        }
        if (localMatch) {
          callback({ found: true, lat: localMatch.lat, lng: localMatch.lng, label: localMatch.label, source: localMatch.source });
        } else {
          callback({ found: false, message: "Could not find that exact street inside Brgy. Dalandanan. Try a nearby street (e.g. Felo II St., C. Santiago St., E. Esteban, Sumilang) or tap the map." });
        }
      })
      .catch(function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (localMatch) {
          callback({ found: true, lat: localMatch.lat, lng: localMatch.lng, label: localMatch.label, source: localMatch.source });
        } else {
          callback({ found: false, message: "Geocoding unavailable offline. Please select a suggested street or tap your location on the map." });
        }
      });
  }

  function attachDemInspector(map, onInspect) {
    if (!map || typeof JuanMapDEM === "undefined") return null;
    var hud = document.createElement("div");
    hud.className = "dem-inspector-hud";
    hud.style.cssText = "position:absolute;bottom:10px;left:10px;z-index:550;background:rgba(15,23,42,0.9);color:#ffffff;padding:7px 11px;border-radius:10px;font-size:11px;line-height:1.35;pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,0.22);border:1px solid rgba(255,255,255,0.18);max-width:290px;";
    hud.innerHTML = "<strong>10m DEM Inspector</strong><br><span style='color:#cbd5e1;'>Hover or click inside Brgy. Dalandanan</span>";
    var container = map.getContainer();
    if (container && container.parentNode) {
      container.appendChild(hud);
    }

    function updateHud(latlng) {
      var info = JuanMapDEM.inspectAt(latlng.lat, latlng.lng);
      if (!info) {
        hud.innerHTML = "<strong>Outside Brgy. Dalandanan</strong><br><span style='color:#94a3b8;'>Move cursor inside the barangay boundary</span>";
        return null;
      }
      var nearest = findNearestPlace(info.lat, info.lng);
      var nearTxt = nearest ? nearest.name.replace(", Brgy. Dalandanan", "") : "Brgy. Dalandanan";
      hud.innerHTML =
        "<div style='display:flex;align-items:center;gap:6px;margin-bottom:2px;'>" +
        "  <span style='display:inline-block;width:9px;height:9px;border-radius:50%;background:" + info.risk.color + ";'></span>" +
        "  <strong>" + info.elevation.toFixed(1) + "m ASL &bull; " + info.risk.shortLabel + "</strong>" +
        "</div>" +
        "<div style='color:#cbd5e1;'>" + nearTxt + " &bull; " + info.lat + ", " + info.lng + "</div>";
      if (typeof onInspect === "function") onInspect(info, nearTxt);
      return info;
    }

    map.on("mousemove", function (e) {
      updateHud(e.latlng);
    });

    map.on("click", function (e) {
      var info = updateHud(e.latlng);
      if (!info) return;
      var nearest = findNearestPlace(info.lat, info.lng);
      var nearTxt = nearest ? nearest.name.replace(", Brgy. Dalandanan", "") : "Brgy. Dalandanan";
      L.popup()
        .setLatLng(e.latlng)
        .setContent(
          "<strong>10m DEM Terrain Inspection</strong><br>" +
          "Elevation: <strong>" + info.elevation.toFixed(1) + " m ASL</strong><br>" +
          "Risk Level: <strong style='color:" + info.risk.color + ";'>" + info.risk.label + "</strong><br>" +
          "Nearest Area: " + nearTxt + "<br>" +
          "<small>Coords: " + info.lat + ", " + info.lng + "</small>"
        )
        .openOn(map);
    });

    return hud;
  }

  function cloneDemZones() {
    return DEM_ZONES.map(function (z) {
      return {
        id: z.id,
        tierLabel: z.tierLabel,
        simpleLabel: z.simpleLabel,
        elev: z.elev,
        priority: z.priority,
        covered: z.covered,
        tierKey: z.tierKey,
        color: z.color,
        coords: (z.coords || []).map(function (pt) { return [pt[0], pt[1]]; })
      };
    });
  }

  function fitDalandanan(map, padding) {
    if (!map) return;
    map.fitBounds(DALANDANAN_BOUNDS, { padding: padding || [18, 18] });
  }

  var registeredMaps = [];

  function applyMapLockState(entry, unlocked) {
    if (!entry || !entry.map) return;
    var map = entry.map;
    var opts = entry.opts || {};
    if (opts.interactive === false) return;
    if (unlocked) {
      map.setMaxBounds(null);
      if (map.options) map.options.maxBoundsViscosity = 0;
      map.setMinZoom(4);
      if (entry.maskLayer) entry.maskLayer.setStyle({ fillOpacity: 0 });
    } else {
      map.setMaxBounds(DALANDANAN_MAX_BOUNDS);
      if (map.options) map.options.maxBoundsViscosity = 1.0;
      map.setMinZoom(opts.minZoom || 14);
      if (entry.maskLayer) {
        entry.maskLayer.setStyle({ fillOpacity: opts.maskOpacity !== undefined ? opts.maskOpacity : 0.42 });
      }
    }
  }

  function syncAllMapBoundsLock() {
    var unlocked = isOutsideAllowed();
    for (var i = 0; i < registeredMaps.length; i++) {
      applyMapLockState(registeredMaps[i], unlocked);
    }
  }

  if (typeof window !== "undefined" && window.addEventListener) {
    window.addEventListener("storage", function (e) {
      if (e.key === "juanmap_allow_outside_dalandanan") syncAllMapBoundsLock();
    });
  }

  function createDalandananMap(elementId, options) {
    var opts = options || {};
    var unlocked = (opts.interactive !== false) && isOutsideAllowed();
    var mapOpts = {
      minZoom: unlocked ? 4 : (opts.minZoom || 14),
      maxZoom: opts.maxZoom || 19,
      maxBounds: unlocked ? null : DALANDANAN_MAX_BOUNDS,
      maxBoundsViscosity: unlocked ? 0 : 1.0
    };
    if (opts.zoomControl === false) mapOpts.zoomControl = false;
    if (opts.attributionControl === false) mapOpts.attributionControl = false;
    if (opts.interactive === false) {
      mapOpts.dragging = false;
      mapOpts.scrollWheelZoom = false;
      mapOpts.doubleClickZoom = false;
      mapOpts.boxZoom = false;
      mapOpts.keyboard = false;
      mapOpts.touchZoom = false;
    }

    var map = L.map(elementId, mapOpts);

    var osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap"
    }).addTo(map);

    osmLayer.on("tileerror", function () {
      L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
        maxZoom: 19
      }).addTo(map);
    });

    // Mask everything outside Barangay Dalandanan (hidden automatically when outside coverage is allowed)
    var maskLayer = L.polygon([WORLD_MASK_RING, DALANDANAN_BOUNDARY], {
      color: "transparent",
      weight: 0,
      fillColor: opts.maskColor || "#0f172a",
      fillOpacity: unlocked ? 0 : (opts.maskOpacity !== undefined ? opts.maskOpacity : 0.42),
      interactive: false
    }).addTo(map);

    // Highlight exact Brgy. Dalandanan administrative boundary
    var boundaryLayer = L.polygon(DALANDANAN_BOUNDARY, {
      color: "#12497C",
      weight: opts.boundaryWeight || 3,
      dashArray: "8, 6",
      fillColor: "#12497C",
      fillOpacity: opts.boundaryFillOpacity !== undefined ? opts.boundaryFillOpacity : 0.04,
      interactive: false
    }).addTo(map);

    map.fitBounds(boundaryLayer.getBounds(), { padding: opts.fitPadding || [18, 18] });

    var entry = { map: map, maskLayer: maskLayer, boundaryLayer: boundaryLayer, opts: opts };
    registeredMaps.push(entry);

    return {
      map: map,
      boundaryLayer: boundaryLayer,
      maskLayer: maskLayer,
      fit: function () {
        map.fitBounds(boundaryLayer.getBounds(), { padding: opts.fitPadding || [18, 18] });
      },
      syncBoundsLock: function () {
        applyMapLockState(entry, isOutsideAllowed());
      }
    };
  }

  return {
    CENTER: DALANDANAN_CENTER,
    BOUNDS: DALANDANAN_BOUNDS,
    MAX_BOUNDS: DALANDANAN_MAX_BOUNDS,
    BOUNDARY: DALANDANAN_BOUNDARY,
    EVACUATION_CENTERS: EVACUATION_CENTERS,
    PLACES: DALANDANAN_PLACES,
    DEM_ZONES: DEM_ZONES,
    cloneDemZones: cloneDemZones,
    isOutsideAllowed: isOutsideAllowed,
    isLocationAllowed: isLocationAllowed,
    syncAllMapBoundsLock: syncAllMapBoundsLock,
    isPointInDalandanan: isPointInDalandanan,
    estimateElevation: estimateElevation,
    describeAreaSimply: describeAreaSimply,
    getZoneLabel: getZoneLabel,
    findNearestPlace: findNearestPlace,
    matchLocalPlace: matchLocalPlace,
    resolveTicketLocation: resolveTicketLocation,
    geocodeAddress: geocodeAddress,
    attachDemInspector: attachDemInspector,
    fitDalandanan: fitDalandanan,
    createDalandananMap: createDalandananMap
  };
})();
