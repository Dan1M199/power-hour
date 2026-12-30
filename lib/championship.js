// The Championship Hour (Dan's request Dec 30): everything the front page says about the title game. Pure, like the
// engine: no DOM, runs in the browser and in Node (scripts/test-championship.mjs).
//
// titleGame(D, P) is null until both finalists are known (P is lib/playoffs.js's picture). The win odds are the
// bracket's own (P.byId.f.pA), so every page agrees; the lineups are the ones set in Sleeper, through the matchup
// breakdown (lib/matchup.js). Every sentence is built from the snapshot and dropped when its premise doesn't hold.
import { breakdown, nfl } from './matchup.js';
import { normCdf } from './playoffs.js';
import { SLATE } from './nflweek.js';

const f1 = (x) => Number(x || 0).toFixed(1);
const pct = (x) => `${Math.round(x * 100)}%`;
const ord = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const list = (a) => (a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const poss = (n) => (n.endsWith('s') ? `${n}'` : `${n}'s`);
const an = (x) => (/^(8|11|18)/.test(String(x)) ? `an ${x}` : `a ${x}`);
const ptsOf = (m) => m?.custom_points ?? m?.points ?? 0;
const FLEX = ['RB', 'WR', 'TE'];
const ROOM = { QB: 'quarterback', RB: 'running back', WR: 'receiver', TE: 'tight end', FLEX: 'the flex', K: 'kicker', DEF: 'defense' };

// one player's points in every scored week, whoever had him then. A zero is a week he didn't play (a bye, an injury),
// except for a kicker or a defense, where it's a score.
export function playerWeeks(D, id, raw = D.raw) {
  const zeroCounts = ['K', 'DEF'].includes(D.helpers.posOf(id)), out = [];
  for (let w = 1; w <= D.meta.lastScored; w++) {
    let pts = null;
    for (const m of raw.matchups?.[w] || []) {
      const p = m.players_points?.[id] ?? (m.starters || []).reduce((a, s, i) => (s === id ? m.starters_points?.[i] ?? a : a), null);
      if (p != null) { pts = p; break; }
    }
    if (pts == null || D.helpers.byeOf(id) === w || (!pts && !zeroCounts)) continue;
    out.push({ week: w, pts });
  }
  return out;
}

// how a player comes in: his last three games against his average before them
export function trendOf(weeks) {
  if (weeks.length < 5) return { weeks, avg: weeks.length ? mean(weeks.map((x) => x.pts)) : null, last3: null, delta: 0, tone: 'flat' };
  const pts = weeks.map((x) => x.pts), avg = mean(pts), last3 = mean(pts.slice(-3)), before = mean(pts.slice(0, -3)), delta = last3 - before;
  const big = Math.max(3, before * 0.25);
  return { weeks, avg, last3, before, delta, tone: delta >= big ? 'hot' : delta <= -big ? 'cold' : 'flat', best: weeks.reduce((a, x) => (x.pts > a.pts ? x : a)) };
}

// a team's scores in every week it had a game: the regular season, then its playoff games
function gamesOf(P, t) {
  const reg = t.weeks.map((g) => ({ week: g.week, pts: g.pts, opp: g.opp, oppPts: g.oppPts, won: g.result === 'W', playoff: false }));
  const po = P.roads[t.rid].steps.filter((s) => s.status === 'final').map((s) => ({ week: s.week, pts: s.pts, opp: s.opp[0].rid, oppPts: s.oppPts, won: !s.lost, playoff: true, name: s.name }));
  return [...reg, ...po];
}
// a team's place in the standings after week w (wins, ties as half, then points for)
export function placeAfter(D, rid, w) {
  const rows = D.teams.map((t) => { const g = t.weeks.filter((x) => x.week <= w); return { rid: t.rid, w: g.filter((x) => x.result === 'W').length + 0.5 * g.filter((x) => x.result === 'T').length, l: g.filter((x) => x.result === 'L').length, pf: g.reduce((a, x) => a + x.pts, 0) }; })
    .sort((a, b) => b.w - a.w || b.pf - a.pf);
  const i = rows.findIndex((x) => x.rid === rid);
  return { week: w, place: i + 1, rec: `${Math.floor(rows[i].w)}-${rows[i].l}` };
}
// the best starter in a team's lineup that week
export function starOf(D, rid, w, raw = D.raw) {
  const m = raw.matchups?.[w]?.find((x) => x.roster_id === rid);
  return (m?.starters || []).map((id, i) => ({ id, pts: m.starters_points?.[i] ?? m.players_points?.[id] })).filter((x) => x.id !== '0' && x.pts != null).sort((a, b) => b.pts - a.pts)[0] || null;
}
function bestStreak(games) {
  let best = null, run = 0;
  games.forEach((g) => { run = g.won ? run + 1 : 0; if (run && (!best || run >= best.n)) best = { n: run, to: g.week }; });
  return best;
}

/** One finalist's season as a few short chapters: {head, text}. */
function chapters(D, P, t, first, raw) {
  const F = first(t), r = P.roads[t.rid], games = gamesOf(P, t), reg = games.filter((g) => !g.playoff), out = [];
  const rec = `${t.wins}-${t.losses}${t.ties ? `-${t.ties}` : ''}`;
  const places = reg.filter((g) => g.week >= 3).map((g) => placeAfter(D, t.rid, g.week));
  const low = places.reduce((a, b) => (!a || b.place >= a.place ? b : a), null);
  const cut = D.meta.playoffTeams;
  const since = low ? reg.filter((g) => g.week > low.week) : [], w = since.filter((g) => g.won).length;
  if (low && low.place > cut && since.length) out.push({ head: low.place >= D.teams.length - 3 ? `Left for dead in week ${low.week}` : `On the outside in week ${low.week}`, text: `${F} was ${low.rec} and ${ord(low.place)} in the standings, outside the playoffs. Then came ${an(`${w}-${since.length - w}`)} finish, ${an(rec)} record and the ${ord(t.seed)} seed.` });
  else if (low) out.push({ head: low.place <= 2 ? 'In front all year' : 'Never out of it', text: `${F} went ${rec} for the ${ord(t.seed)} seed${reg.length >= 3 ? `, and never sat lower than ${ord(low.place)} after week 3` : ''}.` });
  const top = reg.reduce((a, g) => (!a || g.pts > a.pts ? g : a), null), star = top && starOf(D, t.rid, top.week, raw), st = bestStreak(reg);
  if (top) out.push({ head: `The week ${top.week} statement`, text: `${f1(top.pts)} points, the season high${D.byRid[top.opp] ? `, ${top.won ? 'to bury' : 'and still a loss to'} ${first(D.byRid[top.opp])}` : ''}.${star ? ` ${D.helpers.nameOf(star.id)} had ${f1(star.pts)} of them.` : ''}${st?.n >= 3 ? ` The best run was ${st.n} wins in a row, through week ${st.to}.` : ''}` });
  r.steps.filter((s) => s.round < 2).forEach((s) => {
    if (s.bye) { out.push({ head: `Week ${s.week}: feet up`, text: `The ${ord(t.seed)} seed bought ${F} a bye. Everybody else had to play.` }); return; }
    if (s.status !== 'final') return;
    const O = D.byRid[s.opp[0].rid], m = s.pts - s.oppPts, mvp = starOf(D, t.rid, s.week, raw);
    out.push({ head: `Week ${s.week}: ${m < 5 ? 'survived' : m >= 30 ? 'flattened' : 'beat'} ${first(O)}`,
      text: `${f1(s.pts)} to ${f1(s.oppPts)} in the ${s.name.toLowerCase()}${m < 5 ? `, a ${f1(m)}-point escape` : ''}.${mvp ? ` ${D.helpers.nameOf(mvp.id)} led the way with ${f1(mvp.pts)}.` : ''}${P.seedOf[O.rid] < t.seed ? ` The ${ord(P.seedOf[O.rid])} seed went home.` : ''}` });
  });
  return out;
}

const WATCH_HEAD = { 100: 'A hole in the lineup', 90: 'Points on the bench', 85: 'Doubtful', 60: 'Injury watch', 70: 'The biggest edge', 65: 'Nothing in it', 55: 'A hill to climb', 50: 'The swing player', 45: 'The stack', 40: 'Same offense, both sides' };

/**
 * D: the computed league; P: playoffPicture(D); first(t): the manager's first name.
 * Returns { week, status: 'ahead'|'live'|'final', a, b, pA, fav, dog, spread, total, outcomes, rows, reasons, upset,
 * deciders, watch, idle, ghost, meetings, tape, first/last kickoffs } or null.
 */
export function titleGame(D, P, { raw = D.raw, first = (t) => t.owner } = {}) {
  const f = P?.set && P.byId.f;
  if (!f || f.a.rid == null || f.b.rid == null) return null;
  const { week } = f, A = D.byRid[f.a.rid], B = D.byRid[f.b.rid], H = D.helpers, slots = D.meta.slots;
  const rowOf = (rid) => raw.matchups?.[week]?.find((m) => m.roster_id === rid);
  const ra = rowOf(A.rid), rb = rowOf(B.rid), done = f.status === 'final';
  const F = { a: first(A), b: first(B) };

  // ---- the lineups, slot by slot; once the week is scored, what they actually put up ----
  let rows, totals, groups = [], tips = [], source = { a: 'set', b: 'set' };
  if (done) {
    const got = (m, i) => { const id = m?.starters?.[i]; return id && id !== '0' ? { ...H.player(id), proj: m.starters_points?.[i] ?? 0, played: true } : null; };
    rows = slots.map((slot, i) => { const a = got(ra, i), b = got(rb, i); return { slot, a, b, edge: (a?.proj || 0) - (b?.proj || 0) }; });
    totals = { a: ptsOf(ra), b: ptsOf(rb) };
  } else {
    const bd = breakdown(D, { week, a: A.rid, b: B.rid, startersA: ra?.starters || [], startersB: rb?.starters || [] });
    ({ rows, totals, groups, source } = bd);
    tips = bd.watch.filter((x) => WATCH_HEAD[x.pri]); // its form line only knows the regular season
  }
  const trends = {};
  rows.forEach((r) => ['a', 'b'].forEach((k) => { if (r[k]) trends[r[k].id] = trendOf(playerWeeks(D, r[k].id, raw)); }));

  // ---- the numbers ----
  const muA = done ? totals.a : f.a.proj, muB = done ? totals.b : f.b.proj, pA = f.pA, diff = muA - muB;
  const sdOf = (t) => t.sdWeek?.[week] ?? t.projSd ?? D.meta.sd ?? 22, sd = Math.sqrt(sdOf(A) ** 2 + sdOf(B) ** 2);
  const over = (x) => (sd > 0 ? normCdf((diff - x) / sd) : diff > x ? 1 : 0); // P(A wins by more than x)
  const outcomes = done ? null : [
    { side: 'a', label: 'by 20 or more', p: over(20) }, { side: 'a', label: 'by 5 to 20', p: over(5) - over(20) },
    { side: 'n', label: 'inside 5 points', p: over(-5) - over(5) },
    { side: 'b', label: 'by 5 to 20', p: over(-20) - over(-5) }, { side: 'b', label: 'by 20 or more', p: 1 - over(-20) },
  ];
  // every starter's game is over but Sleeper hasn't scored the week yet: the result is in, unofficially
  const starters = rows.flatMap((r) => [r.a, r.b]).filter(Boolean);
  const unofficial = !done && f.status === 'live' && starters.length > 0 && starters.every((p) => p.played);
  const status = done || unofficial ? 'final' : f.status === 'live' ? 'live' : 'ahead';
  const winner = done ? f.winner : unofficial && f.a.pts !== f.b.pts ? (f.a.pts > f.b.pts ? A.rid : B.rid) : null;
  const favKey = pA >= 0.5 ? 'a' : 'b', dogKey = favKey === 'a' ? 'b' : 'a';

  // ---- this season between them ----
  const ga = gamesOf(P, A), gb = gamesOf(P, B);
  const ghost = ga.map((x) => { const y = gb.find((g) => g.week === x.week); return y && { week: x.week, a: x.pts, b: y.pts, d: x.pts - y.pts, met: x.opp === B.rid }; }).filter(Boolean);
  const meetings = ghost.filter((x) => x.met);
  const ghostA = ghost.filter((x) => x.d > 0).length, ghostB = ghost.filter((x) => x.d < 0).length;
  const form = (g) => mean(g.slice(-3).map((x) => x.pts));

  // ---- the tale of the tape ----
  const row = (label, a, b, fmt = f1, low = false) => (a == null || b == null || Number.isNaN(a) || Number.isNaN(b) ? null : { label, a, b, sa: fmt(a), sb: fmt(b), edge: a === b ? null : (a > b) !== low ? 'a' : 'b' });
  const high = (g) => Math.max(...g.map((x) => x.pts)), floor = (g) => Math.min(...g.map((x) => x.pts));
  const tape = [
    row('Regular season wins', A.wins + A.ties / 2, B.wins + B.ties / 2, (x) => String(x)),
    row('Points a game', mean(ga.map((x) => x.pts)), mean(gb.map((x) => x.pts))),
    row('Last three games', form(ga), form(gb)),
    row('Best week', high(ga), high(gb)),
    row('Worst week', floor(ga), floor(gb)),
    row('Win rate against the whole league', A.allPlayPct, B.allPlayPct, pct),
    row('Best possible lineup, actually played', A.efficiency <= 1 ? A.efficiency : null, B.efficiency <= 1 ? B.efficiency : null, pct),
    A.moves || B.moves ? row('Waiver moves', A.moves, B.moves, (x) => String(x)) : null,
  ].filter(Boolean);

  // ---- why the pick ----
  const sideOf = (k) => (k === 'a' ? A : B), sign = favKey === 'a' ? 1 : -1;
  const reasons = [], upset = [];
  if (!done) {
    const edges = groups.map((g) => ({ ...g, e: sign * g.edge })).sort((x, y) => y.e - x.e);
    const lead = (g, k) => list(g.rows.map((r) => r[k]?.name).filter(Boolean));
    const room = (k) => (k === 'FLEX' ? 'in the flex' : `at ${ROOM[k]}`);
    const e = edges[0], h = edges.at(-1);
    if (e?.e >= 1) reasons.push({ head: `${f1(e.e)} points clear ${room(e.key)}`, text: `${lead(e, favKey)} against ${lead(e, dogKey)}. No other spot on the card tilts further ${poss(F[favKey])} way.` });
    const fa = form(favKey === 'a' ? ga : gb), fd = form(favKey === 'a' ? gb : ga);
    if (fa - fd >= 3) reasons.push({ head: 'Hotter at the right time', text: `${F[favKey]} averages ${f1(fa)} over the last three games. ${F[dogKey]} is at ${f1(fd)}.` });
    const gf = favKey === 'a' ? ghostA : ghostB, gd = favKey === 'a' ? ghostB : ghostA;
    if (gf > gd) reasons.push({ head: `${gf}-${gd} if they'd met every week`, text: `Line up the scores from the ${ghost.length} weeks both teams played and ${F[favKey]} wins more of them.` });
    const cons = (favKey === 'a' ? A : B).consistency, dcons = (favKey === 'a' ? B : A).consistency;
    if (dcons - cons >= 3) reasons.push({ head: 'The steadier team', text: `${poss(F[favKey])} scores swing about ${f1(cons)} points week to week, against ${f1(dcons)} for ${F[dogKey]}.` });
    if (reasons.length < 2) reasons.push({ head: `${f1(Math.abs(diff))} points on projection`, text: `${f1(sign > 0 ? muA : muB)} to ${f1(sign > 0 ? muB : muA)}, lineup against lineup. That's the whole edge.` });
    if (h && h.e <= -1) upset.push({ head: `Win big ${room(h.key)}`, text: `${lead(h, dogKey)} against ${lead(h, favKey)} is ${poss(F[dogKey])} best spot, worth ${f1(-h.e)} points.` });
    const boom = rows.map((r) => r[dogKey]).filter((p) => p && !p.played && p.proj > 0 && p.ceil != null).sort((x, y) => (y.ceil - y.proj) - (x.ceil - x.proj))[0];
    if (boom) upset.push({ head: `A ceiling game from ${boom.name}`, text: `The projection says ${f1(boom.proj)}. The ceiling is about ${f1(boom.ceil)}, ${f1(boom.ceil - boom.proj)} points nobody is counting on.` });
    if (fd - fa >= 3) upset.push({ head: 'Ride the form', text: `${F[dogKey]} averages ${f1(fd)} over the last three games, ${f1(fd - fa)} more than ${F[favKey]}.` });
  }

  // ---- the NFL games that carry it ----
  const slate = SLATE[week] || [];
  let ca = 0, cb = 0;
  const watch = [], idle = [];
  slate.forEach((g) => {
    const on = (k) => rows.map((r) => r[k]).filter((p) => p && (p.team === g.away || p.team === g.home)).sort((x, y) => y.proj - x.proj);
    const pa = on('a'), pb = on('b');
    if (!pa.length && !pb.length) { idle.push(g); return; }
    const sa = pa.reduce((x, p) => x + p.proj, 0), sb = pb.reduce((x, p) => x + p.proj, 0);
    ca += sa; cb += sb;
    watch.push({ ...g, pa, pb, sa, sb, total: sa + sb, afterA: ca, afterB: cb, played: [...pa, ...pb].every((p) => p.played), both: pa.length > 0 && pb.length > 0 });
  });
  const biggest = watch.reduce((a, g) => (!a || g.total > a.total ? g : a), null);
  if (biggest) biggest.top = true;

  // ---- what could decide it ----
  const deciders = tips.map((x) => ({ side: x.tone, head: WATCH_HEAD[x.pri], text: x.text, pri: x.pri }));
  const add = (pri, side, head, text) => deciders.push({ pri, side, head, text });
  if (!done && watch.length) {
    // games that kick off together count as one: the first window and the last
    const at = (kick) => watch.filter((g) => g.kick === kick).reduce((x, g) => ({ pa: [...x.pa, ...g.pa], pb: [...x.pb, ...g.pb], played: x.played && g.played, games: [...x.games, g] }), { pa: [], pb: [], played: true, games: [] });
    const l = at(watch.at(-1).kick), o = at(watch[0].kick), windows = new Set(watch.map((g) => g.kick)).size;
    const where = (x) => list(x.games.map((g) => `${nfl(g.away)} at ${nfl(g.home)}`));
    const names = (ps) => list(ps.map((p) => p.name));
    if (windows > 1 && !l.played) {
      const hammer = l.pa.length && !l.pb.length ? 'a' : l.pb.length && !l.pa.length ? 'b' : null;
      add(88, hammer || 'n', 'Who has the last word', hammer ? `${F[hammer]} does. ${names(hammer === 'a' ? l.pa : l.pb)} ${(hammer === 'a' ? l.pa : l.pb).length > 1 ? 'play' : 'plays'} in ${where(l)}, after everybody on the other side is finished.`
        : `Both sides are still playing in the last window, ${where(l)}: ${names(l.pa)} for ${F.a}, ${names(l.pb)} for ${F.b}. Don't go to bed early.`);
    }
    if (windows > 1 && !o.played) add(48, o.pa.length && o.pb.length ? 'n' : o.pa.length ? 'a' : 'b', 'First on the board', `It starts with ${where(o)}: ${[o.pa.length ? `${names(o.pa)} for ${F.a}` : '', o.pb.length ? `${names(o.pb)} for ${F.b}` : ''].filter(Boolean).join(', ')}.`);
    if (biggest.both && !l.games.includes(biggest) && !o.games.includes(biggest)) add(72, 'n', 'The game inside the game', `${nfl(biggest.away)} at ${nfl(biggest.home)} carries ${f1(biggest.total)} projected points: ${names(biggest.pa)} for ${F.a}, ${names(biggest.pb)} for ${F.b}.`);
  }
  if (!done) {
    const live = rows.flatMap((r) => ['a', 'b'].map((k) => r[k] && !r[k].played && r[k].proj > 0 && { k, p: r[k], t: trends[r[k].id] })).filter(Boolean);
    const hot = live.filter((x) => x.t.tone === 'hot').sort((x, y) => y.t.delta - x.t.delta)[0], cold = live.filter((x) => x.t.tone === 'cold').sort((x, y) => x.t.delta - y.t.delta)[0];
    if (hot) add(68, hot.k, 'The hot hand', `${hot.p.name} averages ${f1(hot.t.last3)} over the last three games, up from ${f1(hot.t.before)} before that. ${F[hot.k]} needs one more.`);
    if (cold) add(58, cold.k, 'The cold spell', `${cold.p.name} is down to ${f1(cold.t.last3)} a game over the last three, from ${f1(cold.t.before)}. ${F[cold.k]} is starting a slump in a final.`);
  }
  deciders.sort((x, y) => y.pri - x.pri);
  // managers by first name, like the rest of the page (the matchup breakdown writes team names)
  deciders.forEach((x) => { for (const t of [A, B]) x.text = x.text.replaceAll(t.name, first(t)); });
  // the names in each line, for bolding
  const names = starters.concat([A, B].flatMap((t) => t.players.map((id) => H.player(id)).filter(Boolean))).map((p) => p.name);
  deciders.forEach((x) => (x.names = [...new Set(names)].filter((n) => x.text.includes(n))));

  const side = (k) => {
    const t = sideOf(k), g = k === 'a' ? ga : gb;
    return { k, t, first: F[k], seed: P.seedOf[t.rid], proj: k === 'a' ? muA : muB, lineup: totals[k], pts: k === 'a' ? f.a.pts : f.b.pts, win: k === 'a' ? pA : 1 - pA,
      games: g, form: form(g), chapters: chapters(D, P, t, first, raw), set: source[k] === 'set', banked: status === 'live' ? f[k].pts : null,
      toPlay: rows.map((r) => r[k]).filter((p) => p && !p.played).length };
  };
  return {
    week, status, unofficial, winner, a: side('a'), b: side('b'), pA, favKey, dogKey, spread: Math.abs(diff), total: muA + muB, outcomes,
    rows, trends, reasons: reasons.slice(0, 3), upset: upset.slice(0, 2), deciders: deciders.slice(0, 8), watch, idle, ghost, ghostA, ghostB, meetings, tape,
    kickoff: slate[0]?.kick ?? null,
  };
}

/** A manager who isn't in the final, with the facts for the poster: how it ended and how close it was. Null for a finalist. */
export function missing(D, P, G, t, { raw = D.raw, first = (x) => x.owner } = {}) {
  if (!t || !G || t.rid === G.a.t.rid || t.rid === G.b.t.rid) return null;
  const r = P.roads[t.rid], H = D.helpers;
  const lost = r?.steps.find((s) => s.lost);
  const wk = lost?.week ?? t.weeks.filter((g) => g.result === 'L').at(-1)?.week;
  const reg = t.weeks.find((g) => g.week === wk);
  const game = lost ? { week: lost.week, pts: lost.pts, oppPts: lost.oppPts, opp: lost.opp[0].rid, name: lost.name } : reg ? { week: reg.week, pts: reg.pts, oppPts: reg.oppPts, opp: reg.opp, name: null } : null;
  // the one swap that would have won the game they went out in
  let swap = null;
  if (game) {
    const m = raw.matchups?.[game.week]?.find((x) => x.roster_id === t.rid), gap = game.oppPts - game.pts, pp = m?.players_points || {};
    const fits = (slot, pos) => (slot === 'FLEX' ? FLEX.includes(pos) : slot === pos);
    (m?.starters || []).forEach((s, i) => (m.players || []).filter((id) => !m.starters.includes(id) && pp[id] != null).forEach((b) => {
      const d = pp[b] - (m.starters_points?.[i] ?? pp[s] ?? 0);
      if (fits(D.meta.slots[i], H.posOf(b)) && d > gap && (!swap || d > swap.d)) swap = { d, in: H.nameOf(b), inPts: pp[b], out: s === '0' ? 'an empty slot' : H.nameOf(s), outPts: m.starters_points?.[i] ?? 0 };
    }));
  }
  const cut = D.byRid[P.field.at(-1)], winsOf = (x) => x.wins + x.ties / 2;
  const fav = D.byRid[G[G.favKey].t.rid];
  return {
    t, first: first(t), madeIt: !!r, seed: P.seedOf[t.rid], game, swap, oppFirst: game ? first(D.byRid[game.opp]) : null,
    gapWins: r ? 0 : winsOf(cut) - winsOf(t), gapPts: r ? 0 : cut.pf - t.pf,
    vsFav: G.status === 'ahead' ? { first: first(fav), p: P.pWin(t.rid, fav.rid, G.week) } : null,
    star: [...t.players].sort((a, b) => H.valueOf(b) - H.valueOf(a)).slice(0, 1).map((id) => H.nameOf(id))[0] || null,
  };
}
