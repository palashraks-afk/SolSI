// One drawing style for the four items: solid shapes, 64 unit grid.
export const ITEMS = {
  aed:{name:"Defibrillator", short:"AED", color:"#DC2626", use:"Collapsed and not breathing normally",
    icon:`<path d="M22 14v-2a6 6 0 0 1 6-6h8a6 6 0 0 1 6 6v2h-5v-2a1 1 0 0 0-1-1h-8a1 1 0 0 0-1 1v2z"/><rect x="6" y="14" width="52" height="44" rx="9"/><path fill="var(--hole,#fff)" d="M32 50C19 42 17 34 17 30c0-5 3.600-8 7.5-8 3.2 0 5.8 1.8 7.5 4.5C33.700 23.800 36.3 22 39.500 22c3.900 0 7.5 3 7.5 8 0 4-2 12-15 20z"/><path d="M34 26l-8 11h5l-2 9 9-12h-5z"/>`},
  naloxone:{name:"Naloxone", short:"Nasal spray", color:"#2456C9", use:"Suspected opioid overdose",
    icon:`<path d="M28 4h8l3 22H25z"/><rect x="10" y="26" width="44" height="12" rx="6"/><path d="M23 38h18v16a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6z"/><rect x="29" y="42" width="6" height="12" rx="3" fill="var(--hole,#fff)"/>`},
  epinephrine:{name:"Epinephrine pen", short:"Auto-injector", color:"#C98A0B", use:"Severe allergic reaction",
    icon:`<g transform="rotate(38 32 32)"><rect x="23" y="2" width="18" height="12" rx="4"/><rect x="21" y="15" width="22" height="38" rx="5"/><path d="M26 54h12l-3 8h-6z"/><rect x="27" y="22" width="10" height="22" rx="3" fill="var(--hole,#fff)"/></g>`},
  bleed:{name:"Bleeding control kit", short:"Tourniquet and gauze", color:"#15803D", use:"Heavy bleeding",
    icon:`<path d="M22 16v-5a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v5h-5v-4a1 1 0 0 0-1-1h-8a1 1 0 0 0-1 1v4z"/><rect x="6" y="16" width="52" height="42" rx="10"/><path fill="var(--hole,#fff)" d="M32 24c6 8 10 12.500 10 18a10 10 0 0 1-20 0c0-5.500 4-10 10-18z"/>`}
};
// Other places worth knowing. The model was never trained or tested on these.
export const PLACES = {
  firstaid:{name:"First-aid kit", label:"First aid", color:"#12796F", icon:`<rect x="6" y="14" width="52" height="42" rx="9"/><path d="M22 14v-4a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v4h-5v-3H27v3z"/><path fill="var(--hole,#fff)" d="M28 23h8v8h8v8h-8v8h-8v-8h-8v-8h8z"/>`},
  extinguisher:{name:"Fire extinguisher", label:"Extinguisher", color:"#B91C1C", icon:`<rect x="20" y="20" width="22" height="40" rx="9"/><path d="M26 10h10v10H26zM12 12l16-6v7l-14 7zM36 8h14v6H36z"/><rect x="24" y="32" width="14" height="10" rx="2" fill="var(--hole,#fff)"/>`},
  lifering:{name:"Life ring", label:"Life ring", color:"#D2601A", icon:`<path d="M32 4a28 28 0 1 0 0 56 28 28 0 0 0 0-56zm0 16a12 12 0 1 1 0 24 12 12 0 0 1 0-24z"/><path fill="var(--hole,#fff)" d="M28 6h8v13h-8zM28 45h8v13h-8zM6 28h13v8H6zM45 28h13v8H45z"/>`},
  phone:{name:"Emergency phone", label:"SOS phone", color:"#6B4FA3", icon:`<path d="M14 6h12l5 15-7 5c4 8 10 14 18 18l5-7 11 5v12c0 3-3 6-6 6C26 58 6 38 6 12c0-3 3-6 8-6z"/>`},
  er:{name:"Emergency room entrance", label:"ER", color:"#8E1B13", list:true, icon:`<rect x="8" y="8" width="48" height="50" rx="8"/><path fill="var(--hole,#fff)" d="M28 16h8v8h8v8h-8v8h-8v-8h-8v-8h8zM26 46h12v12H26z"/>`},
  station:{name:"Fire and EMS facility", label:"Fire / EMS", color:"#9A3324", list:true, icon:`<path d="M32 5 4 23v34h56V23L32 5z"/><path fill="var(--hole,#fff)" d="M18 29h28v28H18z"/><path d="M24 35h16v4H24zm0 8h16v4H24z"/>`},
  hospital:{name:"Hospital with emergency services", label:"Hospital", color:"#8E1B13", list:true, icon:`<rect x="8" y="8" width="48" height="48" rx="8"/><path fill="var(--hole,#fff)" d="M21 16h8v12h6V16h8v32h-8V36h-6v12h-8z"/>`},
  pharmacy:{name:"Pharmacy", label:"Pharmacy", color:"#2F7D32", list:true, icon:`<path d="M24 6h16v18h18v16H40v18H24V40H6V24h18z"/>`}
};
PLACES.phone.list = true;
export const ALL = { ...ITEMS, ...PLACES };
export const icon = (key, size = 48, color) => `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="${color || ALL[key].color}" aria-hidden="true">${ALL[key].icon}</svg>`;
