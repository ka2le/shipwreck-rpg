// What the walker carries on screen is made of ship's fittings: portholes with a bolted brass rim and a gauge
// of blood in a brass trough. Every drawing here is decorative. Its owner carries the accessible name.
const HEART = 'M50 73.5S25.500 57.500 25.500 41.200C25.500 32.600 31.600 27.500 38.400 27.500c5.100 0 9.300 2.700 11.600 7.300 2.300-4.600 6.500-7.300 11.600-7.300 6.800 0 12.900 5.100 12.900 13.700C74.500 57.500 50 73.500 50 73.500z';

const DEFS = `
  <linearGradient id="brass" x1=".1" y1="0" x2=".5" y2="1">
    <stop offset="0" stop-color="#fff0c4"/><stop offset=".2" stop-color="#e2b86e"/><stop offset=".43" stop-color="#98692f"/>
    <stop offset=".6" stop-color="#d0a15a"/><stop offset=".84" stop-color="#6f4820"/><stop offset="1" stop-color="#b98a4a"/>
  </linearGradient>
  <linearGradient id="brass-bevel" x1=".5" y1="1" x2=".2" y2="0">
    <stop offset="0" stop-color="#ffe6a9"/><stop offset=".35" stop-color="#b98440"/><stop offset=".7" stop-color="#5e3b18"/><stop offset="1" stop-color="#8a5f2c"/>
  </linearGradient>
  <radialGradient id="deep-glass" cx=".36" cy=".26" r=".85">
    <stop offset="0" stop-color="#3f7f78"/><stop offset=".42" stop-color="#143f40"/><stop offset="1" stop-color="#051618"/>
  </radialGradient>
  <linearGradient id="blood" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffb08c"/><stop offset=".24" stop-color="#f0563f"/><stop offset=".62" stop-color="#b3211f"/><stop offset="1" stop-color="#6a0f15"/>
  </linearGradient>
  <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".48" stop-color="#cfdcdc"/><stop offset=".52" stop-color="#8ea3a7"/><stop offset="1" stop-color="#e8efec"/>
  </linearGradient>
  <linearGradient id="leather" x1="0" y1="0" x2=".3" y2="1">
    <stop offset="0" stop-color="#d79a5c"/><stop offset=".5" stop-color="#955a2c"/><stop offset="1" stop-color="#5a3217"/>
  </linearGradient>
  <clipPath id="trough"><path d="M34 26.500H309q6 0 9.600 4.700L322.300 36l-3.700 4.800Q315 45.500 309 45.500H34z"/></clipPath>`;

// Gradients are looked up by name from every drawing on the page, so they live once, beside all of them.
export function brass() {
  if (document.getElementById('brass')) return;
  const holder = document.createElement('div');
  holder.setAttribute('aria-hidden', 'true');
  holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  holder.innerHTML = `<svg width="0" height="0"><defs>${DEFS}</defs></svg>`;
  document.body.prepend(holder);
}

const bolts = (cx, cy, r, count, turn = 0) => Array.from({length: count}, (_, i) => {
  const a = turn + i * Math.PI * 2 / count, x = (cx + r * Math.cos(a)).toFixed(1), y = (cy + r * Math.sin(a)).toFixed(1);
  return `<circle cx="${x}" cy="${y}" r="2.700" fill="#4b2d11"/><circle cx="${x}" cy="${(y - .5).toFixed(1)}" r="1.900" fill="#ffe3a4"/>`;
}).join('');

const rim = (inside, screws = 6) => `
  <circle cx="50" cy="50" r="49" fill="#140c06" opacity=".62"/>
  <circle cx="50" cy="50" r="46.800" fill="url(#brass)"/>
  <circle cx="50" cy="50" r="38.300" fill="#3b2410"/>
  <circle cx="50" cy="50" r="37.300" fill="url(#brass-bevel)"/>
  <circle cx="50" cy="50" r="34.200" fill="#0d0a06"/>
  <circle class="glass-pane" cx="50" cy="50" r="33.300" fill="url(#deep-glass)"/>
  ${bolts(50, 50, 42.500, screws, Math.PI / screws)}
  ${inside}
  <path d="M21.500 44a29 29 0 0 1 27-23.200c-9.500 4.300-17 10.800-21.500 24.400z" fill="#fff" opacity=".17"/>`;

export const porthole = (inside, screws) => `<svg class="porthole" viewBox="0 0 100 100" aria-hidden="true">${rim(inside, screws)}</svg>`;

export const icons = {
  pause: '<g fill="#fdf0cf"><rect x="37.500" y="35" width="8.600" height="30" rx="2.500"/><rect x="53.900" y="35" width="8.600" height="30" rx="2.500"/></g>',
  // A blade drawn across the arc it cuts.
  sword: `
    <path d="M24.500 59.500C26 40 40 26.500 60 24.500c-14 6.500-23.500 17-26.500 34z" fill="#ffdf9d" opacity=".34"/>
    <g transform="rotate(45 50 50)">
      <path d="M50 14.500l5.600 9.500-.9 34.500h-9.400L44.400 24z" fill="url(#steel)" stroke="#20312f" stroke-width="1.300" stroke-linejoin="round"/>
      <path d="M50 18v39" stroke="#7f9599" stroke-width="1.300"/>
      <path d="M37 57.200c4.300 2.500 21.700 2.500 26 0l1.700 4.300c-5.600 3.500-23.800 3.500-29.400 0z" fill="url(#brass)" stroke="#2c1a0a" stroke-width="1.200" stroke-linejoin="round"/>
      <path d="M47 63.500h6v13.500h-6z" fill="#6d3f1f" stroke="#2c1a0a" stroke-width="1.200"/>
      <path d="M47 67.300l6-1.800m-6 5.600l6-1.800m-6 5.600l6-1.800" stroke="#d9a765" stroke-width="1.100"/>
      <circle cx="50" cy="80" r="4.200" fill="url(#brass)" stroke="#2c1a0a" stroke-width="1.200"/>
    </g>`,
  potion: `
    <path d="M42.500 31.500h15v9.200c7.700 3 12.800 9.700 12.800 17.200 0 7.700-6.500 13.100-20.300 13.100s-20.300-5.400-20.300-13.100c0-7.500 5.100-14.200 12.800-17.200z" fill="#d9f2ea" fill-opacity=".2" stroke="#e9fbf4" stroke-opacity=".75" stroke-width="1.700"/>
    <path d="M33 52.500c5.400-2.300 9.900 1.600 16.400.3 5.600-1.100 10.900-2.800 17.700-.6.9 1.900 1.300 3.800 1.300 5.800 0 6.700-6 11.200-18.400 11.200S31.600 64.700 31.600 58c0-1.900.5-3.800 1.400-5.500z" fill="url(#blood)"/>
    <circle cx="43" cy="60.500" r="2" fill="#ffd3bd" opacity=".8"/><circle cx="55" cy="58" r="1.400" fill="#ffd3bd" opacity=".8"/><circle cx="51" cy="64.500" r="1.200" fill="#ffd3bd" opacity=".7"/>
    <rect x="40.500" y="28.500" width="19" height="5" rx="2.200" fill="#cfeae1" fill-opacity=".85"/>
    <path d="M44 20.500h12l-1.200 8.500h-9.600z" fill="#c08a51" stroke="#5a3517" stroke-width="1.200" stroke-linejoin="round"/>
    <path d="M36.500 50c1.200-3 3.200-5 6-6.500" stroke="#fff" stroke-width="2.200" stroke-linecap="round" fill="none" opacity=".75"/>`,
  // A drawstring pouch, heavy at the bottom.
  satchel: `
    <path d="M37.500 27.500c-3.500-2-5-5.500-3.300-7.300 2.600 1.600 4.700.7 6.500-.7 1.800 1.900 4.300 1.900 6.300-.3 1.900 2.300 4.300 2.300 6.200 0 2 2.200 4.500 2.200 6.200.3 1.900 1.500 3.900 2.300 6.500.7 1.700 1.800.2 5.300-3.300 7.300z" fill="#c98a4b" stroke="#2f190a" stroke-width="1.500" stroke-linejoin="round"/>
    <path d="M38 31.500c-9.500 6.500-16 17.500-16 28 0 11 10.500 16 28 16s28-5 28-16c0-10.500-6.500-21.500-16-28z" fill="url(#leather)" stroke="#2f190a" stroke-width="1.700" stroke-linejoin="round"/>
    <path d="M41 34c-4 8-5.500 15-5.500 22M59 34c4 8 5.500 15 5.500 22M50 34v11" stroke="#4a2811" stroke-width="1.500" stroke-linecap="round" fill="none" opacity=".6"/>
    <path d="M30.500 49c2-5.500 5-10 8.500-13" stroke="#ffe0b0" stroke-width="2" stroke-linecap="round" fill="none" opacity=".5"/>
    <path d="M36 27.300h28c2.300 0 2.300 5 0 5H36c-2.300 0-2.300-5 0-5z" fill="#f0d9a6" stroke="#2f190a" stroke-width="1.300"/>
    <path d="M59 31.500c6 1.500 7.500 5.500 6 10m-6.500-9.500c3 3 2.500 7 .5 10.500" stroke="#f0d9a6" stroke-width="2.200" stroke-linecap="round" fill="none"/>
    <circle cx="50" cy="59.500" r="8.200" fill="url(#brass)" stroke="#2f190a" stroke-width="1.300"/><path d="M50 54.300v10.400M46.300 56.700h7.400m-8.700 4.300c1.400 2.600 3 3.700 5 3.700s3.600-1.100 5-3.700" stroke="#5b3a16" stroke-width="1.500" stroke-linecap="round" fill="none"/>`,
  close: '<path d="m37 37 26 26m0-26L37 63" fill="none" stroke="#fdf0cf" stroke-width="6.500" stroke-linecap="round"/>',
  land: '<path d="M50 30v33m-13-13 13 13 13-13M35 71h30" fill="none" stroke="#fdf0cf" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
};

// The gauge reads from the heart outward. Its parts are moved by whoever owns the health.
export const gauge = () => `<svg class="gauge" viewBox="0 0 332 72" aria-hidden="true">
  <path d="M34 19H311q9 0 14.500 7.200L331 36l-5.500 9.800Q320 53 311 53H34z" fill="#140c06" opacity=".62"/>
  <path d="M34 20.800H310.500q8 0 13.200 6.600L329 36l-5.300 8.600q-5.200 6.600-13.200 6.600H34z" fill="url(#brass)"/>
  <path d="M34 25H309.500q6.500 0 10.600 5.300L324 36l-3.900 5.700Q316 47 309.500 47H34z" fill="#20120a"/>
  <g clip-path="url(#trough)">
    <path d="M34 26h290v20H34z" fill="#1c0b0a"/>
    <g class="ghost"><path d="M34 26h290v20H34z" fill="#ffe2a8"/></g>
    <g class="fill"><path d="M34 26h290v20H34z" fill="url(#blood)"/><path d="M34 28.200h290v3.400H34z" fill="#fff" opacity=".34"/></g>
    <path d="M34 26h290v4H34z" fill="#000" opacity=".28"/>
    <g fill="#160907" opacity=".62"><path d="M132.400 26h1.800v20h-1.800zM195.600 26h1.800v20h-1.800zM258.900 26h1.800v20h-1.800z"/></g>
  </g>
  <circle cx="316" cy="36" r="2.300" fill="#4b2d11"/><circle cx="316" cy="35.500" r="1.600" fill="#ffe3a4"/>
  <g transform="scale(.72)">${rim(`<path class="heart" d="${HEART}" fill="url(#blood)" stroke="#3b0a0b" stroke-width="2"/>
    <path class="heart" d="M33 42c0-5 3-8 7-8" fill="none" stroke="#fff" stroke-width="3.600" stroke-linecap="round" opacity=".62"/>`)}</g>
</svg>`;
// Where the blood begins and ends inside that drawing, so an empty gauge is empty and a scratch shows.
export const GAUGE = {from: 70, to: 323, width: 332};

// A cast corner for a chest. Four of them are turned into place by the style sheet.
export const corner = () => `<svg class="corner" viewBox="0 0 80 80" aria-hidden="true">
  <path d="M4 20Q4 4 20 4H62q12 0 13 8 .500 7-9 8.500-9 1-12 6-4 8-14 9-4 .500-4.500 4.500-1 10-9 14-5 3-6 12-1.500 9.500-8.500 9Q4 74 4 62z" fill="url(#brass)" stroke="#2c1a0a" stroke-width="1.800" stroke-linejoin="round"/>
  <path d="M10 22q0-12 12-12h38M10 28v32" fill="none" stroke="#fff0c4" stroke-width="1.600" stroke-linecap="round" opacity=".6"/>
  ${[[17,17,3.600],[59,12.500,2.700],[12.500,59,2.700]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r+.900}" fill="#4b2d11"/><circle cx="${x}" cy="${y-.600}" r="${r}" fill="#ffe3a4"/>`).join('')}
</svg>`;
