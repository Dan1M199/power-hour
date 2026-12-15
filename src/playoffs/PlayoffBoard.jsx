// On smaller screens the strength table and the futures book share the same six rows.
import { useState } from 'react';
import { Headshot, Xp } from '../shared.jsx';

function Chance({ p, h, decided, label }) {
  const pct = (100 * p).toFixed(1);
  return (
    <span className="po-chance">
      <span className="sr-only">{label}</span>
      <b>{decided || (pct === '0.0' && p > 0 ? '<0.1%' : `${pct}%`)}</b>
      {!decided && p > 0 && p < 1 ? <small>{h.american(p)}</small> : null}
    </span>
  );
}

export function PlayoffBoard({ D, P, me, h, onPick, onBracket }) {
  const [odds, setOdds] = useState(false);
  const final = P.byId.f;
  const rows = P.field.map((rid) => P.roads[rid]).sort((a, b) => odds
    ? b.champ - a.champ || b.final - a.final || a.seed - b.seed
    : a.strengthRank - b.strengthRank);
  return (
    <section className="po-board" aria-label="Playoff rankings and championship odds">
      <div className="po-switch" role="group" aria-label="Sort teams by">
        <button type="button" aria-pressed={!odds} onClick={() => setOdds(false)}>Rankings</button>
        <button type="button" aria-pressed={odds} onClick={() => setOdds(true)}>Championship odds</button>
      </div>
      <div className="po-columns" aria-hidden="true">
        <span>{odds ? 'By title chance' : 'Rest of playoffs'}</span>
        <span>{odds ? 'To final' : 'Pts/wk'}</span>
        <span>Title odds</span>
      </div>
      <ol>{rows.map((r, i) => {
        const t = D.byRid[r.rid], mine = me === r.rid;
        const inFinal = final.a.rid === r.rid || final.b.rid === r.rid;
        return (
          <li key={r.rid}>
            <button type="button" className={`po-entry${mine ? ' mine' : ''}${r.alive ? '' : ' out'}`} onClick={() => onPick(r.rid, true)} aria-controls="po-path">
              <span className="sr-only">Show playoff path for rank </span>
              <span className="po-place">{i + 1}</span>
              <Headshot t={t} cls="po-portrait" h={h} />
              <span className="po-club">
                <b>{t.name}</b>
                <small>{`${mine ? 'You' : h.first(t)}, ${h.ordinal(r.seed)} seed`}</small>
              </span>
              {odds ? <Chance label="Reach the final" p={r.final} h={h} decided={inFinal ? 'In' : !r.alive ? 'Out' : null} />
                : <span className="po-points">{h.f1(r.strength)}<span className="sr-only"> projected points per week</span></span>}
              <Chance label="Win the title" p={r.champ} h={h} decided={P.champion === r.rid ? 'Won' : !r.alive ? 'Out' : null} />
            </button>
          </li>
        );
      })}</ol>
      <div className="po-board-foot">
        <details className="po-method">
          <summary>How it works<Xp /></summary>
          <p>Rankings use projected points per game for the rest of the playoffs. They blend each team's best projected lineup with its scoring so far and skip first-round byes.</p>
          <p>Title odds count how often each team wins in 20,000 simulations. The smaller numbers show the same chances as fair American odds. A bye can give a lower-ranked lineup a better shot.</p>
        </details>
        <button type="button" className="po-jump" onClick={onBracket} aria-controls="po-path">View bracket ↓</button>
      </div>
    </section>
  );
}
