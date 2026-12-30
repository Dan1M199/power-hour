// The Championship Hour's numbers (lib/championship.js) on the demo's title game: ahead, partly played, played but not
// scored, and scored. Rebuild the demo with scripts/build-playoffs-demo.mjs --round 3.
import { readFileSync } from 'node:fs';
import { computeLeague } from '../lib/engine.js';
import { playoffPicture } from '../lib/playoffs.js';
import { titleGame, missing } from '../lib/championship.js';
import { SLATE } from '../lib/nflweek.js';
import { MEMBERS } from '../lib/members.js';
import { base, variant } from './title-variants.mjs';

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) fails++; };
const near = (a, b, eps = 0.02) => Math.abs(a - b) <= eps;
const first = (t) => MEMBERS[t.ownerId]?.first || t.owner;
const league = (r) => {
  const D = computeLeague({ league: r.league, users: r.users, rosters: r.rosters, matchups: r.matchups, transactions: r.transactions,
    players: r.ros.players, ros: r.ros.values, byes: r.ros.byes || {}, currentWeek: r.state.week, lastScored: r.league.settings.last_scored_leg });
  D.raw = r;
  const P = playoffPicture(D);
  return { D, P, G: titleGame(D, P, { first }) };
};
// every sentence the page prints: no holes where a number or a name should be
const strings = (x, out = []) => { if (typeof x === 'string') out.push(x); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (k !== 't') strings(v, out); return out; };
const clean = (x) => strings(x).filter((s) => /undefined|NaN|null|\[object|\ba (?:8|11|18)\b|\ba 8-/.test(s));

const early = JSON.parse(readFileSync(new URL('../demo/playoffs2.json', import.meta.url)));
ok(league(early).G === null, 'no title game until both finalists are known');

const A = league(base()), G = A.G;
ok(G && G.status === 'ahead' && G.week === 17 && G.winner == null, 'the semifinals scored: the title game is ahead, in week 17');
ok(near(G.a.win + G.b.win, 1, 1e-9), 'the two win odds add up to 1');
ok(near(G.a.win, A.P.roads[G.a.t.rid].champ), 'the win odds are the bracket\'s title odds');
ok(near(G.outcomes.reduce((s, o) => s + o.p, 0), 1, 0.001), 'the ways it could end add up to 1');
ok(near(G.outcomes.filter((o) => o.side === 'a').reduce((s, o) => s + o.p, 0) + (G.outcomes.find((o) => o.side === 'n')?.p || 0) / 2, G.a.win, 0.05), 'and lean the way the odds do');
ok(near(G.spread, Math.abs(G.a.proj - G.b.proj), 0.11) && near(G.total, G.a.proj + G.b.proj, 0.11), 'the spread and total come from the projections');
ok((G.a.proj >= G.b.proj) === (G.favKey === 'a'), 'the favorite is projected to score more');
ok(G.reasons.length >= 1 && G.upset.length >= 1 && G.deciders.length >= 3, 'reasons, a way back for the underdog, and things that decide it');
ok(G.ghostA + G.ghostB <= G.ghost.length && G.ghost.length >= 14, 'the every-week record counts the weeks both played');
ok(G.a.chapters.length >= 3 && G.b.chapters.length >= 3, 'each finalist has a story');
ok(!clean({ ...G, trends: 0 }).length, `no holes in the copy ${clean({ ...G, trends: 0 }).slice(0, 3).join(' / ')}`);
const teams = SLATE[17].flatMap((g) => [g.away, g.home]);
ok(SLATE[17].length === 16 && new Set(teams).size === 32, 'the slate has every NFL team once');
const seen = G.watch.flatMap((g) => [...g.pa, ...g.pb]);
ok(seen.length === G.rows.flatMap((r) => [r.a, r.b]).filter(Boolean).length && new Set(seen.map((p) => p.id)).size === seen.length, 'every starter is in exactly one game to watch');
ok(near(G.watch.at(-1).afterA, G.a.lineup, 0.2) && near(G.watch.at(-1).afterB, G.b.lineup, 0.2), 'the running score ends on the lineup totals');
for (const n of ['Hamza', 'Mo']) {
  const t = A.D.teams.find((x) => first(x) === n), m = missing(A.D, A.P, G, t, { first }), inIt = [G.a.t.rid, G.b.t.rid].includes(t.rid);
  ok(inIt ? m === null : m && !clean(m).length, `${n}: ${inIt ? 'in the final, no poster' : 'a poster with nothing missing but them'}`);
}
ok(missing(A.D, A.P, G, G.a.t, { first }) === null, 'a finalist never gets a poster');

const L = league(variant('live')).G;
ok(L.status === 'live' && L.a.banked > 0 && L.b.banked > 0 && L.winner == null, 'partly played: live, with points banked');
ok(near(L.a.win + L.b.win, 1, 1e-9) && !clean({ ...L, trends: 0 }).length, 'the live odds add up, no holes in the copy');
const U = league(variant('played')).G;
ok(U.status === 'final' && U.unofficial && [U.a.t.rid, U.b.t.rid].includes(U.winner), 'every starter done: a winner, marked unofficial');
const F = league(variant('final'));
ok(F.G.status === 'final' && !F.G.unofficial && F.P.byId.f.winner === F.G.winner, 'scored: official, and the bracket agrees on the winner');
ok(U.winner === F.G.winner, 'the unofficial winner is the official one');
ok(JSON.stringify(league(base()).G.outcomes) === JSON.stringify(G.outcomes), 'same snapshot, same numbers');

console.log(fails ? `\n${fails} failed` : '\nall good');
process.exit(fails ? 1 : 0);
