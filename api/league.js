// GET /api/league — one snapshot of everything the site reads from Sleeper for the league.
//
// The front end asks for /api/league?d=<key>. The key is set by the news clock (lib/newsclock.js): the Central date,
// rolling over at 6am so last night's games are final, plus a "-late" copy after Sunday night football. That is the
// whole Sleeper schedule. Any other key is redirected to the current one, and each snapshot is kept in the store
// (lib/snapstore.js), so the CDN purge on every deploy, odd query strings or many visitors never cause another pull.
import { leagueKey } from '../lib/newsclock.js';
import { once } from '../lib/snapstore.js';

const LEAGUE_ID = '1312001652454088704';
const SLEEPER = 'https://api.sleeper.app/v1';

async function getJSON(path) {
  const r = await fetch(`${SLEEPER}${path}`);
  if (!r.ok) throw new Error(`Sleeper ${r.status} on ${path}`);
  return r.json();
}

export async function snapshot() {
  const [state, league, users, rosters] = await Promise.all([
    getJSON('/state/nfl'),
    getJSON(`/league/${LEAGUE_ID}`),
    getJSON(`/league/${LEAGUE_ID}/users`),
    getJSON(`/league/${LEAGUE_ID}/rosters`),
  ]);
  const regEnd = (league.settings?.playoff_week_start || 15) - 1;
  // the regular season, then the playoff weeks reached so far (approved by Dan Dec 15, for the Playoff Hour's bracket):
  // one more call in week 15, two in week 16, three in week 17, at the same pull times
  const rounds = { 4: 2, 6: 3, 8: 3 }[league.settings?.playoff_teams] || 3;
  const leg = state.leg || state.week || 1;
  const last = Math.max(regEnd, Math.min(regEnd + rounds, leg));
  const weeks = Array.from({ length: last }, (_, i) => i + 1);
  const txWeeks = Array.from({ length: Math.max(1, Math.min(18, state.leg || state.week || 1)) }, (_, i) => i + 1);
  const [mus, txs] = await Promise.all([
    Promise.all(weeks.map((w) => getJSON(`/league/${LEAGUE_ID}/matchups/${w}`).catch(() => []))),
    Promise.all(txWeeks.map((w) => getJSON(`/league/${LEAGUE_ID}/transactions/${w}`).catch(() => []))),
  ]);
  return {
    fetched: new Date().toISOString(),
    state, league, users, rosters,
    matchups: Object.fromEntries(weeks.map((w, i) => [w, mus[i]])),
    transactions: txs.flat(),
  };
}

const askedKey = (req) => req.query?.d ?? (req.url ? new URL(req.url, 'http://x').searchParams.get('d') : null);

export default async function handler(req, res) {
  try {
    // only the current key is served; anything else redirects to it, so every visitor reads the same snapshot
    const key = leagueKey(), canonical = key;
    const asked = askedKey(req);
    if (req.url && asked !== canonical) {
      // a key that's about to become current (a page whose clock runs a little fast, just before a scheduled pull)
      // mustn't have its redirect to the old snapshot cached, or that URL would serve the old one after the switch
      const soon = leagueKey(new Date(Date.now() + 120000));
      res.setHeader('Cache-Control', soon !== key && String(asked || '') === soon ? 'no-store' : 'public, s-maxage=60');
      res.setHeader('Location', `/api/league?d=${encodeURIComponent(canonical)}`);
      return res.status(307).end();
    }
    // three days in the store: long enough to outlive any deploy, short enough to clean itself up
    const { body, from } = await once('league', key, async () => ({ body: await snapshot(), ttl: 3 * 86400 }));
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Snapshot', `${canonical} ${from}`);
    // a key's snapshot never changes (a new pull is a new key), so browsers can keep it too: a second visit within the
    // hour opens without asking for the data again
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600');
    res.status(200).send(JSON.stringify(body));
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: String(e.message || e) });
  }
}
