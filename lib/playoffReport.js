import { bestLineup } from './engine.js';

// Compare like slots in each team's best available lineup for this particular round.
// These are raw player projections, before the playoff model blends in team scoring.
function matchupKeys(D, t, opponent, week) {
  if (!D.meta.hasRos || (week === D.meta.lastScored + 1 && (t.live || opponent.live))) return null;
  const { posOf, weekProj } = D.helpers;
  const lineup = (ids) => bestLineup(ids, D.meta.slots, (id) => weekProj(id, week), posOf);
  const { lineup: ours, total } = lineup(t.players), theirs = lineup(opponent.players).lineup;
  // Refill the whole lineup so an RB/WR can move from flex to a dedicated slot.
  const starters = new Set(ours.map(({ p }) => p?.id));
  let depth = null;
  for (const { p } of ours) {
    if (!p || !['RB', 'WR', 'TE'].includes(p.pos)) continue;
    const backup = lineup(t.players.filter((id) => id !== p.id));
    const replacement = backup.lineup.find((l) => l.p?.m > 0 && !starters.has(l.p.id))?.p;
    const drop = total - backup.total;
    if (replacement && drop > (depth?.drop ?? 0.1)) depth = { id: p.id, replacement: replacement.id, drop };
  }
  const groups = [...new Set(D.meta.slots)].map((slot) => {
    const players = (list) => list.filter((l) => l.slot === slot).map((l) => l.p);
    const a = players(ours), b = players(theirs);
    if (!a.length || [...a, ...b].some((p) => !p || p.m <= 0)) return null;
    const sum = (ps) => ps.reduce((n, p) => n + p.m, 0);
    return { slot, a, b, delta: sum(a) - sum(b) };
  }).filter(Boolean).sort((a, b) => b.delta - a.delta);
  const edges = [groups[0], groups.at(-1)].filter((g, i) => g && (i ? g.delta < -0.05 : g.delta > 0.05));
  return { edges, depth };
}

export function playoffReport(D, P, t) {
  const r = P.roads[t.rid];
  if (!r) {
    const cut = D.byRid[P.field.at(-1)];
    const wins = (x) => x.wins + x.ties / 2;
    const week = P.weeks[0];
    return { cut, gap: wins(cut) - wins(t), week,
      comparison: D.meta.lastScored < week ? P.pWin(t.rid, cut.rid, week) : null };
  }
  const last = r.steps.filter((s) => s.status === 'final').at(-1);
  const next = r.steps.find((s) => !s.bye && !s.gone && s.status !== 'final');
  if (!next) return { last };
  const exits = r.steps.filter((s) => s.round >= next.round).map((s) => ({
    label: ['Wild card exit', 'Semifinal exit', 'Runner-up'][s.round], p: s.reach * (1 - s.win),
  }));
  exits.push({ label: 'Champion', p: r.champ });
  const finish = exits.reduce((a, b) => a.p >= b.p ? a : b);
  const game = P.byId[next.game];
  const slot = game.a.rid === t.rid ? game.b : game.a;
  const score = (team) => team.muWeek[next.week] ?? team.projMean;
  const matchups = slot.cands.map(({ rid, p }) => {
    const opponent = D.byRid[rid];
    return { opponent, chance: p, win: slot.rid == null ? P.pWin(t.rid, rid, next.week) : next.win,
      ours: score(t), theirs: score(opponent),
      keys: next.status === 'live' ? null : matchupKeys(D, t, opponent, next.week) };
  });
  return { next, matchups, exits, finish, titleIfWin: next.win > 0 ? r.champ / next.win : null };
}
