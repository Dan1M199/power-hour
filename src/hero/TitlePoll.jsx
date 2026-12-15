// The title poll on the championship prediction headline (Dan's request Dec 15): the six contenders with the model's
// title odds, tap one to make your pick, then the league's picks show as bars. The pick can change until the
// championship kicks off; a team that's out can't be picked (its picks stay counted).
import { useEffect } from 'react';
import { TeamAvatar } from '../shared.jsx';
import { usePoll, loadPoll, castPick } from './poll.js';

export function TitlePoll({ st, D, h }) {
  const [poll, err] = usePoll();
  const opts = st.poll.options;
  useEffect(() => { loadPoll({ demo: st.poll.demo, field: opts.map((o) => o.rid) }); }, []);
  const total = poll ? Object.values(poll.counts).reduce((a, n) => a + n, 0) : 0;
  const voted = poll?.mine != null;
  const lead = voted ? Math.max(...opts.map((o) => poll.counts[o.rid] || 0)) : 0;
  const foot = !poll ? 'Model odds from 20,000 playouts of the bracket.'
    : !poll.open ? `Picks are closed. ${total} ${total === 1 ? 'pick' : 'picks'} in.`
    : voted ? `${total} ${total === 1 ? 'pick' : 'picks'} so far${poll.local ? ' (demo: yours only)' : ''}. Tap another team to change yours.`
    : 'Tap your champion to see how the league voted.';
  return (
    <div className={`tp${voted ? ' voted' : ''}`} role="group" aria-label="Pick the champion">
      <ol className="tp-list">{opts.map((o) => {
        const t = D.byRid[o.rid], out = o.out || poll?.out?.includes(o.rid);
        const n = poll?.counts?.[o.rid] || 0, share = total ? n / total : 0, mine = poll?.mine === o.rid;
        return (
          <li key={o.rid}>
            <button type="button" className={`tp-opt${mine ? ' on' : ''}${out ? ' out' : ''}${voted && n && n === lead ? ' top' : ''}`}
              disabled={!poll?.open || out} aria-pressed={mine} onClick={() => castPick(o.rid)}
              aria-label={`${t.name}, ${h.pct(o.p)} to win the title${voted ? `, ${n} ${n === 1 ? 'pick' : 'picks'}` : ''}${mine ? ', your pick' : ''}`}>
              {voted ? <span className="tp-fill" style={{ '--s': share }} aria-hidden="true" /> : null}
              <TeamAvatar t={t} cls="tp-av" />
              <span className="tp-name">{t.name}</span>
              <span className="tp-num">{voted ? h.pct(share) : out ? 'Out' : o.american}</span>
            </button>
          </li>
        );
      })}</ol>
      <p className="tp-foot">{err || foot}</p>
    </div>
  );
}
