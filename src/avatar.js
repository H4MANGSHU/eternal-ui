'use strict';
// Deterministic, CSP-safe Snapchat/Bitmoji-inspired round cartoon character face SVG generator.
const crypto = require('crypto');

const BG = ['#FFFC00', '#7EE8FA', '#FFD6A5', '#CAFFBF', '#BDB2FF', '#FFADAD', '#A0C4FF', '#FDFFB6'];
const SKIN = ['#F7D0B6', '#EAC09E', '#D79E76', '#B87A54', '#8D5534', '#FBE0CE'];
const HAIR = ['#1E1B18', '#3B281E', '#6C4327', '#C88D48', '#8F2D2D', '#283655'];
const SHIRT = ['#111111', '#B81D33', '#2A6F97', '#2D6A4F', '#4A3F55', '#3D405B'];

function renderAvatar(seed) {
  const h = crypto.createHash('sha256').update(String(seed || 'eh')).digest();
  const bg = BG[h[0] % BG.length];
  const skin = SKIN[h[1] % SKIN.length];
  const hair = HAIR[h[2] % HAIR.length];
  const shirt = SHIRT[h[3] % SHIRT.length];
  const hairStyle = h[4] % 4;
  const glasses = (h[5] % 5) === 0;
  const blush = (h[6] % 2) === 0;
  const grin = (h[7] % 2) === 0;

  let hairBack = '';
  let hairFront = '';
  if (hairStyle === 0) {
    // Curly / puffy top
    hairBack = `<circle cx="22" cy="24" r="10" fill="${hair}"/><circle cx="42" cy="24" r="10" fill="${hair}"/><circle cx="32" cy="18" r="13" fill="${hair}"/>`;
    hairFront = `<path d="M18 28c2-9 26-9 28 0-4-4-10-5-14-4-5-1-10 0-14 4z" fill="${hair}"/>`;
  } else if (hairStyle === 1) {
    // Side-part swept
    hairFront = `<path d="M17 31c0-11 7-17 16-17 9 0 14 6 14 16-4-6-10-8-18-6-5 1-9 4-12 7z" fill="${hair}"/>`;
  } else if (hairStyle === 2) {
    // Bob / long framing
    hairBack = `<path d="M14 34c0-14 7-21 18-21s18 7 18 21v14H14V34z" fill="${hair}"/>`;
    hairFront = `<path d="M16 28c4-8 28-8 32 0-6-3-12-3-16 0-4-3-10-3-16 0z" fill="${hair}"/>`;
  } else {
    // Clean fade / crop
    hairFront = `<path d="M18 27c1-9 6-13 14-13s13 4 14 13c-4-4-9-5-14-5s-10 1-14 5z" fill="${hair}"/>`;
  }

  const eyeSvg = `<circle cx="26" cy="33" r="2.2" fill="#161616"/><circle cx="38" cy="33" r="2.2" fill="#161616"/><circle cx="26.7" cy="32.2" r="0.7" fill="#fff"/><circle cx="38.7" cy="32.2" r="0.7" fill="#fff"/>`;
  const browSvg = `<path d="M23 28.5q3-1.6 6 0M35 28.5q3-1.6 6 0" stroke="${hair}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;
  const glassesSvg = glasses
    ? `<rect x="21.5" y="29.8" width="9" height="6.4" rx="2" fill="none" stroke="#161616" stroke-width="1.6"/><rect x="33.5" y="29.8" width="9" height="6.4" rx="2" fill="none" stroke="#161616" stroke-width="1.6"/><path d="M30.5 32.5h3" stroke="#161616" stroke-width="1.6"/>`
    : '';
  const blushSvg = blush
    ? `<ellipse cx="22.5" cy="37" rx="2.6" ry="1.4" fill="#ff7b89" opacity=".45"/><ellipse cx="41.5" cy="37" rx="2.6" ry="1.4" fill="#ff7b89" opacity=".45"/>`
    : '';
  const mouthSvg = grin
    ? `<path d="M26.5 40.5q5.5 5 11 0z" fill="#fff" stroke="#161616" stroke-width="1.2" stroke-linejoin="round"/>`
    : `<path d="M27.5 41q4.5 3.6 9 0" stroke="#161616" stroke-width="1.7" stroke-linecap="round" fill="none"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<clipPath id="c"><circle cx="32" cy="32" r="32"/></clipPath>` +
    `<g clip-path="url(#c)">` +
    `<circle cx="32" cy="32" r="32" fill="${bg}"/>` +
    hairBack +
    `<path d="M14 64c2-11 9-15 18-15s16 4 18 15z" fill="${shirt}"/>` +
    `<rect x="27" y="44" width="10" height="8" rx="4" fill="${skin}"/>` +
    `<circle cx="17.5" cy="34.5" r="3.2" fill="${skin}"/><circle cx="46.5" cy="34.5" r="3.2" fill="${skin}"/>` +
    `<rect x="18.5" y="18" width="27" height="30" rx="13.5" fill="${skin}"/>` +
    hairFront +
    browSvg +
    eyeSvg +
    blushSvg +
    `<path d="M31.5 35.5q.5 2 1.5 2" stroke="#000" stroke-opacity=".22" stroke-width="1.3" stroke-linecap="round" fill="none"/>` +
    mouthSvg +
    glassesSvg +
    `</g>` +
    `<circle cx="32" cy="32" r="31" fill="none" stroke="#111" stroke-opacity=".12" stroke-width="2"/>` +
    `</svg>`;
}

module.exports = { renderAvatar };
