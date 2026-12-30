// The Playoff Hour (Dan's request Dec 15): the bracket, each contender's road through it, and the toilet bowl. Pure, like
// the engine: no DOM, runs in the browser and in Node (scripts/test-playoffs.mjs).
//
// Sleeper's fixed six-team bracket, one week per round, no reseeding:
//   week 15  q1: 4 v 5        q2: 3 v 6        (1 and 2 rest)
//   week 16  s1: 1 v W(q1)    s2: 2 v W(q2)
//   week 17  f:  W(s1) v W(s2)
// Seeds are the regular-season standings (wins, then points for: the engine's t.seed). A game is read from the snapshot's
// matchups for its week when they're there (Sleeper keeps playoff weeks in the same list): final once the week is
// scored, live while it has points. Everything not yet decided is played out 20,000 times with the playoff odds' model
// (each team's strength that week, t.muWeek, and its spread), so every number here agrees with the rest of the site.

const GAMES = [
  { id: 'q1', round: 0, a: { seed: 4 }, b: { seed: 5 } },
  { id: 'q2', round: 0, a: { seed: 3 }, b: { seed: 6 } },
  { id: 's1', round: 1, a: { seed: 1 }, b: { from: 'q1' } },
  { id: 's2', round: 1, a: { seed: 2 }, b: { from: 'q2' } },
  { id: 'f', round: 2, a: { from: 's1' }, b: { from: 's2' } },
];
export const ROUND_NAMES = ['Wild card', 'Semifinal', 'Championship'];

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function normCdf(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp((-x * x) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}

/**
 * D: the computed league; raw: its snapshot (for the playoff weeks' matchups). Returns null when the league's bracket
 * isn't six teams. `set` is false before the regular season ends: the seeds are then "if the season ended today".
 */
export function playoffPicture(D, raw = D.raw, { sims = 20000, seed = 15 } = {}) {
  const { regEnd, lastScored, playoffTeams } = D.meta;
  if (playoffTeams !== 6) return null;
  const start = regEnd + 1, weeks = [start, start + 1, start + 2];
  const set = lastScored >= regEnd;
  const order = [...D.teams].sort((a, b) => a.seed - b.seed);
  const seeds = order.map((t) => t.rid);
  const T = D.byRid || Object.fromEntries(D.teams.map((t) => [t.rid, t]));
  const seedOf = Object.fromEntries(seeds.map((rid, i) => [rid, i + 1]));
  const field = seeds.slice(0, 6), toiletRids = seeds.slice(6);

  // a team's strength in a playoff week, and its spread (the live week's spread shrinks as its players play)
  const mu = (rid, w) => T[rid].muWeek?.[w] ?? T[rid].projMean;
  const sd = (rid, w) => T[rid].sdWeek?.[w] ?? T[rid].projSd ?? D.meta.sd ?? 22;
  const pWin = (a, b, w) => normCdf((mu(a, w) - mu(b, w)) / Math.sqrt(sd(a, w) ** 2 + sd(b, w) ** 2));

  // what the snapshot says about a game between a and b in week w
  const read = (w, a, b) => {
    const rows = raw?.matchups?.[w];
    if (!rows || a == null || b == null) return null;
    const ra = rows.find((m) => m.roster_id === a), rb = rows.find((m) => m.roster_id === b);
    if (!ra || !rb) return null;
    const pa = ra.custom_points ?? ra.points ?? 0, pb = rb.custom_points ?? rb.points ?? 0;
    if (lastScored >= w) return { status: 'final', pa, pb, winner: pa > pb ? a : pb > pa ? b : (seedOf[a] < seedOf[b] ? a : b) };
    if (w === lastScored + 1 && (pa > 0 || pb > 0)) return { status: 'live', pa, pb, winner: null };
    return null;
  };

  // ---- the games as far as the snapshot decides them ----
  const known = {}; // game id -> { a, b, res }
  for (const g of GAMES) {
    const side = (s) => (s.seed ? seeds[s.seed - 1] : known[s.from]?.res?.winner ?? null);
    const a = set ? side(g.a) : g.a.seed ? seeds[g.a.seed - 1] : null, b = set ? side(g.b) : g.b.seed ? seeds[g.b.seed - 1] : null;
    known[g.id] = { a, b, res: set ? read(weeks[g.round], a, b) : null };
  }

  // ---- play out the rest ----
  const rand = mulberry32(seed);
  const gauss = () => { let u = 0, v = 0; while (!u) u = rand(); while (!v) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const n = seeds.length, idx = Object.fromEntries(seeds.map((rid, i) => [rid, i]));
  const played = {}, won = {}, met = {}; // per game: how often each team played in it, won it, and faced each opponent
  for (const g of GAMES) { played[g.id] = new Float64Array(n); won[g.id] = new Float64Array(n); met[g.id] = new Float64Array(n * n); }
  const champ = new Float64Array(n);
  // the live week's strength is already the points banked plus the rest projected (the engine's t.live)
  const score = (rid, w) => mu(rid, w) + sd(rid, w) * gauss();
  for (let s = 0; s < sims; s++) {
    const win = {};
    for (const g of GAMES) {
      const k = known[g.id];
      const a = g.a.seed ? seeds[g.a.seed - 1] : win[g.a.from], b = g.b.seed ? seeds[g.b.seed - 1] : win[g.b.from];
      let w;
      if (k.res?.status === 'final') w = k.res.winner;
      else {
        const wk = weeks[g.round];
        const x = score(a, wk), y = score(b, wk);
        w = x > y ? a : y > x ? b : seedOf[a] < seedOf[b] ? a : b;
      }
      win[g.id] = w;
      const ia = idx[a], ib = idx[b];
      played[g.id][ia]++; played[g.id][ib]++; won[g.id][idx[w]]++;
      met[g.id][ia * n + ib]++; met[g.id][ib * n + ia]++;
    }
    champ[idx[win.f]]++;
  }

  // ---- each slot of each game: who's in it, or who might be ----
  const dist = (gid, side) => {
    const g = GAMES.find((x) => x.id === gid), s = g[side];
    if (s.seed) return [{ rid: seeds[s.seed - 1], p: 1 }];
    const from = s.from;
    return seeds.map((rid, i) => ({ rid, p: won[from][i] / sims })).filter((x) => x.p > 0).sort((x, y) => y.p - x.p);
  };
  const games = GAMES.map((g) => {
    const k = known[g.id], wk = weeks[g.round];
    const slot = (side) => {
      const rid = k[side];
      const cands = rid != null ? [{ rid, p: 1 }] : dist(g.id, side);
      return { rid, seed: rid != null ? seedOf[rid] : null, cands, pts: k.res ? (side === 'a' ? k.res.pa : k.res.pb) : null, proj: rid != null ? mu(rid, wk) : null };
    };
    const a = slot('a'), b = slot('b');
    const pA = a.rid != null && b.rid != null ? (k.res?.status === 'final' ? (k.res.winner === a.rid ? 1 : 0) : won[g.id][idx[a.rid]] / sims) : null;
    return { id: g.id, round: g.round, name: ROUND_NAMES[g.round], week: wk, a, b, pA, status: k.res?.status || null, winner: k.res?.status === 'final' ? k.res.winner : null };
  });
  const byId = Object.fromEntries(games.map((g) => [g.id, g]));
  const champion = byId.f.winner;

  // ---- strength: how well each team projects over the playoff games it still has to play ----
  // The 1 and 2 seeds rest in the first round, so that week isn't theirs: their strength is the weeks they play (Dec 15,
  // Dan's request). Everyone else, the toilet bowl included, is averaged over every playoff week left.
  const left = weeks.filter((w) => w > lastScored);
  const plays = (rid, w) => !(w === weeks[0] && field.includes(rid) && seedOf[rid] <= 2);
  const strengthOf = (rid) => {
    const ws = left.filter((w) => plays(rid, w));
    return ws.length ? ws.reduce((a, w) => a + mu(rid, w), 0) / ws.length : T[rid].projMean;
  };
  const strength = Object.fromEntries(seeds.map((rid) => [rid, strengthOf(rid)]));
  const rankIn = (list) => Object.fromEntries([...list].sort((a, b) => strength[b] - strength[a]).map((rid, i) => [rid, i + 1]));
  const strengthRank = rankIn(field), leagueStrengthRank = rankIn(seeds);

  // ---- each contender's road: a step per round ----
  const roads = {};
  for (const rid of field) {
    const i = idx[rid], sd0 = seedOf[rid];
    const side = [1, 4, 5].includes(sd0) ? ['q1', 's1'] : ['q2', 's2']; // the half of the bracket it plays in
    const steps = [];
    for (const g of GAMES) {
      const inGame = played[g.id][i];
      if (g.id !== 'f' && !side.includes(g.id)) continue;
      if (g.round === 0 && sd0 <= 2) { steps.push({ round: 0, week: weeks[0], name: ROUND_NAMES[0], bye: true, reach: 1, win: 1 }); continue; }
      const opp = seeds.map((o, j) => ({ rid: o, p: inGame ? met[g.id][i * n + j] / inGame : 0 })).filter((x) => x.p > 0.005).sort((x, y) => y.p - x.p);
      const game = byId[g.id];
      const out = game.status === 'final' && game.winner !== rid && (game.a.rid === rid || game.b.rid === rid);
      const gone = !inGame;
      steps.push({
        round: g.round, week: weeks[g.round], name: ROUND_NAMES[g.round], game: g.id,
        reach: inGame / sims, win: inGame ? won[g.id][i] / inGame : 0, opp,
        status: game.a.rid === rid || game.b.rid === rid ? game.status : null,
        pts: game.a.rid === rid ? game.a.pts : game.b.rid === rid ? game.b.pts : null,
        oppPts: game.a.rid === rid ? game.b.pts : game.b.rid === rid ? game.a.pts : null,
        lost: out, gone,
      });
    }
    const alive = !steps.some((s) => s.lost || s.gone);
    roads[rid] = { rid, seed: sd0, steps, champ: champ[i] / sims, final: played.f[i] / sims, semi: played[side[1]][i] / sims, alive, strength: strength[rid], strengthRank: strengthRank[rid] };
  }

  // ---- the toilet bowl: the six who missed, ranked by power score, best of the worst first ----
  const toilet = toiletRids.map((rid) => T[rid]).sort((a, b) => b.score - a.score).map((t, i) => ({ rid: t.rid, rank: i + 1, seed: seedOf[t.rid], strength: strength[t.rid], leagueStrengthRank: leagueStrengthRank[t.rid] }));

  return {
    set, start, weeks, seeds, seedOf, field, games, byId, champion, roads, toilet,
    strength, strengthRank, leagueStrengthRank,
    week: Math.min(Math.max(lastScored + 1, start), start + 2),
    pWin,
  };
}

// the favourite of a set of contenders: highest title odds, the better seed on a tie
export const favourite = (P) => P.field.reduce((b, rid) => (P.roads[rid].champ > P.roads[b].champ ? rid : b), P.field[0]);
