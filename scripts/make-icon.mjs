// Renders the Luffy-clicky app icon (build/icon.png) from inline SVG.
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="512" height="512">
  <defs>
    <radialGradient id="sun" cx="50%" cy="32%" r="78%">
      <stop offset="0%" stop-color="#ffe999"/>
      <stop offset="55%" stop-color="#ffb52e"/>
      <stop offset="100%" stop-color="#df5a1f"/>
    </radialGradient>
    <linearGradient id="vest" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f04434"/>
      <stop offset="100%" stop-color="#a81717"/>
    </linearGradient>
    <clipPath id="clip"><circle cx="128" cy="128" r="100"/></clipPath>
  </defs>
  <rect x="8" y="8" width="240" height="240" rx="56" fill="#0b2138"/>
  <rect x="8" y="8" width="240" height="240" rx="56" fill="none" stroke="#ffc93c" stroke-width="8"/>
  <circle cx="128" cy="128" r="100" fill="url(#sun)"/>
  <g clip-path="url(#clip)">
    <g transform="translate(28 28)">
      <path d="M0 156 Q30 142 60 156 T120 156 T180 156 T240 156 V200 H0 Z" fill="#1d72bd" opacity="0.9"/>
      <path d="M26 206 Q32 156 76 144 L124 144 Q168 156 174 206 Z" fill="url(#vest)"/>
      <path d="M76 144 L100 178 L124 144 L112 140 L100 158 L88 140 Z" fill="#f6cf9a"/>
      <rect x="84" y="118" width="32" height="34" rx="12" fill="#e5a565"/>
      <circle cx="57" cy="99" r="7.5" fill="#e9ad6c"/>
      <circle cx="143" cy="99" r="7.5" fill="#e9ad6c"/>
      <ellipse cx="100" cy="95" rx="42" ry="44" fill="#f6c384"/>
      <path d="M57 82 Q51 104 62 118 Q59 100 70 86 Z" fill="#1a1a22"/>
      <path d="M143 82 Q149 104 138 118 Q141 100 130 86 Z" fill="#1a1a22"/>
      <ellipse cx="84" cy="96" rx="6" ry="8.2" fill="#1a1a22"/>
      <ellipse cx="116" cy="96" rx="6" ry="8.2" fill="#1a1a22"/>
      <circle cx="86" cy="93" r="2.3" fill="#ffffff"/>
      <circle cx="118" cy="93" r="2.3" fill="#ffffff"/>
      <path d="M72 107 L82 110 M73 113 L81 108" stroke="#a35a30" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M71 111 Q100 144 129 111 Q100 124 71 111 Z" fill="#ffffff" stroke="#5b2a17" stroke-width="3.4" stroke-linejoin="round"/>
      <path d="M68 114 q-4 3 -3 8 M132 114 q4 3 3 8" fill="none" stroke="#5b2a17" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M52 58 Q58 14 100 12 Q142 14 148 58 Q100 42 52 58 Z" fill="#ffd24a" stroke="#a86d12" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M74 28 Q100 44 126 28" fill="none" stroke="#e0a52a" stroke-width="2.2"/>
      <path d="M54 51 Q100 34 146 51 L146 60 Q100 43 54 60 Z" fill="#d92b2b" stroke="#9e1a17" stroke-width="2"/>
      <ellipse cx="100" cy="60" rx="74" ry="17" fill="#ffd24a" stroke="#a86d12" stroke-width="3.5"/>
      <path d="M32 59 Q100 73 168 59" fill="none" stroke="#e9b32f" stroke-width="2.2"/>
    </g>
  </g>
  <circle cx="128" cy="128" r="100" fill="none" stroke="#ffd65a" stroke-width="4" opacity="0.85"/>
</svg>`;

const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 512 } });
const png = resvg.render().asPng();
const outDir = resolve(root, 'build');
mkdirSync(outDir, { recursive: true });
const outFile = resolve(outDir, 'icon.png');
writeFileSync(outFile, png);
console.log(`Wrote ${outFile} (${png.length} bytes)`);
