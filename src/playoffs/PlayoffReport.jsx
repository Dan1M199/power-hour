import { useState } from 'react';
import { playoffReport } from '../../lib/playoffReport.js';

function Recap({ D, t, h, report, P }) {
  const { last, cut, gap, comparison, week } = report;
  if (cut) {
    const points = cut.pf - t.pf;
    return <>
      <h3>{P.set ? 'Outside the playoff field' : 'Chasing the sixth seed'}</h3>
      <p>{gap > 0 ? `${t.name} sits ${gap} ${gap === 1 ? 'win' : 'wins'} behind ${cut.name} for the last spot.`
        : `${t.name} and ${cut.name} tied on record.${points > 0 ? ` The points tiebreak went to ${cut.name} by ${points.toFixed(2)}.` : ''}`}</p>
      {comparison != null ? <p><b>What if they played?</b>{` In a hypothetical Week ${week} matchup, ${h.first(t)} would have a ${h.pct(comparison)} chance to beat ${h.first(cut)}.`}</p> : null}
    </>;
  }
  if (!last) return <p>No playoff games left.</p>;
  const opp = D.byRid[last.opp[0].rid];
  const margin = Math.abs(last.pts - last.oppPts);
  const box = D.raw?.matchups?.[last.week]?.find((m) => m.roster_id === t.rid);
  const best = box?.starters?.map((id, i) => ({ id, pts: box.starters_points?.[i] ?? box.players_points?.[id] }))
    .filter((x) => x.id && x.id !== '0' && x.pts != null).sort((a, b) => b.pts - a.pts)[0];
  return <>
    <h3>{last.lost ? `${last.name} exit` : 'Championship won'}</h3>
    <p>{`${h.first(t)} ${last.lost ? 'lost to' : 'beat'} ${opp.name} ${margin ? `by ${margin.toFixed(2)} points` : 'on the seed tiebreak'} in Week ${last.week}.`}</p>
    {best ? <p>{`${h.nameOf(best.id)} led ${h.first(t)}’s starters with ${h.f1(best.pts)} points.`}</p> : null}
  </>;
}

export function PlayoffReport({ D, P, t, h }) {
  const [index, setIndex] = useState(0);
  const report = playoffReport(D, P, t);
  const { next, matchups, finish, exits, titleIfWin } = report;
  if (!next) return <div className="po-scout"><Recap {...{ D, P, t, h, report }} /></div>;
  const m = matchups[index];
  const { opponent, ours, theirs, keys, win } = m;
  const names = (players) => players.map((p) => h.nameOf(p.id)).join(' and ');
  const margin = Math.abs(Number(h.f1(ours)) - Number(h.f1(theirs)));
  const depth = keys?.depth;
  const pick = ours > theirs ? t : opponent;
  return (
    <div className="po-scout">
      <h3>{`Week ${next.week} ${next.name.toLowerCase()} forecast`}</h3>
      {matchups.length > 1 ? <>
        <p>Possible opponents and their chances to advance</p>
        <div className="po-scenarios">{matchups.map((x, i) => (
          <button type="button" key={x.opponent.rid} aria-pressed={index === i} onClick={() => setIndex(i)}>
            {`${h.first(x.opponent)} ${h.pct(x.chance)}`}
          </button>
        ))}</div>
      </> : null}
      <div className="po-forecast" aria-live="polite">
        <div className="po-score">
          <span>{h.first(t)}<b>{h.f1(ours)}</b></span>
          <strong>{margin === 0 ? 'Even' : `${h.first(pick)} by ${h.f1(margin)}`}</strong>
          <span>{h.first(opponent)}<b>{h.f1(theirs)}</b></span>
        </div>
        <p>{`${h.first(t)} has a ${h.pct(win)} chance to beat ${opponent.name}${next.status === 'live' ? ' with the points already scored' : ''}.`}</p>
        {keys && (keys.edges.length || depth) ? <>
          {keys.edges.map(({ slot, delta, a, b }) => <p key={slot}>
            <b>{`${slot} ${delta > 0 ? 'edge' : 'risk'} `}</b>
            {`${names(a)} project${a.length === 1 ? 's' : ''} ${h.f1(Math.abs(delta))} points ${delta > 0 ? 'above' : 'below'} ${names(b)}.`}
          </p>)}
          {depth ? <p><b>Depth check </b>{`Without ${h.nameOf(depth.id)}, ${h.nameOf(depth.replacement)} enters the projected lineup and it loses ${h.f1(depth.drop)} points.`}</p> : null}
          <small>Position gaps use each side’s best projected lineup. Team forecasts can also include past scoring.</small>
        </> : null}
      </div>
      {next.round < 2 ? <>
        <h3>Most likely finish</h3>
        <div className="po-outcomes">{exits.map((x) => (
          <div key={x.label} className={x === finish ? 'likely' : ''}>
            <span>{x.label}</span><i aria-hidden="true"><i style={{ width: h.pct(x.p) }} /></i><b>{h.pct(x.p)}</b>
          </div>
        ))}</div>
        {titleIfWin != null ? <p>{`A ${next.name.toLowerCase()} win takes ${h.first(t)}’s title chances from ${h.pct(P.roads[t.rid].champ)} to ${h.pct(titleIfWin)} across all simulated paths.`}</p> : null}
      </> : null}
    </div>
  );
}
