// Content for the site. Edit these lists to change destinations and packages.
const DESTINATIONS = [
  { id: "bali", name: "Bali", country: "Indonesia", region: "asia", emoji: "🌴", from: 890, tags: ["Beaches", "Temples"], gradient: ["#0f766e", "#5eead4"] },
  { id: "kyoto", name: "Kyoto", country: "Japan", region: "asia", emoji: "⛩️", from: 1450, tags: ["Culture", "Food"], gradient: ["#9f1239", "#fda4af"] },
  { id: "santorini", name: "Santorini", country: "Greece", region: "europe", emoji: "🏛️", from: 1100, tags: ["Islands", "Sunsets"], gradient: ["#1d4ed8", "#93c5fd"] },
  { id: "lisbon", name: "Lisbon", country: "Portugal", region: "europe", emoji: "🚋", from: 760, tags: ["City", "Coast"], gradient: ["#b45309", "#fcd34d"] },
  { id: "marrakech", name: "Marrakech", country: "Morocco", region: "africa", emoji: "🕌", from: 820, tags: ["Markets", "Desert"], gradient: ["#c2410c", "#fdba74"] },
  { id: "serengeti", name: "Serengeti", country: "Tanzania", region: "africa", emoji: "🦁", from: 2600, tags: ["Safari", "Wildlife"], gradient: ["#854d0e", "#fde047"] },
  { id: "cusco", name: "Cusco & Machu Picchu", country: "Peru", region: "americas", emoji: "🏔️", from: 1650, tags: ["Hiking", "History"], gradient: ["#166534", "#86efac"] },
  { id: "tulum", name: "Tulum", country: "Mexico", region: "americas", emoji: "🌊", from: 980, tags: ["Beaches", "Ruins"], gradient: ["#0e7490", "#67e8f9"] },
  { id: "queenstown", name: "Queenstown", country: "New Zealand", region: "oceania", emoji: "🪂", from: 2100, tags: ["Adventure", "Lakes"], gradient: ["#3730a3", "#a5b4fc"] },
  { id: "sydney", name: "Sydney", country: "Australia", region: "oceania", emoji: "🦘", from: 1900, tags: ["City", "Beaches"], gradient: ["#0369a1", "#7dd3fc"] },
  { id: "reykjavik", name: "Reykjavík", country: "Iceland", region: "europe", emoji: "🌌", from: 1300, tags: ["Northern lights", "Nature"], gradient: ["#312e81", "#6ee7b7"] },
  { id: "hanoi", name: "Hanoi & Ha Long Bay", country: "Vietnam", region: "asia", emoji: "🛶", from: 940, tags: ["Food", "Cruises"], gradient: ["#065f46", "#a7f3d0"] },
];

const PACKAGES = [
  { id: "island-escape", name: "Island Escape", dest: "bali", nights: 7, price: 1290, tier: "Relax",
    includes: ["Return flights", "Villa with private pool", "Airport transfers", "Sunrise temple tour"] },
  { id: "japan-classic", name: "Japan Classic", dest: "kyoto", nights: 10, price: 2890, tier: "Culture", featured: true,
    includes: ["Flights & rail pass", "Ryokan + city hotels", "Tea ceremony", "Local food guide"] },
  { id: "aegean-romance", name: "Aegean Romance", dest: "santorini", nights: 6, price: 1690, tier: "Couples",
    includes: ["Return flights", "Caldera-view suite", "Sunset catamaran", "Wine tasting"] },
  { id: "big-five", name: "Big Five Safari", dest: "serengeti", nights: 8, price: 4350, tier: "Adventure",
    includes: ["Flights & bush plane", "Luxury tented camps", "Daily game drives", "All meals"] },
  { id: "inca-trail", name: "Inca Trail Explorer", dest: "cusco", nights: 9, price: 2450, tier: "Adventure",
    includes: ["Return flights", "Guided 4-day trek", "Sacred Valley stay", "Permits included"] },
  { id: "aurora-hunt", name: "Aurora Hunt", dest: "reykjavik", nights: 5, price: 1780, tier: "Nature",
    includes: ["Return flights", "Boutique hotel", "Northern lights tours", "Blue Lagoon entry"] },
];
