// assets/js/resident.js
// Handles the Resident SOS form submission and ticket tracking (auto-fills profile, gets GPS, and saves reports)

window.onload = function () {
  // Check if a resident is currently logged in
  var currentUser = JuanMapStore.getCurrentUser();
  var statusText = document.getElementById("userStatus");

  if (currentUser != null && currentUser.role === "resident") {
    statusText.textContent = "Logged in as: " + currentUser.name + " (" + currentUser.email + ")";
    // Auto-fill the form fields using the user's saved profile
    document.getElementById("residentName").value = currentUser.name;
    document.getElementById("contact").value = currentUser.contact;
    document.getElementById("landmark").value = currentUser.address;

    // Also load their existing SOS tickets automatically
    document.getElementById("trackContact").value = currentUser.contact;
    displayTickets(currentUser.contact);
  } else {
    statusText.textContent = "Mode: Guest Resident (No account required)";
  }

  // Get GPS location when the button is clicked
  var gpsBtn = document.getElementById("btnGetGPS");
  gpsBtn.onclick = function () {
    var gpsMessage = document.getElementById("gpsInfo");
    gpsMessage.textContent = "Getting your GPS location...";

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        function (position) {
          var lat = position.coords.latitude.toFixed(4);
          var lng = position.coords.longitude.toFixed(4);
          document.getElementById("lat").value = lat;
          document.getElementById("lng").value = lng;
          gpsMessage.textContent = "GPS Locked: " + lat + ", " + lng;
        },
        function () {
          // Use default Brgy. Dalandanan coordinates if GPS is blocked
          document.getElementById("lat").value = "14.7042";
          document.getElementById("lng").value = "120.9612";
          gpsMessage.textContent = "GPS unavailable. Using default Brgy. Dalandanan coordinates.";
        }
      );
    } else {
      gpsMessage.textContent = "Geolocation is not supported by this browser.";
    }
  };

  // Handle SOS form submission
  var sosForm = document.getElementById("sosForm");
  sosForm.onsubmit = function (event) {
    event.preventDefault();

    // Collect all checked special needs checkboxes using a simple loop
    var checkboxes = document.getElementsByName("specialNeeds");
    var selectedNeeds = [];
    for (var i = 0; i < checkboxes.length; i++) {
      if (checkboxes[i].checked) {
        selectedNeeds.push(checkboxes[i].value);
      }
    }

    // Prepare the SOS data object
    var sosData = {
      residentName: document.getElementById("residentName").value.trim(),
      contact: document.getElementById("contact").value.trim(),
      trappedCount: document.getElementById("trappedCount").value,
      distressLevel: document.getElementById("distressLevel").value,
      lat: parseFloat(document.getElementById("lat").value),
      lng: parseFloat(document.getElementById("lng").value),
      elevation: parseFloat(document.getElementById("elevation").value),
      landmark: document.getElementById("landmark").value.trim(),
      specialNeeds: selectedNeeds
    };

    // Save the ticket to localStorage via JuanMapStore
    var savedTicket = JuanMapStore.createSOSTicket(sosData);

    // Show confirmation message to the resident
    var feedback = document.getElementById("submitFeedback");
    feedback.textContent =
      "SOS Sent! Your Ticket ID is " + savedTicket.id + " (" + savedTicket.hazardZone + ").";

    // Refresh the ticket tracker list
    document.getElementById("trackContact").value = sosData.contact;
    displayTickets(sosData.contact);
  };

  // Search/Track SOS tickets using mobile number
  var trackBtn = document.getElementById("btnTrack");
  trackBtn.onclick = function () {
    var phoneInput = document.getElementById("trackContact").value.trim();
    displayTickets(phoneInput);
  };
};

// Function to render the resident's SOS tickets on the page
function displayTickets(contactNumber) {
  var listContainer = document.getElementById("ticketList");
  var tickets = [];

  if (contactNumber !== "") {
    tickets = JuanMapStore.getTicketsByContact(contactNumber);
  } else {
    tickets = JuanMapStore.getData().sosTickets;
  }

  if (tickets.length === 0) {
    listContainer.innerHTML = "<p>No SOS reports found for this mobile number.</p>";
    return;
  }

  var htmlOutput = "";
  for (var i = 0; i < tickets.length; i++) {
    var item = tickets[i];
    var needsText = item.specialNeeds.length > 0 ? item.specialNeeds.join(", ") : "None";
    var unitText = item.assignedUnit ? item.assignedUnit : "Waiting for Admin Dispatch";

    htmlOutput += "<fieldset>";
    htmlOutput += "<legend><b>" + item.id + "</b> - Status: <b>" + item.status + "</b></legend>";
    htmlOutput += "<p>Resident: " + item.residentName + " (" + item.contact + ")</p>";
    htmlOutput += "<p>Distress Level: " + item.distressLevel + " | Trapped People: " + item.trappedCount + "</p>";
    htmlOutput += "<p>DEM Elevation: " + item.elevation + "m (" + item.hazardZone + ")</p>";
    htmlOutput += "<p>Landmark: " + item.landmark + "</p>";
    htmlOutput += "<p>Special Needs: " + needsText + "</p>";
    htmlOutput += "<p>Assigned Rescue Unit: <b>" + unitText + "</b></p>";
    htmlOutput += "<small>Submitted at: " + item.createdAt + "</small>";
    htmlOutput += "</fieldset><br>";
  }

  listContainer.innerHTML = htmlOutput;
}