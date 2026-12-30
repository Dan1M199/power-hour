// demo/playoffs.json: the week 7 demo snapshot played out to the end of the regular season, so the Playoff Hour can be
// seen and tested without a Sleeper pull. Weeks 7 to 14 are scored from each team's projected strength that week plus
// seeded noise (the same model as the playoff odds), the records and points follow, and the clock stops at week 15
// with the bracket set. Pass --round 2 to also score week 15 (the first playoff round), --round 3 for week 16 too.
import { readFileSync, writeFileSync } from 'node:fs';
import { computeLeague } from '../lib/engine.js';

const demo = JSON.parse(readFileSync(new URL('../demo/demo.json', import.meta.url)));
const round = Number(process.argv[process.argv.indexOf('--round') + 1]) || 1;
const raw = structuredClone(demo);
const input = (r) => ({
  league: r.league, users: r.users, rosters: r.rosters, matchups: r.matchups, transactions: r.transactions,
  players: r.ros.players, ros: r.ros.values, byes: r.ros.byes || {}, currentWeek: r.state.week,
  lastScored: r.league.settings.last_scored_leg, sims: 200,
});
const D = computeLeague(input(raw));
const T = Object.fromEntries(D.teams.map((t) => [t.rid, t]));

// mulberry32, the engine's generator
let s = Number(process.argv[process.argv.indexOf('--seed') + 1]) || 28; // --seed n: another played-out season
const rand = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const score = (rid, w) => Math.max(55, Math.round(((T[rid].muWeek?.[w] ?? T[rid].projMean) + T[rid].projSd * gauss()) * 100) / 100);

// each player's own up or down week, from a generator of its own so the team scores stay the same for a seed; the parts
// add up to the team's score
let ps = 991;
const prand = () => { ps = (ps * 48271) % 2147483647; return ps / 2147483647; };
const deal = (pts, was) => { const raw0 = was.map((x) => Math.max(0.4, x || 4) * (0.35 + 1.3 * prand())), k = pts / raw0.reduce((a, b) => a + b, 0); return raw0.map((x) => Math.round(x * k * 100) / 100); };

const last = raw.league.settings.last_scored_leg;
const lineupOf = Object.fromEntries(raw.matchups[last].map((m) => [m.roster_id, m]));
const fill = (w, rows) => rows.map((m) => {
  const pts = score(m.roster_id, w), was = lineupOf[m.roster_id];
  return { ...m, points: pts, starters: was.starters, players: was.players, starters_points: deal(pts, was.starters_points), players_points: {} };
});
const split = (x) => ({ i: Math.floor(x), d: Math.round((x - Math.floor(x)) * 100) });
for (let w = last + 1; w <= 14; w++) {
  const rows = fill(w, raw.matchups[w]);
  raw.matchups[w] = rows;
  const by = Object.fromEntries(rows.map((m) => [m.roster_id, m]));
  raw.rosters = raw.rosters.map((r) => {
    const m = by[r.roster_id], o = rows.find((x) => x.matchup_id === m.matchup_id && x.roster_id !== m.roster_id);
    const st = { ...r.settings };
    const pf = split((st.fpts || 0) + (st.fpts_decimal || 0) / 100 + m.points), pa = split((st.fpts_against || 0) + (st.fpts_against_decimal || 0) / 100 + o.points);
    st.fpts = pf.i; st.fpts_decimal = pf.d; st.fpts_against = pa.i; st.fpts_against_decimal = pa.d;
    if (m.points > o.points) st.wins++; else if (m.points < o.points) st.losses++; else st.ties++;
    return { ...r, settings: st };
  });
}

// the seeds: wins, then points for (Sleeper's table)
const pts = (r) => r.settings.fpts + r.settings.fpts_decimal / 100;
const seeds = [...raw.rosters].sort((a, b) => b.settings.wins + 0.5 * b.settings.ties - a.settings.wins - 0.5 * a.settings.ties || pts(b) - pts(a)).map((r) => r.roster_id);

// playoff weeks, scored as Sleeper keeps them: every roster has a row, games paired by matchup_id (null for teams out)
const playoffRows = (w, pairs) => {
  const ids = new Map(pairs.flatMap(([a, b], i) => [[a, i + 1], [b, i + 1]]));
  return raw.rosters.map((r) => {
    const m = lineupOf[r.roster_id], id = ids.get(r.roster_id) ?? null, p = id ? score(r.roster_id, w) : 0;
    return { roster_id: r.roster_id, matchup_id: id, points: p, starters: m.starters, players: m.players, starters_points: p ? deal(p, m.starters_points) : [], players_points: {} };
  });
};
const won = (rows, a, b) => { const pa = rows.find((m) => m.roster_id === a).points, pb = rows.find((m) => m.roster_id === b).points; return pa >= pb ? a : b; };
let lastScored = 14;
if (round >= 2) {
  const S = (n) => seeds[n - 1];
  const r1 = playoffRows(15, [[S(3), S(6)], [S(4), S(5)]]);
  raw.matchups[15] = r1; lastScored = 15;
  if (round >= 3) {
    const a = won(r1, S(4), S(5)), b = won(r1, S(3), S(6));
    raw.matchups[16] = playoffRows(16, [[S(1), a], [S(2), b]]); lastScored = 16;
    // championship week: the lineups are in, nobody has kicked off
    raw.matchups[17] = raw.rosters.map((r) => ({ roster_id: r.roster_id, matchup_id: null, points: 0, starters: lineupOf[r.roster_id].starters, players: r.players, starters_points: [], players_points: {} }));
  }
}
raw.league.settings = { ...raw.league.settings, last_scored_leg: lastScored, leg: lastScored + 1 };
raw.state = { ...raw.state, week: lastScored + 1, display_week: lastScored + 1, leg: lastScored + 1, season_type: lastScored >= 14 ? 'post' : 'regular' };
const name = round >= 2 ? `playoffs${round}` : 'playoffs';
writeFileSync(new URL(`../demo/${name}.json`, import.meta.url), JSON.stringify(raw));
console.log(`${name}.json written, seeds`, seeds.join(' '), 'through week', lastScored);
