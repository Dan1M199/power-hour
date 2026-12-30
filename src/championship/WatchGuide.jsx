// Games to watch: the NFL games with a finalist's starter in them, in kickoff order, with who's playing for whom and
// where the projected score stands once each one is over. The front page and the Games tab both show it.
import { nfl } from '../../lib/matchup.js';

const TZ = 'America/Chicago';
let dayFmt, timeFmt;
const day = (k) => (dayFmt ||= new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'short', day: 'numeric' })).format(k);
const time = (k) => (timeFmt ||= new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })).format(k);

const Who = ({ ps, side, h }) => (
  <ul className={`cg-who ${side}`}>
    {ps.length ? ps.map((p) => <li key={p.id}><b>{p.name}</b><span>{h.f1(p.proj)}</span></li>) : <li className="none">Nobody</li>}
  </ul>
);

export function WatchGuide({ G, h }) {
  if (!G.watch.length) return null;
  const max = Math.max(...G.watch.map((g) => g.total));
  const days = [];
  G.watch.forEach((g) => { const d = day(g.kick); if (days.at(-1)?.d !== d) days.push({ d, games: [] }); days.at(-1).games.push(g); });
  return (
    <div className="cg">
      <div className="cg-key"><span className="a">{G.a.first}</span><span className="b">{G.b.first}</span><p>{G.status === 'final' ? 'Points scored in each game. Times are Central.' : 'Projected points in each game, and the running score after it. Times are Central.'}</p></div>
      {days.map(({ d, games }) => (
        <section key={d} className="cg-day">
          <h3>{d}</h3>
          <ol>{games.map((g) => (
            <li key={g.home} className={`cg-game${g.top ? ' top' : ''}${g.played ? ' played' : ''}`}>
              <div className="cg-head">
                <b>{`${nfl(g.away)} at ${nfl(g.home)}`}</b>
                <span>{g.played ? 'Final' : `${time(g.kick)}, ${g.tv}`}</span>
                {g.top ? <em>{G.status === 'final' ? 'The big one' : 'The one to watch'}</em> : null}
              </div>
              <div className="cg-sides"><Who ps={g.pa} side="a" h={h} /><Who ps={g.pb} side="b" h={h} /></div>
              <div className="cg-foot">
                <span className="cg-bar" aria-hidden="true"><i className="a" style={{ width: `${(g.sa / max) * 100}%` }} /><i className="b" style={{ width: `${(g.sb / max) * 100}%` }} /></span>
                <span className="cg-run">{`After this: ${h.f1(g.afterA)} to ${h.f1(g.afterB)}`}</span>
              </div>
            </li>
          ))}</ol>
        </section>
      ))}
      {G.idle.length ? <p className="cg-idle">{`${G.idle.length === 1 ? 'One game has' : `${G.idle.length} games have`} nobody from this matchup: ${G.idle.map((g) => `${nfl(g.away)} at ${nfl(g.home)}`).join(', ')}.`}</p> : null}
    </div>
  );
}
