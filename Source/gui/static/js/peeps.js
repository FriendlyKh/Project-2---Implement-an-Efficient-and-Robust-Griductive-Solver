/**
 * peeps.js — Hand-Drawn Editorial SVG Character Generator
 * =======================================================
 * Inspired by Nicky Case's "We Become What We Behold" (Circles & Squares)
 * and "The Evolution of Trust" (expressive minimal characters).
 *
 * Generates deterministic, crisp inline SVGs for every profession across
 * Griductive's 3x3, 4x4, and 5x5 puzzles with reactive expressions:
 *   - 'unknown'  : curious neutral dot eyes
 *   - 'hint'     : wide-eyed spotlight reaction
 *   - 'innocent' : beaming curved eyes + trust sparkle
 *   - 'criminal' : angled red furrowed brows + dramatic scowl + '!' accent
 */

(function (global) {
  'use strict';

  function hashString(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /**
   * Map 65+ puzzle professions to distinctive hand-drawn headwear & prop styles.
   */
  function getArchetype(profession) {
    const p = String(profession || '').trim().toLowerCase();
    const map = {
      // Security & Law Enforcement
      guard: 'helmet',
      quartermaster: 'helmet',
      detective: 'fedora',
      inspector: 'fedora',
      journalist: 'press',
      reporter: 'press',
      spy: 'spy',

      // Culinary
      cook: 'chef',
      chef: 'chef',
      baker: 'chef',

      // Medical & Science
      doctor: 'doctor',
      surgeon: 'doctor',
      nurse: 'nurse',
      pharmacist: 'nurse',
      scientist: 'scientist',
      chemist: 'scientist',
      forensic: 'scientist',
      researcher: 'scientist',
      astronaut: 'astronaut',

      // Law, Policy & Academics
      judge: 'judge',
      mediator: 'judge',
      diplomat: 'tophat',
      lawyer: 'glasses_tie',
      teacher: 'mortarboard',
      historian: 'mortarboard',
      mathematician: 'mortarboard',
      statistician: 'mortarboard',
      economist: 'mortarboard',
      archivist: 'glasses',
      curator: 'glasses',

      // Engineering, Craft & Construction
      architect: 'hardhat',
      engineer: 'hardhat',
      mason: 'hardhat',
      miner: 'miner',
      mechanic: 'cap',
      locksmith: 'loupe',
      watchmaker: 'loupe',
      optician: 'loupe',
      tailor: 'beret',

      // Travel & Navigation
      pilot: 'pilot',
      driver: 'pilot',
      navigator: 'captain',
      captain: 'captain',
      cartographer: 'explorer',

      // Nature & Earth
      farmer: 'strawhat',
      botanist: 'strawhat',
      florist: 'flower',
      geologist: 'explorer',
      zoologist: 'explorer',

      // Arts, Music & Literature
      painter: 'beret',
      artist: 'beret',
      sculptor: 'beret',
      poet: 'beret',
      author: 'glasses',
      writer: 'glasses',
      translator: 'glasses',
      actor: 'tophat',
      usher: 'cap',
      singer: 'music',
      violinist: 'music',
      xylophonist: 'music',

      // Business & Office
      clerk: 'glasses',
      analyst: 'glasses',
      broker: 'tophat',
      cryptographer: 'glasses',
    };
    return map[p] || 'classic';
  }

  function buildHeadgear(archetype, mood) {
    const isCrim = mood === 'criminal';
    const ink = '#1D1D24';
    const crimRed = '#E53946';

    switch (archetype) {
      case 'helmet':
        return `
          <path d="M16 24 C17 10 47 10 48 24 Z" fill="${isCrim ? crimRed : '#337EF7'}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M12 24 H52" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
          <circle cx="32" cy="17" r="2.4" fill="#FFE156" stroke="${ink}" stroke-width="1.6"/>
        `;

      case 'fedora':
        return `
          <path d="M18 22 L23 11 L32 14 L41 11 L46 22 Z" fill="${isCrim ? crimRed : '#C9B390'}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M10 22 H54" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
          <path d="M19 19 H45" stroke="${ink}" stroke-width="2.2"/>
        `;

      case 'press':
        return `
          <path d="M18 22 L23 11 L32 13.5 L41 11 L46 22 Z" fill="${isCrim ? crimRed : '#7B8AA1'}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M11 22 H53" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
          <rect x="37" y="13" width="9" height="6" rx="1.2" transform="rotate(-12 37 13)" fill="#FFFDF8" stroke="${ink}" stroke-width="1.8"/>
        `;

      case 'spy':
        return `
          <path d="M17 22 L22 10 H42 L47 22 Z" fill="${isCrim ? crimRed : '#2B2D3A'}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M9 22 H55" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
        `;

      case 'chef':
        return `
          <path d="M19 22 C14 15 21 8 27 11 C30 6 36 6 39 11 C45 8 51 15 45 22 Z" fill="${isCrim ? '#FFC2C7' : '#FFFDF8'}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M19 22 H45" stroke="${ink}" stroke-width="2.8"/>
        `;

      case 'doctor':
        return `
          <path d="M17 22 H47" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="32" cy="17.5" r="5.5" fill="#FFFDF8" stroke="${ink}" stroke-width="2.5"/>
          <circle cx="32" cy="17.5" r="2.1" fill="${isCrim ? crimRed : '#337EF7'}"/>
        `;

      case 'nurse':
        return `
          <path d="M20 22 L23 11 H41 L44 22 Z" fill="#FFFDF8" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M32 13.5 V19.5 M29 16.5 H35" stroke="${crimRed}" stroke-width="2.4" stroke-linecap="round"/>
        `;

      case 'scientist':
        return `
          <path d="M21 15 C24 7 29 12 32 7 C36 12 41 8 44 15" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
          <rect x="20" y="18" width="10" height="6" rx="2.5" fill="#9BD0FF" stroke="${ink}" stroke-width="2"/>
          <rect x="34" y="18" width="10" height="6" rx="2.5" fill="#9BD0FF" stroke="${ink}" stroke-width="2"/>
          <line x1="30" y1="21" x2="34" y2="21" stroke="${ink}" stroke-width="2"/>
        `;

      case 'astronaut':
        return `
          <circle cx="32" cy="34" r="19" fill="none" stroke="${isCrim ? crimRed : '#337EF7'}" stroke-width="2.6" stroke-dasharray="5 3"/>
          <path d="M47 17 L53 10" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
          <circle cx="53.5" cy="9.5" r="2.4" fill="#FFE156" stroke="${ink}" stroke-width="1.6"/>
        `;

      case 'judge':
        return `
          <path d="M16 25 C14 14 23 11 27 14 C30 10 34 10 37 14 C41 11 50 14 48 25 C46 31 48 36 46 38 M16 25 C18 31 16 36 18 38" fill="#EFECE4" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        `;

      case 'mortarboard':
        return `
          <polygon points="32,7 51,14.5 32,22 13,14.5" fill="${isCrim ? crimRed : '#2D3142'}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M48 16 V24.5" stroke="#FFE156" stroke-width="2.5" stroke-linecap="round"/>
          <circle cx="48" cy="25" r="2" fill="#FFE156" stroke="${ink}" stroke-width="1.3"/>
        `;

      case 'hardhat':
        return `
          <path d="M16 23 C17 11 47 11 48 23 Z" fill="${isCrim ? crimRed : '#FFE156'}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M12 23 H52" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
          <path d="M29 12 V22 M35 12 V22" stroke="${ink}" stroke-width="1.8"/>
        `;

      case 'miner':
        return `
          <path d="M16 23 C17 11 47 11 48 23 Z" fill="${isCrim ? crimRed : '#F49725'}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M12 23 H52" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
          <circle cx="32" cy="17" r="4" fill="#FFE156" stroke="${ink}" stroke-width="2"/>
        `;

      case 'pilot':
        return `
          <path d="M16 25 C17 12 47 12 48 25" fill="${isCrim ? crimRed : '#9C6B43'}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <ellipse cx="26.5" cy="19.5" rx="4.5" ry="3.2" fill="#FFF9D6" stroke="${ink}" stroke-width="2"/>
          <ellipse cx="37.5" cy="19.5" rx="4.5" ry="3.2" fill="#FFF9D6" stroke="${ink}" stroke-width="2"/>
          <line x1="31" y1="19.5" x2="33" y2="19.5" stroke="${ink}" stroke-width="2"/>
        `;

      case 'captain':
        return `
          <path d="M16 22 L19 12 H45 L48 22 Z" fill="#FFFDF8" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M16 22 H48" stroke="${isCrim ? crimRed : '#1F3B73'}" stroke-width="4.5" stroke-linecap="round"/>
          <circle cx="32" cy="16.5" r="2.2" fill="#FFE156" stroke="${ink}" stroke-width="1.5"/>
        `;

      case 'strawhat':
        return `
          <path d="M20 22 L24 11 H40 L44 22 Z" fill="#F2C94C" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M8 22 Q32 25.5 56 22" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
          <path d="M21 19.5 H43" stroke="${isCrim ? crimRed : '#199A70'}" stroke-width="2.6"/>
        `;

      case 'explorer':
        return `
          <path d="M18 22 C19 11 45 11 46 22 Z" fill="${isCrim ? crimRed : '#C8B08A'}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M11 22 Q32 24.5 53 22" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
        `;

      case 'flower':
        return `
          <circle cx="43" cy="19" r="3.2" fill="#FF758F" stroke="${ink}" stroke-width="1.8"/>
          <circle cx="47.5" cy="22" r="3.2" fill="#FF758F" stroke="${ink}" stroke-width="1.8"/>
          <circle cx="44" cy="26" r="3.2" fill="#FF758F" stroke="${ink}" stroke-width="1.8"/>
          <circle cx="43.5" cy="22.5" r="2.4" fill="#FFE156" stroke="${ink}" stroke-width="1.5"/>
        `;

      case 'beret':
        return `
          <path d="M14 23 C14 11 43 9 48 20 C41 24 22 24 14 23 Z" fill="${isCrim ? crimRed : '#8A4FFF'}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
          <path d="M31 12 L33 7.5" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>
        `;

      case 'tophat':
        return `
          <rect x="21" y="7" width="22" height="15" rx="2" fill="${isCrim ? crimRed : '#262730'}" stroke="${ink}" stroke-width="2.6"/>
          <path d="M13 22 H51" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>
          <path d="M21 19 H43" stroke="#FFE156" stroke-width="2.4"/>
        `;

      case 'cap':
        return `
          <path d="M18 23 C19 12 45 12 46 23 Z" fill="${isCrim ? crimRed : '#337EF7'}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M17 23 H53" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
        `;

      case 'music':
        return `
          <path d="M46 18 V9 L54 7 V15" fill="none" stroke="${isCrim ? crimRed : '#1D1D24'}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="44.2" cy="18.5" r="2.2" fill="${isCrim ? crimRed : '#1D1D24'}"/>
          <circle cx="52.2" cy="15.5" r="2.2" fill="${isCrim ? crimRed : '#1D1D24'}"/>
        `;

      default:
        // Classic WBWBB homage: revealed criminals pop on the iconic red hat!
        if (isCrim) {
          return `
            <path d="M19 22 L24 11 H40 L45 22 Z" fill="${crimRed}" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>
            <path d="M13 22 H51" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>
          `;
        }
        return `<path d="M22 17 Q32 10.5 42 17" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`;
    }
  }

  function buildAccessory(archetype) {
    const ink = '#1D1D24';
    if (archetype === 'glasses' || archetype === 'glasses_tie') {
      return `
        <circle cx="26.5" cy="33.5" r="4.3" fill="none" stroke="${ink}" stroke-width="2"/>
        <circle cx="37.5" cy="33.5" r="4.3" fill="none" stroke="${ink}" stroke-width="2"/>
        <line x1="30.8" y1="33.5" x2="33.2" y2="33.5" stroke="${ink}" stroke-width="2"/>
      `;
    }
    if (archetype === 'loupe') {
      return `
        <circle cx="37.5" cy="33.5" r="5" fill="rgba(255, 225, 86, 0.35)" stroke="${ink}" stroke-width="2.2"/>
        <line x1="42.5" y1="33.5" x2="46.5" y2="33.5" stroke="${ink}" stroke-width="2"/>
      `;
    }
    if (archetype === 'spy') {
      return `
        <rect x="21" y="30" width="9.5" height="6" rx="1.8" fill="#1D1D24"/>
        <rect x="33.5" y="30" width="9.5" height="6" rx="1.8" fill="#1D1D24"/>
        <line x1="30.5" y1="32.5" x2="33.5" y2="32.5" stroke="#1D1D24" stroke-width="2"/>
      `;
    }
    return '';
  }

  function buildFace(mood, isSpy) {
    const ink = '#1D1D24';
    if (mood === 'innocent') {
      const eyes = isSpy
        ? ''
        : `
          <path d="M23.8 33 Q26.6 29.4 29.4 33" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M34.6 33 Q37.4 29.4 40.2 33" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
        `;
      return `
        ${eyes}
        <path d="M27 39.2 Q32 43.8 37 39.2" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M53.5 8 L55 12 L59 13.5 L55 15 L53.5 19 L52 15 L48 13.5 L52 12 Z" fill="#199A70"/>
      `;
    }
    if (mood === 'criminal') {
      const eyes = isSpy
        ? `
          <path d="M21 27.5 L30.5 30" stroke="#E53946" stroke-width="2.8" stroke-linecap="round"/>
          <path d="M43 27.5 L33.5 30" stroke="#E53946" stroke-width="2.8" stroke-linecap="round"/>
        `
        : `
          <path d="M22.5 28.5 L30 31.8" stroke="#E53946" stroke-width="2.8" stroke-linecap="round"/>
          <path d="M41.5 28.5 L34 31.8" stroke="#E53946" stroke-width="2.8" stroke-linecap="round"/>
          <circle cx="26.8" cy="34.2" r="2.2" fill="${ink}"/>
          <circle cx="37.2" cy="34.2" r="2.2" fill="${ink}"/>
        `;
      return `
        ${eyes}
        <path d="M26 42 Q32 37.5 38 42" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
        <text x="50" y="19" font-size="14" font-weight="900" fill="#E53946">!</text>
      `;
    }
    if (mood === 'hint') {
      const eyes = isSpy
        ? ''
        : `
          <circle cx="26.8" cy="33.2" r="3" fill="${ink}"/>
          <circle cx="37.2" cy="33.2" r="3" fill="${ink}"/>
          <circle cx="27.6" cy="32.2" r="1" fill="#FFFDF8"/>
          <circle cx="38" cy="32.2" r="1" fill="#FFFDF8"/>
        `;
      return `
        ${eyes}
        <ellipse cx="32" cy="40.8" rx="3" ry="2.4" fill="none" stroke="${ink}" stroke-width="2.2"/>
        <path d="M51 11 C53 14 53.5 17 51 18.5 C48.5 17 49 14 51 11 Z" fill="#337EF7" stroke="${ink}" stroke-width="1.5"/>
      `;
    }
    // Default 'unknown'
    const eyes = isSpy
      ? ''
      : `
        <circle cx="26.8" cy="33.5" r="2.4" fill="${ink}"/>
        <circle cx="37.2" cy="33.5" r="2.4" fill="${ink}"/>
      `;
    return `
      ${eyes}
      <path d="M28 40.5 Q32 39.2 36 40.8" stroke="${ink}" stroke-width="2.3" stroke-linecap="round"/>
    `;
  }

  /**
   * Render an inline SVG string for a Griductive suspect character.
   *
   * @param {string} name Character display name
   * @param {string} profession Character profession
   * @param {'unknown'|'hint'|'innocent'|'criminal'} mood Visual expression state
   * @param {number} size Pixel width/height
   * @returns {string} SVG markup
   */
  function renderPeepSVG(name, profession, mood, size) {
    const px = size || 52;
    const h = hashString(`${name}|${profession}`);
    const isSquare = h % 2 === 1;
    const archetype = getArchetype(profession);
    const ink = '#1D1D24';

    const bodyFill =
      mood === 'criminal'
        ? '#FFD5D9'
        : mood === 'innocent'
        ? '#D1F5E5'
        : mood === 'hint'
        ? '#FFF3B0'
        : '#E6DEC9';

    const shoulders = `<path d="M19 57 C20 48.2 44 48.2 45 57" fill="${bodyFill}" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>`;
    const tie =
      archetype === 'glasses_tie' || archetype === 'tophat'
        ? `<polygon points="32,49 29.5,56 34.5,56" fill="${mood === 'criminal' ? '#E53946' : '#337EF7'}" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/>`
        : '';

    const head = isSquare
      ? `<rect x="18" y="21" width="28" height="26" rx="5.5" fill="#FFFDF8" stroke="${ink}" stroke-width="2.8"/>`
      : `<circle cx="32" cy="34" r="14" fill="#FFFDF8" stroke="${ink}" stroke-width="2.8"/>`;

    const headgear = buildHeadgear(archetype, mood);
    const accessory = buildAccessory(archetype);
    const face = buildFace(mood, archetype === 'spy');

    return `<svg class="peep-svg" width="${px}" height="${px}" viewBox="0 0 64 60" fill="none" aria-hidden="true">${shoulders}${tie}${head}${headgear}${accessory}${face}</svg>`;
  }

  global.GriductivePeeps = {
    renderPeepSVG,
    getArchetype,
  };
})(window);
