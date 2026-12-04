// Anzeige für Schocken: Spielfeld (für alle/Beamer) und eigener Bereich auf dem Handy.
// Fremde Würfel im Becher bleiben verdeckt – sichtbar sind nur rausgelegte Würfel.
// Ausnahme: die allererste Runde (alles offen) und die Auflösung nach jeder Runde.

import { die3d, cup } from './dice.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const deckelText = n => `${n} ${n === 1 ? 'Deckel' : 'Deckel'}`;
const halfName = h => (h === 3 ? 'Finale' : `Halbzeit ${h}`);

// ── Spielfeld ─────────────────────────────────────────────
export function renderSchockenTable(el, s) {
    const head = s.finished
        ? `<b>${esc(s.loser)}</b> verliert das Spiel`
        : `${halfName(s.half)} · Runde ${s.round} · <b>${esc(s.turn)}</b> ist dran`;

    const rows = s.order.map(p => {
        const t = s.turns[p];
        const inHalf = s.active.includes(p);
        const out = inHalf && !t && !s.finished;
        let dice = '';
        let status = '';
        if (t && !s.finished) {
            const open = s.firstRound;
            dice = [
                ...t.kept.map(v => die3d(v, { size: 'sm', held: true })),
                ...t.free.map(v => (open ? die3d(v, { size: 'sm' }) : cup())),
            ].join('');
            status = t.done ? `fertig · ${t.throws} ${t.throws === 1 ? 'Wurf' : 'Würfe'}`
                : p === s.turn ? `würfelt · ${t.throws}/${limitText(s, p)}`
                : 'wartet';
        } else if (out) {
            status = 'raus – keine Deckel';
        } else if (!inHalf) {
            status = 'nicht im Finale';
        }
        return `
          <div class="sch-row ${p === s.turn ? 'is-turn' : ''} ${!inHalf || out ? 'is-out' : ''}">
            <div class="sch-name">${esc(p)}</div>
            <div class="sch-deckel" title="Deckel">${'<i></i>'.repeat(Math.min(s.deckel[p], 13))}<span>${s.deckel[p]}</span></div>
            <div class="sch-dice">${dice}</div>
            <div class="sch-status muted small">${status}</div>
          </div>`;
    }).join('');

    el.innerHTML = `
      <div class="sch-head">${head}</div>
      <div class="sch-info">
        <span>🪙 Mitte: <b>${s.stock}</b></span>
        ${s.maxThrows && !s.firstRound ? `<span>Vorgabe: <b>${s.maxThrows}</b> ${s.maxThrows === 1 ? 'Wurf' : 'Würfe'}</span>` : ''}
        ${s.firstRound ? '<span>Erste Runde: jeder würfelt einmal</span>' : ''}
        ${s.halfLosers.length ? `<span>${s.halfLosers.map((p, i) => `${halfName(i + 1)}: ${esc(p)}`).join(' · ')}</span>` : ''}
      </div>
      <div class="sch-rows">${rows}</div>
      ${lastRoundHtml(s.lastRound)}`;
}

function limitText(s, p) {
    if (s.firstRound) return 1;
    if (p === s.starter) return 3;
    return s.maxThrows ?? 3;
}

function lastRoundHtml(r) {
    if (!r) return '';
    const from = r.schockAus ? 'Schock aus – alle Deckel!'
        : r.from === 'Mitte' ? `${deckelText(r.amount)} aus der Mitte`
        : `${deckelText(r.amount)} von ${esc(r.from)}`;
    return `
      <div class="sch-last">
        <div class="field-label">${halfName(r.half)} · Runde ${r.round} aufgedeckt</div>
        <div class="sch-last-rows">
          ${r.results.map(x => `
            <div class="sch-last-row ${x.player === r.loser ? 'is-loser' : ''} ${x.player === r.winner ? 'is-winner' : ''}">
              <span class="sch-last-name">${esc(x.player)}</span>
              <span class="sch-last-dice">${x.dice.map(v => die3d(v, { size: 'xs' })).join('')}</span>
              <span>${esc(x.label)} <small class="muted">(${x.throws})</small></span>
            </div>`).join('')}
        </div>
        <div class="sch-last-result"><b>${esc(r.loser)}</b> bekommt ${from}</div>
      </div>`;
}

// ── Eigener Bereich ───────────────────────────────────────
let pick = { key: '', hold: new Set(), flip: 0 };
let lastSeen = '';

export function renderSchockenPhone(el, s, me, makeMove) {
    const t = s.turns[me];
    const key = `${s.half}:${s.round}:${t?.throws ?? '-'}`;
    if (pick.key !== key) pick = { key, hold: new Set(), flip: 0 };
    const fresh = lastSeen !== key && t?.throws > 0;
    lastSeen = key;

    const info = `<div class="sch-me-info">${halfName(s.half)} · Deine Deckel: <b>${s.deckel[me]}</b></div>`;

    if (s.finished) {
        el.innerHTML = `${info}<div class="phone-text">${s.loser === me ? 'Verloren – du gibst die nächste Runde aus! 🍻' : 'Glück gehabt – das Spiel ist vorbei.'}</div>`;
        return;
    }
    if (!t) {
        el.innerHTML = `${info}<div class="phone-text">${s.active.includes(me) ? 'Du bist diese Halbzeit raus – keine Deckel 🎉' : 'Du spielst das Finale nicht mit 🎉'}</div>`;
        return;
    }

    const myTurn = s.turn === me;
    const limit = limitText(s, me);
    const canPick = myTurn && t.throws > 0 && t.throws < limit && !s.firstRound;
    const sixes = t.free.filter((v, i) => v === 6 && !pick.hold.has(i)).length;
    const maxFlip = canPick ? (sixes >= 3 ? 2 : sixes >= 2 ? 1 : 0) : 0;
    if (pick.flip > maxFlip) pick.flip = maxFlip;
    const flipping = flipIndices(t.free, pick);

    const dice = [
        ...t.kept.map(v => die3d(v, { held: true, label: 'raus' })),
        ...t.free.map((v, i) => die3d(v, {
            fresh,
            selected: pick.hold.has(i),
            flipping: flipping.has(i),
            index: canPick && !flipping.has(i) ? i : null,
        })),
        ...Array(t.throws === 0 ? 3 : 0).fill(cup()),
    ].join('');

    let text;
    if (myTurn && t.throws === 0) text = s.firstRound ? 'Erste Runde – ein Wurf, dann zählt er.' : s.starter === me ? 'Du fängst an – bis zu 3 Würfe.' : `Du bist dran – Vorgabe: ${limit} ${limit === 1 ? 'Wurf' : 'Würfe'}.`;
    else if (myTurn) text = 'Würfel antippen zum Rauslegen, dann weiter würfeln oder stehen lassen.';
    else if (t.done) text = `Fertig nach ${t.throws} ${t.throws === 1 ? 'Wurf' : 'Würfen'}. Warte auf ${esc(s.turn)} …`;
    else text = `${esc(s.turn)} ist dran …`;

    el.innerHTML = `
      ${info}
      <div class="sch-my-dice">${dice}</div>
      <div class="phone-text">${text}</div>
      ${maxFlip ? `<button class="btn btn-ghost sch-flip ${pick.flip ? 'on' : ''}" data-flip>🔄 ${maxFlip === 2 ? '6-6-6 → 1-1' : '6-6 → 1'}${pick.flip ? ' ✓' : ''}</button>` : ''}
      <div class="sch-actions">
        ${myTurn && t.throws < limit ? `<button class="btn btn-primary btn-roll" data-roll>🎲 Würfeln <small>${t.throws + 1}/${limit}</small></button>` : ''}
        ${myTurn && t.throws > 0 && !s.firstRound ? '<button class="btn btn-ghost" data-stand>✋ Stehen lassen</button>' : ''}
      </div>`;

    el.querySelectorAll('[data-index]').forEach(d => d.addEventListener('click', () => {
        const i = Number(d.dataset.index);
        if (pick.hold.has(i)) pick.hold.delete(i); else pick.hold.add(i);
        // Mindestens ein Würfel muss im Becher bleiben
        if (t.kept.length + pick.hold.size + pick.flip >= 3) pick.hold.delete(i);
        renderSchockenPhone(el, s, me, makeMove);
    }));
    el.querySelector('[data-flip]')?.addEventListener('click', () => {
        pick.flip = (pick.flip + 1) % (maxFlip + 1);
        if (t.kept.length + pick.hold.size + pick.flip >= 3) pick.flip = 0;
        renderSchockenPhone(el, s, me, makeMove);
    });
    el.querySelector('[data-roll]')?.addEventListener('click', e => {
        e.currentTarget.disabled = true;
        navigator.vibrate?.([30, 40, 30, 40, 60]);
        makeMove('roll', { hold: [...pick.hold].sort((a, b) => a - b), flip: pick.flip });
    });
    el.querySelector('[data-stand]')?.addEventListener('click', e => {
        e.currentTarget.disabled = true;
        makeMove('stand');
    });
}

// Welche Sechsen beim Drehen verbraucht werden (zur Anzeige)
function flipIndices(free, pick) {
    const need = pick.flip ? pick.flip + 1 : 0;
    const out = new Set();
    free.forEach((v, i) => { if (v === 6 && !pick.hold.has(i) && out.size < need) out.add(i); });
    return out;
}
