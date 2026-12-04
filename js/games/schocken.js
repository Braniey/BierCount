// Schocken nach der Kronen-Spielanleitung (Dortmunder Spielweise), ohne Jule.
//
// - 13 Deckel in der Mitte, zwei Halbzeiten, bei verschiedenen Verlierern ein Finale
// - Der Starter einer Runde würfelt bis zu 3×, seine Wurfzahl gilt für alle anderen
// - Würfel rauslegen (offen), zwei Sechsen → eine Eins (drei → zwei), nicht beim letzten Wurf
// - Bei gleichem Wurf gewinnt, wer weniger Würfe brauchte, sonst wer früher dran war
// - Mitte voll: Schlechtester bekommt Deckel aus der Mitte; Mitte leer: Bester gibt
//   eigene Deckel ab, wer keine hat, ist für die Halbzeit raus
// - Wer alle 13 Deckel hat, verliert die Halbzeit; Schock aus beendet sie sofort
// - Hausregel: In der allerersten Runde würfelt jeder genau einmal, alles offen

import { rollDice } from './random.js';
import { renderSchockenTable, renderSchockenPhone } from './schocken-view.js';

const TOTAL = 13;
const MAX_THROWS = 3;
const HALF_SIPS = 3;

// ── Wertung ─────────────────────────────────────────────────
// cat: 0 Hausnummer, 1 Straße, 2 General, 3 Schock, 4 Schock aus
export function scoreDice(dice) {
    const d = [...dice].sort((a, b) => b - a);
    const ones = d.filter(v => v === 1).length;
    if (ones === 3) return { cat: 4, sub: 0, deckel: TOTAL, label: 'Schock aus' };
    if (ones === 2) return { cat: 3, sub: d[0], deckel: d[0], label: `Schock ${d[0]}` };
    if (d[0] === d[2]) return { cat: 2, sub: d[0], deckel: 3, label: `General ${d[0]}` };
    if (d[0] - d[1] === 1 && d[1] - d[2] === 1) {
        return { cat: 1, sub: d[0], deckel: 2, label: `Straße ${d[2]}-${d[1]}-${d[0]}` };
    }
    return { cat: 0, sub: d[0] * 100 + d[1] * 10 + d[2], deckel: 1, label: d.join('-') };
}

// < 0: a ist besser. Gleicher Wurf: weniger Würfe besser, sonst früher dran (pos)
export function compareResults(a, b) {
    return b.score.cat - a.score.cat
        || b.score.sub - a.score.sub
        || a.throws - b.throws
        || a.pos - b.pos;
}

// ── Spielstand ──────────────────────────────────────────────
function seatOrder(order, active, starter) {
    const start = order.indexOf(starter);
    return [...order.slice(start), ...order.slice(0, start)].filter(p => active.includes(p));
}

function startRound(s, starter) {
    s.starter = starter;
    s.maxThrows = s.firstRound ? 1 : null;
    const playing = s.stock > 0 ? s.active : s.active.filter(p => s.deckel[p] > 0);
    s.turnOrder = seatOrder(s.order, playing, starter);
    s.turns = Object.fromEntries(s.turnOrder.map(p => [p, { kept: [], free: [], throws: 0, done: false }]));
    s.turn = starter;
}

function startHalf(s, half, active, starter) {
    s.half = half;
    s.active = active;
    s.deckel = Object.fromEntries(s.order.map(p => [p, 0]));
    s.stock = TOTAL;
    s.round = 1;
    startRound(s, starter);
}

const limitFor = (s, p) => s.firstRound ? 1 : p === s.starter ? MAX_THROWS : (s.maxThrows ?? MAX_THROWS);

function endTurn(s, p) {
    const t = s.turns[p];
    t.done = true;
    if (p === s.starter && !s.firstRound) s.maxThrows = t.throws;
    const next = s.turnOrder.find(q => !s.turns[q].done);
    if (next) s.turn = next;
    else resolveRound(s);
}

function resolveRound(s) {
    const results = s.turnOrder.map((p, pos) => {
        const dice = [...s.turns[p].kept, ...s.turns[p].free];
        return { player: p, dice, throws: s.turns[p].throws, pos, score: scoreDice(dice) };
    }).sort(compareResults);

    const best = results[0];
    const worst = results.at(-1);
    let amount;
    let from;
    if (best.score.cat === 4) {
        amount = TOTAL - s.deckel[worst.player];
        from = 'alle';
        for (const p of s.order) s.deckel[p] = 0;
        s.stock = 0;
        s.deckel[worst.player] = TOTAL;
    } else if (s.stock > 0) {
        amount = Math.min(best.score.deckel, s.stock);
        from = 'Mitte';
        s.stock -= amount;
        s.deckel[worst.player] += amount;
    } else {
        amount = Math.min(best.score.deckel, s.deckel[best.player]);
        from = best.player;
        s.deckel[best.player] -= amount;
        s.deckel[worst.player] += amount;
    }

    s.lastRound = {
        half: s.half,
        round: s.round,
        results: results.map(({ player, dice, throws, score }) => ({ player, dice, throws, label: score.label })),
        winner: best.player,
        loser: worst.player,
        amount,
        from,
        schockAus: best.score.cat === 4,
    };
    s.firstRound = false;

    if (s.deckel[worst.player] >= TOTAL) return endHalf(s, worst.player);
    s.round += 1;
    startRound(s, worst.player);
}

function endHalf(s, loser) {
    const finale = s.half === 3;
    s.halfLosers.push(loser);
    s.drinks.push({ player: loser, sips: HALF_SIPS, reason: finale ? 'Finale verloren' : `Halbzeit ${s.half} verloren`, key: s.moveKey });

    if (s.half === 1) return startHalf(s, 2, [...s.order], loser);
    if (s.half === 2 && s.halfLosers[0] !== s.halfLosers[1]) {
        const finalists = s.order.filter(p => s.halfLosers.includes(p));
        return startHalf(s, 3, finalists, s.halfLosers[0]);
    }
    // Spiel vorbei
    s.finished = true;
    s.loser = loser;
    s.turn = null;
    s.turnOrder = [];
    s.drinks.push({ player: loser, sips: null, reason: 'Spiel verloren – du gibst die nächste Runde aus! 🍻', key: s.moveKey });
}

// Würfel, die nach diesem Zug rausgelegt sind (oder null, wenn ungültig)
// hold: Indizes in t.free, flip: 1 = zwei Sechsen → eine Eins, 2 = drei Sechsen → zwei Einsen
export function keptAfter(t, hold = [], flip = 0) {
    if (t.throws === 0) return hold.length || flip ? null : [];
    const idx = [...new Set(hold)];
    if (idx.length !== hold.length || idx.some(i => !Number.isInteger(i) || i < 0 || i >= t.free.length)) return null;
    if (![0, 1, 2].includes(flip)) return null;
    const sixesLeft = t.free.filter((v, i) => v === 6 && !idx.includes(i)).length;
    if (flip && sixesLeft < flip + 1) return null;
    const kept = [...t.kept, ...idx.map(i => t.free[i]), ...Array(flip).fill(1)];
    return kept.length < 3 ? kept : null; // mindestens ein Würfel muss noch gewürfelt werden
}

export const schocken = {
    id: 'schocken',
    name: 'Schocken',
    icon: '🎲',
    minPlayers: 2,
    maxPlayers: 8,
    howTo: 'Bis zu 3 Würfe, Einsen rauslegen, zwei Sechsen werden zur Eins. Der Schlechteste der Runde '
        + 'bekommt Deckel – wer alle 13 hat, verliert die Halbzeit. Schock aus beendet sie sofort. Ohne Jule.',

    init(order) {
        const s = { order: [...order], halfLosers: [], drinks: [], finished: false, firstRound: true, lastRound: null, loser: null };
        startHalf(s, 1, [...order], order[0]);
        return s;
    },

    apply(state, move) {
        if (state.finished || move.player !== state.turn) return state;
        const t = state.turns[move.player];

        if (move.type === 'stand') {
            if (t.throws === 0 || state.firstRound) return state;
            const s = structuredClone(state);
            s.moveKey = move.key;
            endTurn(s, move.player);
            return s;
        }

        if (move.type !== 'roll') return state;
        if (t.throws >= limitFor(state, move.player)) return state;
        const { hold = [], flip = 0, values } = move.data || {};
        const kept = keptAfter(t, hold, flip);
        if (!kept || !Array.isArray(values) || values.length !== 3 - kept.length) return state;
        if (!values.every(v => Number.isInteger(v) && v >= 1 && v <= 6)) return state;

        const s = structuredClone(state);
        s.moveKey = move.key;
        const st = s.turns[move.player];
        st.kept = kept;
        st.free = values;
        st.throws += 1;
        if (st.throws >= limitFor(s, move.player)) endTurn(s, move.player);
        return s;
    },

    // choice: { hold, flip } aus der Auswahl auf dem Handy
    createMove(type, state, me, choice = {}) {
        if (type !== 'roll') return null;
        const kept = keptAfter(state.turns[me], choice.hold || [], choice.flip || 0);
        if (!kept) return null;
        return { hold: choice.hold || [], flip: choice.flip || 0, values: rollDice(3 - kept.length) };
    },

    renderTable: renderSchockenTable,
    renderPhone: renderSchockenPhone,
};

export { limitFor };
