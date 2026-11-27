/* assets/js/data.js */
var JuanMapDefaultData = {
  users: [
    {
      id: "USR-001",
      role: "resident",
      name: "Juan Dela Cruz",
      contact: "09178894321",
      email: "juan@email.com",
      address: "Purok 3, Miranda St., Brgy. Dalandanan",
      password: "password123"
    }
  ],
  sosTickets: [
    {
      id: "SOS-101",
      residentName: "Juan Dela Cruz",
      contact: "09178894321",
      trappedCount: 4,
      distressLevel: "Critical",
      landmark: "Purok 3, Miranda St. near red gate",
      zone: "Brgy. Dalandanan",
      specialNeeds: ["Senior Citizen"],
      lat: 14.6968,
      lng: 120.9725,
      elevation: 1.3,
      status: "Dispatched",
      assignedTeam: "Rescue Boat Alpha (ETA 6 mins)",
      timestamp: "11:45 AM"
    },
    {
      id: "SOS-102",
      residentName: "Maria Santos",
      contact: "09185551234",
      trappedCount: 2,
      distressLevel: "Relief",
      landmark: "Esteban South near Tullahan Creek",
      zone: "Brgy. Dalandanan",
      specialNeeds: ["Infant / Child"],
      lat: 14.6984,
      lng: 120.9712,
      elevation: 1.5,
      status: "Pending",
      assignedTeam: null,
      timestamp: "12:05 PM"
    }
  ]
};
