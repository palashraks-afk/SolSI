// One drawing style for the four items: solid shapes, 64 unit grid.
export const ITEMS = {
  aed:{name:"Defibrillator", short:"AED", color:"#E4432D", use:"Collapsed and not breathing normally",
    icon:`<path d="M22 14v-2a6 6 0 0 1 6-6h8a6 6 0 0 1 6 6v2h-5v-2a1 1 0 0 0-1-1h-8a1 1 0 0 0-1 1v2z"/><rect x="6" y="14" width="52" height="44" rx="9"/><path fill="var(--hole,#fff)" d="M32 50C19 42 17 34 17 30c0-5 3.600-8 7.5-8 3.2 0 5.8 1.8 7.5 4.5C33.700 23.800 36.3 22 39.500 22c3.900 0 7.5 3 7.5 8 0 4-2 12-15 20z"/><path d="M34 26l-8 11h5l-2 9 9-12h-5z"/>`},
  naloxone:{name:"Naloxone", short:"Nasal spray", color:"#2456C9", use:"Suspected opioid overdose",
    icon:`<path d="M28 4h8l3 22H25z"/><rect x="10" y="26" width="44" height="12" rx="6"/><path d="M23 38h18v16a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6z"/><rect x="29" y="42" width="6" height="12" rx="3" fill="var(--hole,#fff)"/>`},
  epinephrine:{name:"Epinephrine pen", short:"Auto-injector", color:"#C98A0B", use:"Severe allergic reaction",
    icon:`<g transform="rotate(38 32 32)"><rect x="23" y="2" width="18" height="12" rx="4"/><rect x="21" y="15" width="22" height="38" rx="5"/><path d="M26 54h12l-3 8h-6z"/><rect x="27" y="22" width="10" height="22" rx="3" fill="var(--hole,#fff)"/></g>`},
  bleed:{name:"Bleeding control kit", short:"Tourniquet and gauze", color:"#0F7A55", use:"Heavy bleeding",
    icon:`<path d="M22 16v-5a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v5h-5v-4a1 1 0 0 0-1-1h-8a1 1 0 0 0-1 1v4z"/><rect x="6" y="16" width="52" height="42" rx="10"/><path fill="var(--hole,#fff)" d="M32 24c6 8 10 12.500 10 18a10 10 0 0 1-20 0c0-5.500 4-10 10-18z"/>`}
};
export const icon = (key, size = 48, color) => `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="${color || ITEMS[key].color}" aria-hidden="true">${ITEMS[key].icon}</svg>`;
