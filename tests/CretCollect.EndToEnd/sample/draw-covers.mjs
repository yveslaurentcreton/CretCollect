// Draws the covers of the catalogue into covers/, as WebP. They are drawn once and kept, because the letters come from
// the fonts of the machine:
//
//   npm run covers
//
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const gothic = "'URW Gothic', 'Century Gothic', sans-serif";
const book = "'C059', 'Century Schoolbook', Georgia, serif";
const palatino = "'P052', 'Palatino', Georgia, serif";
const narrow = "'Liberation Sans Narrow', 'Nimbus Sans Narrow', 'Arial Narrow', sans-serif";
const sans = "'Liberation Sans', Arial, sans-serif";

const range = (count, make) => Array.from({ length: count }, (_, index) => make(index)).join('');
const text = (x, y, size, content, options = {}) => {
  const { fill = '#fff', font = gothic, weight = 700, anchor = 'start', spacing = 0, style = 'normal', extra = '' } = options;
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-family="${font}" font-weight="${weight}" text-anchor="${anchor}" letter-spacing="${spacing}" font-style="${style}" ${extra}>${content.replaceAll('&', '&amp;')}</text>`;
};
const gradient = (id, stops, turned = false) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${turned ? 1 : 0}" y2="${turned ? 0 : 1}">${stops.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`).join('')}</linearGradient>`;
const strip = (width, label, color, ink = '#fff') => `<rect width="${width}" height="58" fill="${color}"/>${text(24, 39, 25, label, { fill: ink, font: sans, spacing: 0.5 })}`;
const maker = (x, y, name, fill = '#fff', anchor = 'start') => text(x, y, 17, name, { fill, font: sans, weight: 700, spacing: 1.5, anchor });

function skyHarbour(frame = '') {
  const waves = range(9, (i) => `<rect x="${300 - (210 - i * 15)}" y="${590 + i * 22}" width="${(210 - i * 15) * 2}" height="7" rx="3.5" fill="#ffd9a0" opacity="${0.75 - i * 0.07}"/>`);
  const pier = (x, y, w) => `<path d="M${x} ${y}h${w}v12h-${w}z M${x + 10} ${y + 12}v34h8v-34z M${x + w - 18} ${y + 12}v34h8v-34z" fill="#3b1c4a"/>`;
  const ship = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="86" ry="30" fill="#fff4de"/><path d="M-86 0a86 30 0 0 0 172 0z" fill="#f2a65a"/><path d="M60 -8l44 -26v52l-44 -26z" fill="#3b1c4a"/><rect x="-26" y="26" width="52" height="15" rx="6" fill="#3b1c4a"/></g>`;
  return [600, 851, `<defs>${gradient('sky', [[0, '#3d2466'], [0.42, '#c4476b'], [0.66, '#ff9a56'], [0.67, '#7a2f63'], [1, '#2a1745']])}</defs>
    <rect width="600" height="851" fill="url(#sky)"/><circle cx="300" cy="470" r="150" fill="#ffd27a"/><rect y="570" width="600" height="281" fill="#43204f"/>${waves}
    ${ship(150, 330, 1)}${ship(455, 255, 0.62)}${pier(20, 540, 170)}${pier(430, 552, 150)}
    ${text(300, 690, 74, 'SKY', { anchor: 'middle', spacing: 18 })}${text(300, 762, 74, 'HARBOUR', { anchor: 'middle', spacing: 3 })}
    ${maker(300, 822, 'CONTOSO GAMES', '#ffd9a0', 'middle')}${strip(600, 'PlayStation 2', '#1b2a6b')}${frame}`];
}

function nightFerry() {
  const windows = range(11, (i) => `<rect x="${168 + i * 25}" y="486" width="14" height="14" rx="2" fill="#ffe08a"/>`) + range(7, (i) => `<rect x="${218 + i * 25}" y="450" width="14" height="14" rx="2" fill="#ffe08a"/>`);
  const water = range(16, (i) => `<rect x="${(i * 97) % 520}" y="${585 + i * 15}" width="${60 + ((i * 53) % 90)}" height="4" rx="2" fill="#7fb2ff" opacity="${0.55 - i * 0.025}"/>`);
  const stars = range(46, (i) => `<circle cx="${(i * 137) % 600}" cy="${80 + ((i * 71) % 300)}" r="${1 + (i % 3) * 0.7}" fill="#fff" opacity="0.8"/>`);
  return [600, 851, `<rect width="600" height="851" fill="#0c1738"/>${stars}<circle cx="430" cy="235" r="78" fill="#f6efcf"/><circle cx="400" cy="218" r="70" fill="#0c1738"/>
    <rect y="560" width="600" height="291" fill="#081027"/>${water}<path d="M90 510h430l-52 62H142z" fill="#e6533c"/><path d="M150 478h300v32H150z M205 442h190v36H205z" fill="#f4f1ea"/><path d="M290 372h54v70h-54z" fill="#e6533c"/><path d="M290 388h54v14h-54z" fill="#f4f1ea"/>${windows}
    ${text(40, 690, 60, 'NIGHT FERRY', { font: narrow, spacing: 1 })}${text(40, 758, 60, 'EXPRESS', { font: narrow, spacing: 1, fill: '#ffe08a' })}${maker(40, 815, 'CONTOSO GAMES', '#7fb2ff')}${strip(600, 'GameCube', '#4a3f94')}`];
}

function copperValley() {
  return [851, 600, `<defs>${gradient('dust', [[0, '#ffe1a8'], [1, '#f08a3c']])}</defs><rect width="851" height="600" fill="url(#dust)"/><circle cx="640" cy="170" r="76" fill="#fff2cf"/>
    <path d="M0 300l120-90 130 70 160-120 170 130 120-70 151 90v290H0z" fill="#d9682b"/><path d="M0 370l180-80 190 90 200-100 281 110v210H0z" fill="#a8431c"/><path d="M0 450l240-70 260 80 351-60v200H0z" fill="#6e2711"/>
    <path d="M420 600C300 540 640 500 520 450S380 420 455 395l14 4c-50 26 130 40 170 78s-150 70 20 123z" fill="#f7cf95"/>
    <g transform="translate(470 500) rotate(-8)"><rect x="-58" y="-24" width="116" height="34" rx="9" fill="#1f6f78"/><path d="M-30-24l14-24h40l22 24z" fill="#e9f3f2"/><circle cx="-34" cy="12" r="14" fill="#22130c"/><circle cx="36" cy="12" r="14" fill="#22130c"/></g>
    <g transform="translate(46 180) rotate(-5)">${text(0, 0, 84, 'COPPER VALLEY', { font: narrow, style: 'italic', fill: '#6e2711' })}${text(4, 84, 104, 'RALLY', { font: narrow, style: 'italic', fill: '#fff' })}</g>${maker(46, 566, 'CONTOSO GAMES', '#f7cf95')}${strip(851, 'Nintendo 64', '#1c5a2e')}`];
}

function mossAndEmber() {
  const tree = (x, y, h, fill) => `<path d="M${x} ${y}l${h * 0.3} ${h}h-${h * 0.6}z" fill="${fill}"/>`;
  const rows = range(12, (i) => tree(-20 + i * 58, 330 + ((i * 47) % 60), 420, '#1f4a3a')) + range(10, (i) => tree(10 + i * 70, 470 + ((i * 31) % 70), 420, '#143429')) + range(8, (i) => tree(-10 + i * 90, 640 + ((i * 53) % 60), 400, '#0a1f19'));
  const sparks = range(26, (i) => `<circle cx="${220 + ((i * 61) % 170)}" cy="${260 + ((i * 83) % 420)}" r="${2 + (i % 4)}" fill="#ffb14a" opacity="${0.4 + (i % 5) * 0.12}"/>`);
  return [600, 971, `<defs>${gradient('dusk', [[0, '#c9dcae'], [0.6, '#5f9c78'], [1, '#143429']])}<radialGradient id="glow"><stop offset="0" stop-color="#ffcf6b"/><stop offset="0.35" stop-color="#ff8a2b" stop-opacity="0.85"/><stop offset="1" stop-color="#ff8a2b" stop-opacity="0"/></radialGradient></defs>
    <rect width="600" height="971" fill="url(#dusk)"/>${rows}<circle cx="300" cy="640" r="230" fill="url(#glow)"/><path d="M300 560c44 52 52 78 52 104a52 52 0 0 1-104 0c0-30 34-40 52-104z" fill="#fff0c2"/>${sparks}
    <path d="M286 800q14-46 28 0l10 90h-48z" fill="#071410"/><circle cx="300" cy="770" r="13" fill="#071410"/>
    ${text(300, 190, 92, 'Moss', { font: palatino, anchor: 'middle', fill: '#0d2a20' })}${text(300, 268, 78, '& Ember', { font: palatino, anchor: 'middle', style: 'italic', fill: '#0d2a20' })}${maker(300, 930, 'CONTOSO GAMES', '#c9dcae', 'middle')}${strip(600, 'Nintendo Switch', '#d8232a')}`];
}

function orbitJanitor() {
  const stars = range(60, (i) => `<rect x="${(i * 149) % 851}" y="${70 + ((i * 89) % 520)}" width="4" height="4" fill="${i % 7 === 0 ? '#ffe45e' : '#fff'}"/>`);
  return [851, 600, `<rect width="851" height="600" fill="#24104f"/>${stars}<circle cx="655" cy="395" r="150" fill="#ff5d8f"/><path d="M505 395a150 150 0 0 0 300 0z" fill="#d43a75"/><ellipse cx="655" cy="395" rx="245" ry="44" fill="none" stroke="#ffe45e" stroke-width="16" transform="rotate(-14 655 395)"/><path d="M515 372a150 150 0 0 1 284-18" fill="none" stroke="#ff5d8f" stroke-width="30"/>
    <g transform="translate(250 430) rotate(24)"><rect x="-6" y="-120" width="12" height="170" fill="#c98b4a"/><path d="M-46 50h92l16 62h-124z" fill="#ffe45e"/>${range(6, (i) => `<path d="M${-36 + i * 15} 60v48" stroke="#d9a820" stroke-width="4"/>`)}<circle cx="0" cy="-140" r="38" fill="#e8f4ff"/><circle cx="0" cy="-140" r="26" fill="#36c5f0"/></g>
    ${text(44, 176, 92, 'ORBIT', { fill: '#ffe45e', spacing: 4 })}${text(44, 264, 92, 'JANITOR', { fill: '#fff', spacing: 2 })}${maker(44, 566, 'CONTOSO GAMES', '#ff9fc0')}${strip(851, 'Super Nintendo', '#6b6b78')}`];
}

function fjordRiders(label = '') {
  return [600, 600, `<defs>${gradient('ice', [[0, '#0b5fa5'], [0.55, '#8fd3f4'], [1, '#e8fbff']])}</defs><rect width="600" height="600" fill="url(#ice)"/>
    <path d="M0 330l110-170 70 90 90-150 120 190 70-80 140 120v90H0z" fill="#f7fdff"/><path d="M110 160l40 92-34-14-30 22z M270 100l52 112-44-20-32 28z M460 210l34 58-30-10-24 14z" fill="#5a9cc9"/>
    <rect y="350" width="600" height="250" fill="#0d6fae"/><path d="M0 350h600l-90 60H60z" fill="#bfeaff" opacity="0.5"/><path d="M40 560q200-120 520-90" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round"/>
    <g transform="translate(410 440) rotate(-10)"><path d="M-80 20h150l28-26H-50z" fill="#ff3b30"/><circle cx="-6" cy="-52" r="17" fill="#ffd400"/><path d="M-22-36h30l22 32h-62z" fill="#14213d"/></g>
    <g transform="skewX(-12)">${text(150, 150, 82, 'FJORD', { font: narrow, fill: '#ffd400', extra: 'stroke="#14213d" stroke-width="10" paint-order="stroke"' })}${text(150, 228, 82, 'RIDERS', { font: narrow, fill: '#fff', extra: 'stroke="#14213d" stroke-width="10" paint-order="stroke"' })}${text(420, 228, 82, '98', { font: narrow, fill: '#ff3b30', extra: 'stroke="#14213d" stroke-width="10" paint-order="stroke"' })}</g>${strip(600, 'PlayStation', '#2b2b2b')}${label}`];
}

function lanternTactics(frame = '') {
  const lamp = (x, y, s, color) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="70" fill="${color}" opacity="0.18"/><circle r="44" fill="${color}" opacity="0.3"/><path d="M-20-24h40l8 40-10 14h-36l-10-14z" fill="${color}"/><path d="M-12-34h24v10h-24z" fill="#231a33"/></g>`;
  const grid = range(9, (i) => `<path d="M${-60 + i * 90} 660L${190 + i * 28} 360" stroke="#6d5a99" stroke-width="3"/>`) + range(6, (i) => `<path d="M0 ${380 + i * i * 9 + i * 8}h600" stroke="#6d5a99" stroke-width="3"/>`);
  return [600, 648, `<rect width="600" height="648" fill="#231a33"/>${grid}${lamp(150, 470, 1, '#ffb52e')}${lamp(300, 400, 0.7, '#ff6f59')}${lamp(450, 480, 1.05, '#5ce1c5')}${lamp(370, 560, 1.2, '#ffb52e')}
    ${text(300, 180, 78, 'LANTERN', { anchor: 'middle', fill: '#ffe9b8', spacing: 3 })}${text(300, 246, 56, 'TACTICS', { anchor: 'middle', fill: '#ffb52e', spacing: 13 })}${maker(300, 624, 'CONTOSO GAMES', '#a793d6', 'middle')}${strip(600, 'Nintendo DS', '#8a8f98')}${frame}`];
}

function deepSignal() {
  const arcs = range(9, (i) => `<circle cx="300" cy="520" r="${40 + i * 46}" fill="none" stroke="${i % 3 === 0 ? '#ff4d3d' : '#19d3c5'}" stroke-width="${i % 3 === 0 ? 5 : 2.5}" opacity="${1 - i * 0.09}" stroke-dasharray="${i % 2 ? '8 14' : 'none'}"/>`);
  return [600, 851, `<rect width="600" height="851" fill="#050a10"/>${arcs}<path d="M300 520L520 280" stroke="#19d3c5" stroke-width="4"/><path d="M300 520L520 280A326 326 0 0 0 330 196z" fill="#19d3c5" opacity="0.16"/><circle cx="418" cy="390" r="9" fill="#ff4d3d"/><circle cx="300" cy="520" r="12" fill="#fff"/>
    ${text(40, 700, 62, 'DEEP', { font: sans, spacing: 10 })}${text(40, 764, 62, 'SIGNAL', { font: sans, spacing: 10 })}${text(560, 764, 128, '9', { font: sans, fill: '#ff4d3d', anchor: 'end' })}${maker(40, 818, 'CONTOSO GAMES', '#19d3c5')}${strip(600, 'Xbox 360', '#7ab51d')}`];
}

function tumbleTown() {
  const house = (x, y, w, h, turn, wall, roof) => `<g transform="translate(${x} ${y}) rotate(${turn})"><rect width="${w}" height="${h}" fill="${wall}"/><path d="M-12 0L${w / 2} -${w * 0.55}L${w + 12} 0z" fill="${roof}"/><rect x="${w * 0.36}" y="${h - 40}" width="${w * 0.28}" height="40" rx="8" fill="#5b3a1e"/><rect x="${w * 0.12}" y="${h * 0.2}" width="${w * 0.26}" height="${w * 0.26}" rx="4" fill="#fff"/><rect x="${w * 0.6}" y="${h * 0.2}" width="${w * 0.26}" height="${w * 0.26}" rx="4" fill="#fff"/></g>`;
  return [600, 851, `<rect width="600" height="851" fill="#8fdcff"/><circle cx="110" cy="190" r="48" fill="#ffe14d"/><path d="M0 700q300-70 600 0v151H0z" fill="#61c454"/>
    ${house(210, 560, 180, 170, 0, '#ff8c69', '#c2382b')}${house(205, 415, 170, 140, -7, '#ffd34d', '#e8871e')}${house(240, 285, 150, 130, 9, '#b58cf0', '#6a3fc0')}${house(70, 640, 110, 100, -4, '#ff9fd0', '#d6458c')}${house(430, 645, 110, 96, 5, '#6fd6c0', '#1c8f7c')}
    <g transform="rotate(-6 300 150)">${text(300, 140, 80, 'Tumble', { anchor: 'middle', fill: '#fff', extra: 'stroke="#e8512e" stroke-width="16" paint-order="stroke" stroke-linejoin="round"' })}${text(330, 212, 80, 'Town', { anchor: 'middle', fill: '#ffe14d', extra: 'stroke="#e8512e" stroke-width="16" paint-order="stroke" stroke-linejoin="round"' })}</g>${text(300, 800, 40, 'DELUXE', { anchor: 'middle', spacing: 14 })}${strip(600, 'Wii', '#f4f5f7', '#6d7580')}`];
}

function paperKingdom() {
  const fold = (points, fill) => `<path d="${points}z" fill="${fill}"/>`;
  return [600, 600, `<rect width="600" height="600" fill="#f8d9cf"/>${fold('M0 600L0 430L170 330L300 600', '#e98b7b')}${fold('M170 330L300 600L380 600L250 380', '#d66a5d')}${fold('M600 600L600 390L450 300L330 600', '#7f9fd6')}${fold('M450 300L330 600L280 600L400 360', '#5a7dbd')}
    ${fold('M300 250L240 460L300 430', '#fff')}${fold('M300 250L360 460L300 430', '#e6e2f2')}${fold('M240 460L300 430L360 460L300 540', '#c9c2e2')}${fold('M300 250L276 330L324 330', '#ffcf56')}
    ${text(300, 150, 60, 'PAPER', { anchor: 'middle', fill: '#4a3560', spacing: 8 })}${text(300, 212, 60, 'KINGDOM', { anchor: 'middle', fill: '#4a3560', spacing: 1 })}${text(556, 575, 74, '0', { anchor: 'end', fill: '#fff' })}${strip(600, 'Game Boy Advance', '#4b3fa8')}`];
}

function mapmakersTide() {
  const contour = range(11, (i) => `<path d="M-20 ${430 + i * 38}q${120 + i * 9} -${70 - i * 3} 260 0t380 ${-10 + i * 2}" fill="none" stroke="#1f5d73" stroke-width="${i % 4 === 0 ? 5 : 2}" opacity="${0.95 - i * 0.05}"/>`);
  return [600, 851, `<rect width="600" height="851" fill="#ece2c6"/><path d="M0 0h600v340q-160 90-300 30T0 400z" fill="#dcc99a"/>${contour}<path d="M300 300l-14 74h28z M300 470l-14-74h28z M215 385l74-14v28z M385 385l-74-14v28z" fill="#b3402f"/><circle cx="300" cy="385" r="12" fill="#1f3a44"/>
    ${text(300, 130, 34, 'THE', { font: book, anchor: 'middle', fill: '#1f3a44', spacing: 12 })}${text(300, 196, 62, "Mapmaker's", { font: book, anchor: 'middle', fill: '#1f3a44' })}${text(300, 262, 62, 'Tide', { font: book, anchor: 'middle', fill: '#1f3a44', style: 'italic' })}
    <rect y="790" width="600" height="61" fill="#1f3a44"/>${text(300, 830, 26, 'DVD', { font: sans, anchor: 'middle', spacing: 6, fill: '#ece2c6' })}`];
}

function nineWinters() {
  const trunks = range(9, (i) => `<path d="M${52 + i * 62} 200l${8 + (i % 3) * 3} 560h-${16 + (i % 3) * 6}z" fill="${['#1d3557', '#2c4a72', '#40628f'][i % 3]}"/><path d="M${52 + i * 62} ${330 + ((i * 41) % 90)}l${26} -40M${52 + i * 62} ${430 + ((i * 29) % 70)}l-${26} -36" stroke="#2c4a72" stroke-width="5"/>`);
  const snow = range(70, (i) => `<circle cx="${(i * 113) % 600}" cy="${(i * 67) % 760}" r="${1.5 + (i % 4)}" fill="#fff"/>`);
  return [600, 755, `<defs>${gradient('snow', [[0, '#c7d9e8'], [1, '#f6fafc']])}</defs><rect width="600" height="755" fill="url(#snow)"/>${trunks}<path d="M0 650q200-50 600 10v95H0z" fill="#fff"/>${snow}<path d="M392 628q12-44 24 0l8 48h-40z" fill="#c1121f"/><circle cx="404" cy="600" r="10" fill="#1d3557"/>
    ${text(300, 128, 44, 'NINE QUIET', { font: palatino, anchor: 'middle', fill: '#14213d', spacing: 10, weight: 400 })}${text(300, 182, 44, 'WINTERS', { font: palatino, anchor: 'middle', fill: '#14213d', spacing: 16, weight: 400 })}<rect width="600" height="46" fill="#0a58b5"/>${text(300, 32, 23, 'BLU-RAY', { font: sans, anchor: 'middle', spacing: 8 })}`];
}

function umbrellaThieves() {
  const umbrella = (x, y, r, a, b) => `<g transform="translate(${x} ${y})">${range(8, (i) => `<path d="M0 0L${(r * Math.cos((i * Math.PI) / 4)).toFixed(1)} ${(r * Math.sin((i * Math.PI) / 4)).toFixed(1)}A${r} ${r} 0 0 1 ${(r * Math.cos(((i + 1) * Math.PI) / 4)).toFixed(1)} ${(r * Math.sin(((i + 1) * Math.PI) / 4)).toFixed(1)}z" fill="${i % 2 ? a : b}"/>`)}<circle r="6" fill="#222"/></g>`;
  return [600, 755, `<rect width="600" height="755" fill="#ffc72c"/>${umbrella(140, 200, 104, '#e63946', '#fff')}${umbrella(410, 165, 88, '#1d3557', '#457b9d')}${umbrella(300, 335, 96, '#222', '#444')}${umbrella(505, 350, 72, '#2a9d8f', '#fff')}${umbrella(95, 420, 70, '#f77f00', '#fff')}
    ${text(40, 560, 40, 'THE', { font: gothic, fill: '#222' })}${text(40, 624, 68, 'UMBRELLA', { font: gothic, fill: '#222' })}${text(40, 692, 68, 'THIEVES', { font: gothic, fill: '#e63946' })}<rect width="600" height="46" fill="#111"/>${text(300, 32, 23, '4K ULTRA HD', { font: sans, anchor: 'middle', spacing: 8 })}`];
}

function stationNorthwind() {
  return [600, 851, `<defs>${gradient('fog', [[0, '#1b1f2a'], [0.7, '#4c5668'], [1, '#10131a']])}</defs><rect width="600" height="851" fill="url(#fog)"/><path d="M300 520L40 851h120L300 560l140 291h120z" fill="#0b0d12"/>${range(9, (i) => `<path d="M${270 - i * 24} ${580 + i * 32}h${60 + i * 48}" stroke="#2a303c" stroke-width="${5 + i}"/>`)}
    <path d="M0 330L220 430v110L0 640z M600 330L380 430v110l220 100z" fill="#141821"/>${range(4, (i) => `<rect x="${20 + i * 48}" y="${388 + i * 20}" width="22" height="${96 - i * 14}" fill="#ffb84d" opacity="0.85"/><rect x="${558 - i * 48}" y="${388 + i * 20}" width="22" height="${96 - i * 14}" fill="#ffb84d" opacity="0.5"/>`)}
    <circle cx="300" cy="350" r="66" fill="#f3efe2"/><circle cx="300" cy="350" r="66" fill="none" stroke="#0b0d12" stroke-width="10"/><path d="M300 350V306M300 350l30 18" stroke="#0b0d12" stroke-width="7" stroke-linecap="round"/><path d="M296 60h8v226h-8z" fill="#0b0d12"/>
    ${text(300, 170, 70, 'STATION', { font: narrow, anchor: 'middle', spacing: 10 })}${text(300, 236, 58, 'NORTHWIND', { font: narrow, anchor: 'middle', spacing: 6, fill: '#ffb84d' })}${text(300, 765, 30, 'SEASON ONE', { font: narrow, anchor: 'middle', spacing: 9 })}<rect y="790" width="600" height="61" fill="#ffb84d"/>${text(300, 830, 26, 'DVD', { font: sans, anchor: 'middle', spacing: 6, fill: '#10131a' })}`];
}

function harbourLamps() {
  const lights = range(13, (i) => `<circle cx="${36 + i * 44}" cy="${300 + Math.round(Math.sin(i * 1.3) * 14)}" r="9" fill="#ffd166"/><circle cx="${36 + i * 44}" cy="300" r="22" fill="#ffd166" opacity="0.2"/><rect x="${32 + i * 44}" y="350" width="8" height="${90 + ((i * 47) % 120)}" rx="4" fill="#ffd166" opacity="0.45"/>`);
  return [600, 600, `<rect width="600" height="600" fill="#0b3440"/><rect y="335" width="600" height="265" fill="#072731"/>${lights}${text(40, 110, 58, 'Harbour', { font: gothic, fill: '#f4ead5' })}${text(40, 172, 58, 'Lamps', { font: gothic, fill: '#f4ead5' })}${text(40, 560, 27, 'ROBIN SAMPLE', { font: gothic, fill: '#ffd166', spacing: 5 })}`];
}

function slowMachinery() {
  const gear = (x, y, r, teeth, fill, hole) => `<g transform="translate(${x} ${y})">${range(teeth, (i) => `<rect x="-${r * 0.12}" y="-${r * 1.18}" width="${r * 0.24}" height="${r * 0.4}" fill="${fill}" transform="rotate(${(i * 360) / teeth})"/>`)}<circle r="${r}" fill="${fill}"/><circle r="${r * 0.55}" fill="${hole}"/><circle r="${r * 0.2}" fill="${fill}"/></g>`;
  return [640, 640, `<rect width="640" height="640" fill="#e9d8b4"/>${gear(240, 330, 170, 16, '#c8502d', '#e9d8b4')}${gear(480, 200, 92, 12, '#3a3532', '#e9d8b4')}${gear(490, 470, 110, 14, '#d99a2b', '#e9d8b4')}${text(36, 78, 50, 'SLOW MACHINERY', { font: gothic, fill: '#3a3532', spacing: 1 })}${text(36, 612, 28, 'THE NIGHT TRAMS', { font: gothic, fill: '#3a3532', spacing: 8 })}`];
}

function paperBirds() {
  const bird = (x, y, s, a, b) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0l120-54-50 84z" fill="${a}"/><path d="M0 0l70 30-24 74z" fill="${b}"/><path d="M70 30l50-84 22 30z" fill="${b}"/></g>`;
  return [600, 600, `<rect width="600" height="600" fill="#f4efe4"/><rect width="190" height="600" fill="#1f5fd0"/>${bird(250, 330, 1.6, '#ef4b3f', '#b52a20')}${bird(230, 180, 0.9, '#1d1d1b', '#4a4a46')}${bird(400, 480, 0.8, '#1f5fd0', '#123f92')}
    <g transform="translate(66 560) rotate(-90)">${text(0, 0, 62, 'paper birds', { font: gothic })}${text(0, 78, 62, 'in major', { font: gothic, fill: '#f4d35e' })}</g>${text(566, 60, 25, 'ALEX EXAMPLE TRIO', { font: sans, fill: '#1d1d1b', anchor: 'end', spacing: 2 })}`];
}

function blueHour() {
  const waves = range(7, (i) => `<path d="M${320 - 60 - i * 34} ${250 - i * 6}a${70 + i * 34} ${70 + i * 34} 0 0 1 ${120 + i * 68} 0" fill="none" stroke="#ffb3c7" stroke-width="5" opacity="${0.95 - i * 0.12}"/>`);
  return [640, 640, `<defs>${gradient('hour', [[0, '#101b4d'], [0.6, '#3557b7'], [0.8, '#f08fa8'], [1, '#ffd0a8']])}</defs><rect width="640" height="640" fill="url(#hour)"/>${waves}<path d="M320 240l56 330H264z" fill="none" stroke="#0a1030" stroke-width="9"/>${range(6, (i) => `<path d="M${312 - i * 8} ${290 + i * 46}h${16 + i * 16}" stroke="#0a1030" stroke-width="6"/>`)}<circle cx="320" cy="236" r="12" fill="#fff"/><path d="M0 570h640v70H0z" fill="#0a1030"/>
    ${text(320, 74, 40, 'BLUE HOUR BROADCAST', { font: narrow, anchor: 'middle', spacing: 7 })}${text(320, 616, 27, 'VELVET MERIDIAN', { font: narrow, anchor: 'middle', spacing: 12, fill: '#ffb3c7' })}`];
}

function lampAtGreyPoint() {
  return [560, 850, `<rect width="560" height="850" fill="#c9ccd1"/><path d="M286 330L560 210v220L286 362z" fill="#f7d35c" opacity="0.9"/><path d="M286 330L0 250v190l286-78z" fill="#f7d35c" opacity="0.55"/><path d="M250 370h72l24 300H226z" fill="#f5f3ee"/><path d="M244 440h84l5 60h-94z M234 565h104l5 60H229z" fill="#b13a2c"/><rect x="240" y="352" width="92" height="20" fill="#2a2d34"/><rect x="258" y="306" width="56" height="46" fill="#ffe89a"/><path d="M248 306l38-36 38 36z" fill="#2a2d34"/><path d="M0 700q150-90 300-40t260-10v200H0z" fill="#3b4048"/><path d="M0 780q160-40 320 0t240-10v80H0z" fill="#23262c"/>
    ${text(280, 96, 40, 'The Lamp at', { font: book, anchor: 'middle', fill: '#23262c', style: 'italic', weight: 400 })}${text(280, 168, 68, 'Grey Point', { font: book, anchor: 'middle', fill: '#23262c' })}${text(280, 818, 28, 'ALEX EXAMPLE', { font: book, anchor: 'middle', spacing: 6 })}`];
}

function quietClouds() {
  const cloud = (x, y, s, fill) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}"><circle cx="-54" r="38"/><circle cx="-8" cy="-26" r="52"/><circle cx="48" cy="-6" r="42"/><rect x="-92" y="-4" width="182" height="42" rx="21"/></g>`;
  const note = (x, y, label) => `<path d="M${x} ${y}h-46" stroke="#38536b" stroke-width="2"/>${text(x + 8, y + 6, 18, label, { font: book, fill: '#38536b', style: 'italic', weight: 400 })}`;
  return [580, 850, `<rect width="580" height="850" fill="#f3ead8"/><rect x="26" y="26" width="528" height="798" fill="none" stroke="#38536b" stroke-width="3"/>${cloud(200, 400, 1.15, '#9cc3d9')}${cloud(330, 540, 0.9, '#c7dde8')}${cloud(180, 660, 1, '#6d9cb8')}${note(372, 390, 'cumulus')}${note(470, 540, 'stratus')}${note(330, 662, 'altus')}
    ${text(290, 118, 32, 'A FIELD GUIDE TO', { font: book, anchor: 'middle', fill: '#38536b', spacing: 5, weight: 400 })}${text(290, 192, 60, 'Quiet Clouds', { font: book, anchor: 'middle', fill: '#24384a' })}<path d="M210 226h160" stroke="#c8893b" stroke-width="4"/>${text(290, 786, 26, 'ROBIN SAMPLE', { font: book, anchor: 'middle', fill: '#24384a', spacing: 6 })}`];
}

function saltLedger() {
  const crystal = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}"><path d="M0-90L60-30 40 80H-40L-60-30z" fill="#f4efe9"/><path d="M0-90L60-30 0 0z" fill="#dfd3c8"/><path d="M0 0L60-30 40 80z" fill="#c9b8aa"/><path d="M0 0L-60-30-40 80H40z" fill="#fffaf4" opacity="0.6"/></g>`;
  return [560, 850, `<rect width="560" height="850" fill="#5c1420"/><path d="M0 850V600l140-60 160 70 260-90v330z" fill="#3a0a14"/>${crystal(280, 470, 1.9, 1)}${crystal(120, 620, 0.8, 0.9)}${crystal(440, 640, 1, 0.9)}${crystal(225, 690, 0.55, 0.8)}
    ${text(280, 110, 40, 'THE SALT', { font: palatino, anchor: 'middle', fill: '#f0d9a8', spacing: 10 })}${text(280, 186, 72, 'LEDGER', { font: palatino, anchor: 'middle', fill: '#f0d9a8', spacing: 7 })}${text(280, 230, 21, 'THE LEDGER CYCLE · 1', { font: palatino, anchor: 'middle', fill: '#d9a86c', spacing: 4, weight: 400 })}${text(280, 812, 28, 'ALEX EXAMPLE', { font: palatino, anchor: 'middle', fill: '#f0d9a8', spacing: 6 })}`];
}

function smallEngines() {
  const fields = range(7, (i) => `<path d="M0 ${230 + i * 95}h560v96H0z" fill="${['#b9c95c', '#8fb04a', '#d9c75a', '#6f9a46'][i % 4]}"/>`);
  return [560, 850, `<rect width="560" height="850" fill="#f2e9d0"/>${fields}<path d="M420 210C120 330 500 430 250 560S400 760 180 860h150C540 760 300 700 450 580S260 360 560 260V210z" fill="#2f7fa3"/><g transform="translate(352 470) rotate(28)"><path d="M-16-34q16-24 32 0v62h-32z" fill="#e4572e"/><rect x="-9" y="-12" width="18" height="24" fill="#fff"/></g><path d="M340 520q-20 44-50 60M366 528q-4 50-26 76" stroke="#d8eef5" stroke-width="5" fill="none"/>
    ${text(36, 84, 48, 'Small Engines,', { font: gothic, fill: '#26323a' })}${text(36, 146, 48, 'Large Rivers', { font: gothic, fill: '#2f7fa3' })}${text(36, 192, 23, 'ROBIN SAMPLE', { font: gothic, fill: '#26323a', spacing: 5 })}`];
}

function glasshouseOrchard() {
  const panes = range(7, (i) => `<path d="M${70 + i * 73} ${430 - Math.round(Math.sin((i / 6) * Math.PI) * 130)}V740" stroke="#e8f3ec" stroke-width="6"/>`) + range(4, (i) => `<path d="M70 ${480 + i * 65}h440" stroke="#e8f3ec" stroke-width="5"/>`);
  const fruit = range(17, (i) => `<circle cx="${110 + ((i * 97) % 370)}" cy="${470 + ((i * 59) % 230)}" r="${15 + (i % 3) * 4}" fill="${i % 4 === 0 ? '#f2c14e' : '#ee7b30'}"/>`);
  const leaves = range(26, (i) => `<ellipse cx="${96 + ((i * 71) % 390)}" cy="${460 + ((i * 43) % 250)}" rx="24" ry="11" fill="${i % 2 ? '#2d6a4f' : '#40916c'}" transform="rotate(${(i * 37) % 180} ${96 + ((i * 71) % 390)} ${460 + ((i * 43) % 250)})"/>`);
  return [580, 850, `<rect width="580" height="850" fill="#163d31"/>${leaves}${fruit}<path d="M70 430Q290 170 510 430" fill="none" stroke="#e8f3ec" stroke-width="7"/>${panes}<rect y="740" width="580" height="110" fill="#0f2b22"/>
    ${text(290, 92, 34, 'THE GLASSHOUSE', { font: palatino, anchor: 'middle', fill: '#e8f3ec', spacing: 7 })}${text(290, 164, 70, 'Orchard', { font: palatino, anchor: 'middle', fill: '#f2c14e', style: 'italic' })}${text(290, 800, 23, 'ALEX EXAMPLE · ROBIN SAMPLE', { font: palatino, anchor: 'middle', fill: '#e8f3ec', spacing: 3 })}`];
}

function controller() {
  return [640, 480, `<rect width="640" height="480" fill="#fff"/><path d="M170 130h300c70 0 104 70 118 170 8 62-60 86-96 34l-34-48H182l-34 48c-36 52-104 28-96-34 14-100 48-170 118-170z" fill="#23262d"/><path d="M170 130h300c40 0 70 24 90 64H80c20-40 50-64 90-64z" fill="#343943"/><circle cx="190" cy="206" r="36" fill="#14161a"/><circle cx="190" cy="206" r="24" fill="#4a505c"/><circle cx="392" cy="262" r="36" fill="#14161a"/><circle cx="392" cy="262" r="24" fill="#4a505c"/><path d="M236 244h20v-20h20v20h20v20h-20v20h-20v-20h-20z" fill="#14161a"/>${[['450', '176', '#f2b134'], ['482', '206', '#e4572e'], ['450', '236', '#2fa866'], ['418', '206', '#3a7bd5']].map(([x, y, fill]) => `<circle cx="${x}" cy="${y}" r="14" fill="${fill}"/>`).join('')}<circle cx="320" cy="180" r="13" fill="#f2b134"/>`];
}

const frame = (width, height, color, label, ink) => `<rect x="9" y="9" width="${width - 18}" height="${height - 18}" fill="none" stroke="${color}" stroke-width="18"/><rect x="${width - 214}" y="74" width="190" height="42" rx="4" fill="${color}"/>${text(width - 119, 103, 24, label, { font: sans, anchor: 'middle', fill: ink, spacing: 3 })}`;

const covers = {
  'sky-harbour': skyHarbour(),
  'sky-harbour-platinum': skyHarbour(frame(600, 851, '#c9ced6', 'PLATINUM', '#2b2f36')),
  'night-ferry-express': nightFerry(),
  'copper-valley-rally': copperValley(),
  'moss-and-ember': mossAndEmber(),
  'orbit-janitor': orbitJanitor(),
  'fjord-riders': fjordRiders(),
  'fjord-riders-french': fjordRiders(`<rect x="372" y="540" width="228" height="38" fill="#14213d"/>${text(486, 567, 21, 'VERSION FRANÇAISE', { font: sans, anchor: 'middle' })}`),
  'lantern-tactics': lanternTactics(),
  'lantern-tactics-gold': lanternTactics(frame(600, 648, '#d9a520', 'GOLD', '#2a1c00')),
  'deep-signal-nine': deepSignal(),
  'tumble-town': tumbleTown(),
  'paper-kingdom': paperKingdom(),
  'mapmakers-tide': mapmakersTide(),
  'nine-quiet-winters': nineWinters(),
  'umbrella-thieves': umbrellaThieves(),
  'station-northwind': stationNorthwind(),
  'harbour-lamps': harbourLamps(),
  'slow-machinery': slowMachinery(),
  'paper-birds': paperBirds(),
  'blue-hour-broadcast': blueHour(),
  'lamp-at-grey-point': lampAtGreyPoint(),
  'quiet-clouds': quietClouds(),
  'salt-ledger': saltLedger(),
  'small-engines': smallEngines(),
  'glasshouse-orchard': glasshouseOrchard(),
  controller: controller(),
};

const folder = new URL('./covers/', import.meta.url);
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, [width, height, drawing]] of Object.entries(covers)) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${drawing}</svg>`);
  const png = (await page.screenshot({ type: 'png' })).toString('base64');
  const webp = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = `data:image/png;base64,${source}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.84).split(',')[1];
  }, png);
  writeFileSync(new URL(`${name}.webp`, folder), Buffer.from(webp, 'base64'));
}
await browser.close();
console.log(`${Object.keys(covers).length} covers drawn.`);
