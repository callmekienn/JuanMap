/* assets/js/data.js - Seeded with Exact Prototype Zones, Streets & Ticket Format
 * Starter (demo) data loaded the first time someone opens JUANMAP in a browser.
 * Includes sample Admin, Resident, and Responder accounts plus sample SOS rescue tickets.
 */
var JuanMapDefaultData = {
  // Default user accounts for testing each portal (Admin, Resident, and Rescue Teams)
  users: [
    {
      id: "ADM-001",
      role: "admin",
      name: "JAY-AR SABALBERO",
      unit: "BDRRM Command Center",
      contact: "09170009999",
      email: "admin@juanmap.ph",
      password: "password123"
    },
    {
      id: "USR-001",
      role: "resident",
      name: "Juan Dela Cruz",
      contact: "09178894321",
      email: "juan@email.com",
      address: "Felo II St., Brgy. Dalandanan",
      password: "password123"
    },
    {
      id: "RSP-001",
      role: "responder",
      name: "Boat Team Alpha",
      unit: "Rescue Boat 01",
      contact: "09170001111",
      email: "alpha@juanmap.ph",
      password: "password123"
    },
    {
      id: "RSP-002",
      role: "responder",
      name: "Truck Team Bravo",
      unit: "6x6 Rescue Truck",
      contact: "09170002222",
      email: "bravo@juanmap.ph",
      password: "password123"
    }
  ],
  // Sample emergency SOS tickets shown in the Command Center and Responder Queue
  sosTickets: [
    {
      id: "SOS-2026-021",
      residentName: "Juan Dela Cruz",
      contact: "09178894321",
      trappedCount: 8,
      paxBreakdown: { adults: 6, seniors: 2, children: 0, infants: 0, pregnant: 0, pwd: 0, medical: 0 },
      distressLevel: "Critical",
      landmark: "Felo II St. / Tullahan Creekside",
      zone: "All Zone 1",
      specialNeeds: ["Senior Citizen"],
      lat: 14.70165,
      lng: 120.95815,
      elevation: 2.8,
      status: "Reported",
      assignedTeam: "Boat Team Alpha",
      responderLat: 14.70424,
      responderLng: 120.96122,
      responderLandmark: "Near Dalandanan Barangay Hall (MacArthur Hwy)",
      responderUpdatedAt: "11:46 AM",
      resolutionNote: "Dispatched to Boat Team Alpha — awaiting confirmation.",
      adminNote: "Boat Team Alpha is en route to Felo II St. Stay on upper floor.",
      timestamp: "11:45 AM"
    },
    {
      id: "SOS-2026-022",
      residentName: "Joan Magbanua",
      contact: "09184459920",
      trappedCount: 5,
      paxBreakdown: { adults: 3, seniors: 0, children: 1, infants: 1, pregnant: 0, pwd: 0, medical: 0 },
      distressLevel: "Need Relief",
      landmark: "E. Esteban North St.",
      zone: "All Zone 2",
      specialNeeds: ["Infant / Child"],
      lat: 14.71000,
      lng: 120.95383,
      elevation: 3.8,
      status: "Processing",
      assignedTeam: "Truck Team Bravo",
      responderLat: 14.70424,
      responderLng: 120.96122,
      responderLandmark: "Near Dalandanan Barangay Hall (MacArthur Hwy)",
      responderDistanceM: 1020,
      responderEtaMins: 5,
      responderEtaText: "~5 mins away",
      responderUpdatedAt: "11:52 AM",
      resolutionNote: "Confirmed & en route: Truck Team Bravo",
      adminNote: "",
      timestamp: "11:50 AM"
    },
    {
      id: "SOS-2026-023",
      residentName: "Jayson Titum",
      contact: "09193321104",
      trappedCount: 2,
      paxBreakdown: { adults: 2, seniors: 0, children: 0, infants: 0, pregnant: 0, pwd: 0, medical: 0 },
      distressLevel: "Safe",
      landmark: "Sumilang Subd. / Brgy. Hall",
      zone: "All Zone 4",
      specialNeeds: [],
      lat: 14.70418,
      lng: 120.96366,
      elevation: 6.3,
      status: "Resolved",
      assignedTeam: "Boat Team Alpha",
      resolutionNote: "Safely evacuated to Dalandanan Brgy. Hall.",
      adminNote: "Confirmed safe at staging area.",
      timestamp: "11:30 AM"
    }
  ]
};
