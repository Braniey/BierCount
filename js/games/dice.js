// SVG-Würfel für alle Würfelspiele

const PIPS = {
    1: [[50, 50]],
    2: [[28, 28], [72, 72]],
    3: [[28, 28], [50, 50], [72, 72]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
    6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]],
};

// ── 3D-Würfel ───────────────────────────────────────────────
// Ein CSS-Würfel mit sechs Seiten. Beim frischen Wurf fliegt er hoch,
// überschlägt sich mehrfach und landet auf der gewürfelten Seite.
const FACES = ['front', 'right', 'top', 'bottom', 'left', 'back'];     // Seiten für 1–6
const GRID = {                                                          // Augen im 3×3-Raster
    1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9],
};
const face = v => `<div class="face face-${FACES[v - 1]}">${GRID[v].map(c => `<i style="grid-area:p${c}"></i>`).join('')}</div>`;
const CUBE = [1, 2, 3, 4, 5, 6].map(face).join('');

// opts: size ('xs' | 'sm' | normal), fresh (Roll-Animation), held (rausgelegt),
// selected (zum Rauslegen gewählt), flipping (wird zur Eins gedreht),
// index (antippbar), label (Text unter dem Würfel)
export function die3d(value, { size = '', fresh = false, held = false, selected = false, flipping = false, index = null, label = '' } = {}) {
    const spin = fresh
        ? `--sx:${(Math.random() < .5 ? -1 : 1) * (720 + Math.floor(Math.random() * 2) * 360)}deg;`
          + `--sy:${(Math.random() < .5 ? -1 : 1) * (360 + Math.floor(Math.random() * 2) * 360)}deg;`
          + `--delay:${Math.floor(Math.random() * 120)}ms;`
        : '';
    const cls = ['die3d', size && `die3d-${size}`, `show-${value}`, fresh && 'is-fresh', held && 'is-held',
        selected && 'is-selected', flipping && 'is-flipping', index !== null && 'is-pickable'].filter(Boolean).join(' ');
    return `
      <div class="${cls}" style="${spin}" ${index !== null ? `data-index="${index}" role="button" tabindex="0"` : ''}
           aria-label="Würfel ${value}${held ? ', rausgelegt' : ''}${selected ? ', ausgewählt' : ''}">
        <div class="cube">${CUBE}</div>
        ${label || selected || flipping ? `<span class="die3d-label">${flipping ? '→ 1' : selected ? 'raus' : label}</span>` : ''}
      </div>`;
}

// Verdeckter Würfel im Becher
export function cup({ size = 'sm' } = {}) {
    return `<div class="die3d die3d-${size} die3d-cup" aria-label="verdeckt"><span>?</span></div>`;
}

// value: 1–6 oder null (noch nicht gewürfelt); fresh: kurze Roll-Animation
export function dieSvg(value, { fresh = false } = {}) {
    const pips = (PIPS[value] || []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join('');
    return `
      <svg class="die ${value ? '' : 'die-empty'} ${fresh ? 'die-fresh' : ''}" viewBox="0 0 100 100"
           role="img" aria-label="${value ? `Würfel: ${value}` : 'noch nicht gewürfelt'}">
        <rect x="4" y="4" width="92" height="92" rx="18"/>
        ${value ? pips : '<text x="50" y="62" text-anchor="middle">?</text>'}
      </svg>`;
}
