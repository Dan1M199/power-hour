// The title poll (api/votes.js, poll=title): who the league thinks wins the championship, drawn on the lead headline.
// Loaded the first time the poll's slide renders. In the demo there's no vote store, so a pick stays on this device
// (local), which is enough to try it.
import { useSyncExternalStore } from 'react';
import { get as lsGet, put as lsPut } from '../storage.js';

let POLL = null; // { open, field, out, counts: { rid: n }, mine, local? } once loaded
let ERROR = null;
let started = false;
const subs = new Set();
const set = (p, e = null) => { POLL = p; ERROR = e; subs.forEach((f) => f()); };
let last = [POLL, ERROR];
const read = () => (last[0] === POLL && last[1] === ERROR ? last : (last = [POLL, ERROR]));

/** [poll, error] for a React component, kept current */
export const usePoll = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read);

// the same device id as the fan picks (src/games/votes.js)
const voterId = () => {
  let v = lsGet('ph-voter');
  if (!v) { v = crypto.randomUUID?.() || `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`; lsPut('ph-voter', v); }
  return v;
};
const DEMO_KEY = 'ph-demo-title-pick';
const localPoll = (field) => {
  const mine = Number(lsGet(DEMO_KEY)) || null;
  return { open: true, field, out: [], counts: Object.fromEntries(field.map((rid) => [rid, rid === mine ? 1 : 0])), mine, local: true };
};

/** demo: the playoff field, worked out on the page; otherwise the store is asked once */
export async function loadPoll({ demo, field }) {
  if (started) return;
  started = true;
  if (demo) return set(localPoll(field));
  try {
    const r = await fetch(`/api/votes?poll=title&voter=${encodeURIComponent(voterId())}`);
    if (!r.ok) return;
    const body = await r.json();
    if (body.enabled) set(body);
  } catch { /* offline or no API: the slide shows the model's odds without voting */ }
}

/** Shows the pick at once, then confirms it with the server; a refusal or an outage puts the old picks back. */
export async function castPick(rid) {
  if (!POLL?.open || POLL.mine === rid) return;
  if (POLL.local) { lsPut(DEMO_KEY, String(rid)); return set(localPoll(POLL.field)); }
  const before = POLL, next = structuredClone(POLL);
  if (next.mine != null) next.counts[next.mine] = Math.max(0, (next.counts[next.mine] || 1) - 1);
  next.counts[rid] = (next.counts[rid] || 0) + 1;
  next.mine = rid;
  set(next);
  try {
    const r = await fetch('/api/votes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ poll: 'title', pick: rid, voter: voterId() }) });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status >= 500 || !body.error ? 'Pick not saved. Try again in a moment.' : `${body.error}.`);
    set(body);
  } catch (e) {
    set(before, e instanceof TypeError ? 'Pick not saved: no connection. Try again in a moment.' : e.message);
  }
}
