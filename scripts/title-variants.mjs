// The title game partly played, played out but not scored, and scored, made from demo/playoffs3.json, for
// scripts/test-championship.mjs. As a command it writes one out: node scripts/title-variants.mjs live /tmp/live.json
import { readFileSync, writeFileSync } from 'node:fs';
import { SLATE } from '../lib/nflweek.js';

export const base = () => JSON.parse(readFileSync(new URL('../demo/playoffs3.json', import.meta.url)));

/** kind: 'live' (Saturday night: two games in), 'played' (every game in, not scored yet) or 'final' (scored). */
export function variant(kind, r = base()) {
  const pl = r.ros.players, v = r.ros.values;
  const early = SLATE[17].filter((g) => g.kick < Date.UTC(2027, 0, 3, 12)).flatMap((g) => [g.away, g.home]);
  for (const m of r.matchups[17]) {
    const pts = {};
    for (const id of m.players) {
      const team = pl[id]?.t || id;
      if (kind === 'live' && !early.includes(team)) continue;
      pts[id] = Math.round(((v[id]?.wk || 6) * (0.6 + ((+id || 40) % 9) / 10) + 0.4) * 10) / 10;
    }
    m.players_points = pts;
    m.starters_points = m.starters.map((id) => pts[id] || 0);
    m.points = Math.round(m.starters_points.reduce((a, b) => a + b, 0) * 100) / 100;
  }
  if (kind === 'final') { r.league.settings.last_scored_leg = 17; r.state.week = r.state.display_week = r.state.leg = 18; }
  return r;
}

if (process.argv[1]?.endsWith('title-variants.mjs')) writeFileSync(process.argv[3], JSON.stringify(variant(process.argv[2])));
