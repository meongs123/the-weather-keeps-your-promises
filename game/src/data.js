// Static world data. Every headline number in the game is read from these
// arrays (12 islands, 24 contracts generated in sim.js, 6 pilots, 9 depot
// upgrades, 3 weather fronts) — sim-true, never typed into a banner by hand.

// Archipelago map coordinates are in a 100x62 chart space.
export const ISLANDS = [
  { id: 'kelp', name: 'Kelp Cay', code: 'KLP', x: 12, y: 44, rwy: '09/27', len: 1180, hue: 152 },
  { id: 'sable', name: 'Sable Atoll', code: 'SBL', x: 30, y: 52, rwy: '14/32', len: 1420, hue: 168 },
  { id: 'tern', name: 'Tern Rock', code: 'TRN', x: 24, y: 30, rwy: '04/22', len: 980, hue: 140 },
  { id: 'mango', name: 'Mango Isle', code: 'MGO', x: 44, y: 40, rwy: '18/36', len: 1650, hue: 96 },
  { id: 'vesper', name: 'Vesper Bay', code: 'VSP', x: 58, y: 50, rwy: '11/29', len: 1510, hue: 178 },
  { id: 'coral', name: 'Coral Steps', code: 'CRL', x: 52, y: 24, rwy: '07/25', len: 1240, hue: 130 },
  { id: 'harbor', name: 'Last Harbor', code: 'LHB', x: 70, y: 36, rwy: '16/34', len: 1890, hue: 160 },
  { id: 'pumice', name: 'Pumice Point', code: 'PMC', x: 66, y: 14, rwy: '02/20', len: 1090, hue: 44 },
  { id: 'zephyr', name: 'Zephyr Shoal', code: 'ZPH', x: 82, y: 48, rwy: '13/31', len: 1330, hue: 186 },
  { id: 'orchid', name: 'Orchid Reef', code: 'ORC', x: 86, y: 26, rwy: '06/24', len: 1470, hue: 318 },
  { id: 'gull', name: 'Gullmarket', code: 'GLM', x: 38, y: 12, rwy: '10/28', len: 1560, hue: 120 },
  { id: 'ember', name: 'Ember Key', code: 'EMB', x: 92, y: 10, rwy: '15/33', len: 1210, hue: 24 },
];

export const PILOTS = [
  { name: 'Capt. Mara Voss', short: 'MARA', trait: 'Storm-nosed', skill: 9, doubt: 'That front is lying about its speed, Captain. I can smell it.' },
  { name: 'Ilya Brandt', short: 'ILYA', trait: 'Fuel miser', skill: 8, doubt: 'We promised them 07:10. The gauge says otherwise.' },
  { name: 'Sana Okafor', short: 'SANA', trait: 'Smooth hands', skill: 9, doubt: 'Crosswind is building. My hands are fine. The runway is not.' },
  { name: 'Theo Lindqvist', short: 'THEO', trait: 'By the book', skill: 7, doubt: 'The book says divert. The passengers say grandmother.' },
  { name: 'Rin Takahashi', short: 'RIN', trait: 'Night owl', skill: 8, doubt: 'I flew this leg in fog once. Once was the lesson.' },
  { name: 'Diego Marín', short: 'DIEGO', trait: 'Morale engine', skill: 7, doubt: 'Cabin is singing. Cabins sing before they worry.' },
];

export const PASSENGER_NAMES = [
  'Auntie Prue', 'Dr. Halden', 'Milo the cellist', 'Nurse Ade', 'Old Tomas',
  'Priya + twins', 'Coach Renata', 'Bishop Lome', 'Fisherwoman Yui', 'Prof. Ansel',
  'Grandma Siti', 'Courier Bram', 'Midwife Noor', 'Poet Elif', 'Diver Kaan',
  'Teacher Rosa', 'Beekeeper Finn', 'Surgeon Imani', 'Cartographer Lev', 'Singer Alba',
  'Harbor Master Ilo', 'Violinist Petra', 'Ferryman Gus', 'Meteorologist June', 'Baker Anselm',
  'Lighthouse Keeper Wren', 'Seed Merchant Oda', 'Dentist Farah', 'Kite Maker Bimo', 'Archivist Sela',
  'Goat Herder Marn', 'Radio Host Della', 'Boatwright Kofi', 'Midwife Ana', 'Storm Chaser Rook',
  'Pearl Diver Ines', 'Cartoonist Milo', 'Beekeeper Ana', 'Tide Reader Soren', 'Organist Clara',
  'Net Mender Yusuf', 'Star Mapper Lian', 'Candle Maker Ruth', 'Ferryman Ola', 'Herbalist Tane',
  'Watchmaker Emil', 'Storyteller Nia', 'Reef Guide Palo',
];

export const CARGO = [
  { name: 'Insulin cold-box', kg: 42, value: 140 },
  { name: 'Wedding cake, 3 tiers', kg: 28, value: 108 },
  { name: 'Outboard motor', kg: 96, value: 189 },
  { name: 'Mail sacks x6', kg: 74, value: 117 },
  { name: 'Dive compressors', kg: 118, value: 230 },
  { name: 'Orchid crates', kg: 55, value: 171 },
  { name: 'Generator, small', kg: 132, value: 252 },
  { name: 'School books', kg: 88, value: 135 },
  { name: 'Fresh tuna on ice', kg: 104, value: 212 },
  { name: 'Radio spares', kg: 36, value: 158 },
  { name: 'Baby goats (2)', kg: 47, value: 130 },
  { name: 'Harbor lanterns', kg: 63, value: 148 },
];

export const UPGRADES = [
  { id: 'fuel', name: 'FUEL FARM', desc: '+18% tank, cheaper uplift', cost: 420, icon: '⛽' },
  { id: 'radar', name: 'STORM RADAR', desc: 'Fronts forecast 2 legs out', cost: 380, icon: '◎' },
  { id: 'hangar', name: 'HANGAR CREW', desc: 'Turnaround 25 min faster', cost: 340, icon: '⌂' },
  { id: 'lounge', name: 'PASSENGER LOUNGE', desc: 'Delays hurt morale half', cost: 300, icon: '☕' },
  { id: 'props', name: 'FEATHERED PROPS', desc: '−9% fuel burn at cruise', cost: 460, icon: '✦' },
  { id: 'radio', name: 'ATC HOTLINE', desc: 'Negotiate succeeds +25%', cost: 320, icon: '☎' },
  { id: 'tires', name: 'REEF TIRES', desc: 'Short wet strips forgiven', cost: 290, icon: '◉' },
  { id: 'medbay', name: 'MED BAY KIT', desc: 'Medical contracts pay double', cost: 360, icon: '✚' },
  { id: 'paint', name: 'SUNSET LIVERY', desc: 'Every photo +morale', cost: 240, icon: '☀' },
];

export const FRONT_KINDS = [
  { kind: 'RAIN', label: 'Rain band', color: '#2e7fd9', shear: 9 },
  { kind: 'STORM', label: 'Thunder cell', color: '#7b4fd0', shear: 17 },
  { kind: 'FOG', label: 'Fog bank', color: '#9fb6c4', shear: 5 },
];

export const ATC_LINES = [
  'Tower: traffic on final, hold short or take the long way round.',
  'Tower: runway inspection in 9 minutes. Beat it or wait it out.',
  'Tower: departing freighter wants your slot. Your call, Captain.',
  'Tower: wind just veered 40 degrees. New heading or new plan?',
];
