// The Playoff Hour's numbers (lib/playoffs.js) on the played-out demo snapshots: demo/playoffs.json (the bracket set,
// nothing played) and demo/playoffs2.json (week 15 scored). Rebuild them with scripts/build-playoffs-demo.mjs.
import { readFileSync } from 'node:fs';
import { computeLeague } from '../lib/engine.js';
import { playoffReport } from '../lib/playoffReport.js';
import { playoffPicture } from '../lib/playoffs.js';

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) fails++; };
const near = (a, b, eps = 0.02) => Math.abs(a - b) <= eps;
const league = (file) => {
  const r = JSON.parse(readFileSync(new URL(`../demo/${file}`, import.meta.url)));
  const D = computeLeague({ league: r.league, users: r.users, rosters: r.rosters, matchups: r.matchups, transactions: r.transactions,
    players: r.ros.players, ros: r.ros.values, byes: r.ros.byes || {}, currentWeek: r.state.week, lastScored: r.league.settings.last_scored_leg });
  D.raw = r;
  return D;
};

// ---- the bracket set, nothing played ----
{
  const D = league('playoffs.json'), P = playoffPicture(D);
  const name = (rid) => D.byRid[rid].name;
  ok(P.set && P.start === 15, 'regular season over, bracket starts week 15');
  ok(P.field.length === 6 && P.toilet.length === 6, 'six contenders, six in the toilet bowl');
  ok(P.seeds.every((rid, i) => D.byRid[rid].seed === i + 1), 'seeds follow the standings');
  const q1 = P.byId.q1, q2 = P.byId.q2;
  ok(q1.a.seed === 4 && q1.b.seed === 5 && q2.a.seed === 3 && q2.b.seed === 6, 'wild card games are 4 v 5 and 3 v 6');
  ok(P.byId.s1.a.seed === 1 && P.byId.s1.b.rid == null && P.byId.s1.b.cands.length === 2, 'the 1 seed waits for the 4/5 winner');
  const champSum = P.field.reduce((a, rid) => a + P.roads[rid].champ, 0);
  ok(near(champSum, 1, 1e-9), 'title odds add up to 1');
  const finalSum = P.field.reduce((a, rid) => a + P.roads[rid].final, 0);
  ok(near(finalSum, 2, 1e-9), 'final odds add up to 2');
  ok(P.field.every((rid) => P.roads[rid].champ <= P.roads[rid].final && P.roads[rid].final <= P.roads[rid].semi), 'title <= final <= semifinal for everyone');
  ok(P.field.every((rid) => near(P.roads[rid].champ, D.byRid[rid].champPct, 0.02)), "title odds agree with the engine's (within 2 points)");
  ok(near(q1.pA, P.pWin(q1.a.rid, q1.b.rid, 15), 0.015), 'a wild card win share matches the closed-form odds');
  for (const rid of P.field) {
    const r = P.roads[rid];
    ok(r.steps.length === 3 && r.steps.map((s) => s.round).join() === '0,1,2', `${name(rid)} (${r.seed}): three steps, ${r.steps.map((s) => s.bye ? 'bye' : `${Math.round(s.reach * 100)}%/${Math.round(s.win * 100)}%`).join(' ')}, title ${(r.champ * 100).toFixed(1)}%`);
    const semi = r.steps[1];
    ok(near(semi.opp.reduce((a, o) => a + o.p, 0), 1, 1e-9), `${name(rid)}: semifinal opponents add up to 1`);
  }
  ok(new Set(Object.values(P.strengthRank)).size === 6, 'strength ranks 1 to 6');
  ok(P.toilet.map((t) => t.rank).join() === '1,2,3,4,5,6' && P.toilet.every((t, i, a) => !i || D.byRid[a[i - 1].rid].score >= D.byRid[t.rid].score), 'toilet bowl ranked by power score');
  for (const rid of P.field) {
    const report = playoffReport(D, P, D.byRid[rid]);
    const bye = P.seedOf[rid] <= 2;
    ok(report.next.week === (bye ? 16 : 15) && report.matchups.length === (bye ? 2 : 1), `${name(rid)}: scouts the next actual round`);
    ok(near(report.exits.reduce((sum, x) => sum + x.p, 0), 1, 1e-9), 'finish probabilities cover the bracket');
    ok(near(report.titleIfWin * report.next.win, P.roads[rid].champ, 1e-9), 'conditional title odds reconcile');
    ok(report.matchups.every((m) => m.keys.edges.length && m.keys.depth?.drop > 0), 'position edges and replacement cost');
  }
  ok(playoffReport(D, P, D.byRid[P.seeds[6]]).cut.rid === P.seeds[5], 'outside teams compare to the actual cutoff');
  const again = playoffPicture(D);
  ok(JSON.stringify(again.roads) === JSON.stringify(P.roads), 'deterministic');
}

// ---- week 15 scored ----
{
  const D = league('playoffs2.json'), P = playoffPicture(D);
  ok(P.byId.q1.status === 'final' && P.byId.q2.status === 'final', 'wild card games read as final');
  const w = P.byId.q1.winner, l = P.byId.q1.a.rid === w ? P.byId.q1.b.rid : P.byId.q1.a.rid;
  ok(P.byId.s1.b.rid === w, 'the 4/5 winner moves into the 1 seed\'s semifinal');
  const recap = playoffReport(D, P, D.byRid[l]);
  ok(!recap.next && recap.last.lost, 'eliminated team gets a recap without predictions');
  ok(playoffReport(D, P, D.byRid[w]).matchups.length === 1, 'winner gets a confirmed semifinal matchup');
  ok(P.roads[l].champ === 0 && !P.roads[l].alive, 'the loser is out');
  ok(P.roads[w].steps[0].win === 1 && P.roads[w].semi === 1, 'the winner is through for sure');
  ok(near(P.field.reduce((a, rid) => a + P.roads[rid].champ, 0), 1, 1e-9), 'title odds still add up to 1');
  ok(P.byId.s1.pA != null && P.byId.s1.status == null, 'the semifinal has odds, no result');
}

// ---- the bye week isn't the bye teams' ----
{
  const D = league('playoffs.json'), seeds = playoffPicture(D).seeds;
  const one = D.byRid[seeds[0]], three = D.byRid[seeds[2]];
  one.muWeek[15] = 999; three.muWeek[15] = 999; // a wild week 15 for the 1 seed (resting) and the 3 seed (playing)
  const P = playoffPicture(D);
  ok(near(P.strength[seeds[0]], (one.muWeek[16] + one.muWeek[17]) / 2, 1e-9), "the 1 seed's strength leaves out its bye week");
  ok(near(P.strength[seeds[2]], (999 + three.muWeek[16] + three.muWeek[17]) / 3, 1e-9), "the 3 seed's strength counts week 15, which it plays");
}

console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exitCode = fails ? 1 : 0;
