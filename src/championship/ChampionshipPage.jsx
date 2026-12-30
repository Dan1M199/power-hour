// The Championship Hour (Dan's request Dec 30): the front page once both finalists are known. Top to bottom: the fight
// card, the call, how each side got here, the tale of the tape, the lineups with every starter's form, what could
// decide it, the NFL games to watch, your pick, the headlines, the two who are missing, then the bracket and the toilet
// bowl. Until the semifinals are scored it hands over to the bracket page. Numbers: lib/championship.js.
import { useEffect, useState } from 'react';
import { missing } from '../../lib/championship.js';
import { ChampTag, ChampBadge, Headshot, PosTag } from '../shared.jsx';
import { Carousel } from '../hero/Carousel.jsx';
import { TitlePoll } from '../hero/TitlePoll.jsx';
import { Bracket, useWide } from '../playoffs/Bracket.jsx';
import { PlayoffsPage, Toilet } from '../playoffs/PlayoffsPage.jsx';
import { gameOf } from './game.js';
import { WatchGuide } from './WatchGuide.jsx';
import { Missing } from './Missing.jsx';

const Cup = () => (
  <svg className="ch-cup" viewBox="0 0 96 88" aria-hidden="true">
    <defs><linearGradient id="ch-metal">
      <stop stopColor="var(--tone-amber-35)" /><stop offset=".24" stopColor="var(--amber)" /><stop offset=".43" stopColor="var(--tone-amber-88)" />
      <stop offset=".66" stopColor="var(--photon)" /><stop offset=".92" stopColor="var(--impulse)" /><stop offset="1" stopColor="var(--tone-amber-35)" />
    </linearGradient></defs>
    <g fill="url(#ch-metal)" stroke="var(--void)" strokeWidth="2" strokeLinejoin="round">
      <path fillRule="evenodd" d="M29 16H8Q8 47 36 47L34 40Q16 39 15 23H29ZM67 16H88Q88 47 60 47L62 40Q80 39 81 23H67Z" />
      <path d="M43 49H53Q52 64 62 66V73H34V66Q44 64 43 49Z" /><path d="M24 12H72Q70 55 48 55T24 12Z" />
      <rect x="21" y="7" width="54" height="7" rx="3" /><rect x="29" y="69" width="38" height="11" rx="3" />
      <path d="M48 21L51 28L59 29L53 34L55 42L48 38L41 42L43 34L37 29L45 28Z" fill="var(--void)" stroke="none" />
    </g>
  </svg>
);
const Confetti = () => <span className="ch-confetti" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--i': i }} />)}</span>;

function Countdown({ to, now }) {
  const [t, setT] = useState(now);
  useEffect(() => { const id = setInterval(() => setT(now()), 15000); return () => clearInterval(id); }, [now]);
  const m = Math.floor((to - t) / 60000);
  if (m <= 0) return null;
  const d = Math.floor(m / 1440), hr = Math.floor((m % 1440) / 60);
  return <p className="ch-clock"><span>First kickoff in</span><b>{d ? `${d}d ${hr}h` : hr ? `${hr}h ${m % 60}m` : `${m}m`}</b></p>;
}

function Corner({ s, G, h, me }) {
  const won = G.winner === s.t.rid, lost = G.winner != null && !won, live = G.status === 'live';
  const seed = `${h.ordinal(s.seed)} seed, ${h.record(s.t)}`;
  return (
    <div className={`ch-corner ${s.k}${lost ? ' lost' : ''}${won ? ' won' : ''}`}>
      <span className="ch-photo"><Headshot t={s.t} cls="ch-face" h={h} /><ChampBadge t={s.t} h={h} /></span>
      <p className="ch-first">{s.first}{s.t.rid === me ? <span className="you">You</span> : null}</p>
      <p className="ch-team">{s.t.name}</p>
      <p className="ch-seed">{h.isChamp(s.t) ? `${seed}, defending champion` : seed}</p>
      <p className="ch-num">{G.status === 'final' ? h.f1(s.pts) : h.pct(s.win)}</p>
      <p className="ch-numl">{G.status === 'final' ? (won ? 'Champion' : 'Runner-up') : live ? `to win. ${h.f1(s.banked)} so far, ${s.toPlay} to play` : `to win the title, ${h.american(s.win)}`}</p>
    </div>
  );
}

function Marquee({ G, h, me, now }) {
  const W = G.winner != null ? (G.winner === G.a.t.rid ? G.a : G.b) : null;
  return (
    <section className="ch-marquee" aria-label={`Championship: ${G.a.t.name} against ${G.b.t.name}`}>
      <Confetti />
      <div className="ch-ring">
        <Corner s={G.a} G={G} h={h} me={me} />
        <div className="ch-mid"><Cup /><span className="ch-vs">{G.status === 'final' ? 'Final' : 'vs'}</span></div>
        <Corner s={G.b} G={G} h={h} me={me} />
      </div>
      {G.status === 'final' ? null : <div className="ch-prob" role="img" aria-label={`${G.a.first} ${h.pct(G.a.win)}, ${G.b.first} ${h.pct(G.b.win)}`}>
        <i className="a" style={{ flexGrow: Math.max(G.a.win, 0.02) }} /><i className="b" style={{ flexGrow: Math.max(G.b.win, 0.02) }} />
      </div>}
      {W ? <p className="ch-crown">{`${W.first} is the ${h.season} champion.`}{G.unofficial ? <small>Unofficial until Sleeper scores the week on Tuesday.</small> : null}</p>
        : <div className="ch-lines">
          <p><span>Projected</span><b>{`${h.f1(G.a.proj)} to ${h.f1(G.b.proj)}`}</b></p>
          <p><span>Spread</span><b>{G.spread < 0.5 ? 'Pick' : `${G[G.favKey].first} -${h.half(G.spread)}`}</b></p>
          <p><span>Total</span><b>{h.half(G.total)}</b></p>
          {G.status === 'ahead' && G.kickoff ? <Countdown to={G.kickoff} now={now} /> : null}
        </div>}
    </section>
  );
}

const Title = ({ id, children, sub }) => <div className="ch-title"><h2 id={id}>{children}</h2>{sub ? <p>{sub}</p> : null}</div>;

function confidence(p) {
  if (p < 0.55) return 'A coin flip with a trophy on it.';
  if (p < 0.65) return 'A lean, not a lock.';
  if (p < 0.78) return 'A clear favorite, and one bad Sunday from being wrong.';
  return 'A heavy favorite. The other side needs something strange to happen.';
}

function Call({ G, h }) {
  const f = G[G.favKey], d = G[G.dogKey];
  const max = Math.max(...G.outcomes.map((o) => o.p));
  return (
    <section className="ch-call" id="ch-call" aria-labelledby="ch-call-h">
      <div className="ch-pick">
        <p className="ch-kick">The prediction</p>
        <h2 id="ch-call-h">{`${f.first} wins it, ${Math.round(f.proj)} to ${Math.round(d.proj) === Math.round(f.proj) ? Math.round(f.proj) - 1 : Math.round(d.proj)}`}</h2>
        <p className="ch-conf">{`${h.pct(f.win)} for ${f.first}. ${confidence(f.win)}`}</p>
        <ol className="ch-why">{G.reasons.map((r) => <li key={r.head}><b>{r.head}</b><span>{r.text}</span></li>)}</ol>
      </div>
      <div className="ch-flip">
        <h3>How it could end</h3>
        <ul className="ch-out">{G.outcomes.map((o, i) => (
          <li key={i} className={o.side}><span>{o.side === 'n' ? 'Decided by 5 or less' : `${G[o.side].first} ${o.label}`}</span><i aria-hidden="true"><i style={{ width: `${(o.p / max) * 100}%` }} /></i><b>{h.pct(o.p)}</b></li>
        ))}</ul>
        {G.upset.length ? <><h3>{`What ${d.first} needs`}</h3>
          <ul className="ch-need">{G.upset.map((u) => <li key={u.head}><b>{u.head}</b><span>{u.text}</span></li>)}</ul></> : null}
      </div>
    </section>
  );
}

function Story({ G, h }) {
  const col = (s) => (
    <article className={`ch-arc ${s.k}`}>
      <header><Headshot t={s.t} cls="ch-arc-face" h={h} /><div><h3>{`${s.first}'s season`.replace("s's", "s'")}</h3><p>{s.t.name}<ChampTag t={s.t} h={h} label={false} /></p></div></header>
      <ol>{s.chapters.map((c) => <li key={c.head}><b>{c.head}</b><p>{c.text}</p></li>)}</ol>
    </article>
  );
  const m = G.meetings, max = Math.max(...G.ghost.map((g) => Math.abs(g.d)), 1);
  const met = m.length ? m.map((x) => `${x.a > x.b ? G.a.first : G.b.first} won in week ${x.week}, ${h.f1(Math.max(x.a, x.b))} to ${h.f1(Math.min(x.a, x.b))}`).join('. ') : "They haven't played each other this season";
  return (
    <section className="ch-story" id="ch-story" aria-labelledby="ch-story-h">
      <Title id="ch-story-h" sub={G.status === 'final' ? 'Twelve teams started. These two played for it.' : `Twelve teams started. ${G.a.first} and ${G.b.first} are what's left.`}>How they got here</Title>
      <div className="ch-arcs">{col(G.a)}{col(G.b)}</div>
      <div className="ch-ghost">
        <h3>{G.ghostA === G.ghostB ? `Dead level, ${G.ghostA}-${G.ghostB}, if they'd met every week` : `${G.ghostA > G.ghostB ? G.a.first : G.b.first} leads ${Math.max(G.ghostA, G.ghostB)}-${Math.min(G.ghostA, G.ghostB)} if they'd met every week`}</h3>
        <p>{`Who outscored whom, week by week. ${met}.`}</p>
        <div className="ch-gh" role="img" aria-label={G.ghost.map((g) => `Week ${g.week}: ${h.f1(g.a)} to ${h.f1(g.b)}`).join('. ')}>
          {G.ghost.map((g) => (
            <span key={g.week} className={`${g.d >= 0 ? 'a' : 'b'}${g.met ? ' met' : ''}`} data-tip={`Week ${g.week}: ${G.a.first} ${h.f1(g.a)}, ${G.b.first} ${h.f1(g.b)}${g.met ? '. They played each other' : ''}`}>
              <i style={{ '--v': Math.abs(g.d) / max }} /><small>{g.week}</small>
            </span>
          ))}
        </div>
        <p className="ch-ghkey"><span className="a">{`${G.a.first} outscored ${G.b.first}`}</span><span className="b">{`${G.b.first} outscored ${G.a.first}`}</span>{m.length ? <span className="met">They played each other</span> : null}</p>
      </div>
    </section>
  );
}

function Tape({ G }) {
  return (
    <section className="ch-tape" aria-labelledby="ch-tape-h">
      <h2 id="ch-tape-h">Tale of the tape</h2>
      <table><thead><tr><th scope="col">{G.a.first}</th><td /><th scope="col">{G.b.first}</th></tr></thead>
        <tbody>{G.tape.map((r) => (
          <tr key={r.label}><td className={r.edge === 'a' ? 'up a' : ''}>{r.sa}</td><th scope="row">{r.label}</th><td className={r.edge === 'b' ? 'up b' : ''}>{r.sb}</td></tr>
        ))}</tbody></table>
    </section>
  );
}

// a starter's last eight games as bars, the last three in his side's colour
function Spark({ t }) {
  const ws = t.weeks.slice(-8), max = Math.max(...ws.map((w) => w.pts), 1);
  if (ws.length < 2) return null;
  return <span className="ch-spark" aria-hidden="true">{ws.map((w, i) => <i key={w.week} className={i >= ws.length - 3 ? 'new' : ''} style={{ '--v': Math.max(0.06, w.pts / max) }} />)}</span>;
}
function Starter({ p, k, G, h }) {
  if (!p) return <div className={`ch-pl ${k} empty`}><b>Empty slot</b></div>;
  const t = G.trends[p.id];
  const note = p.out ? `${p.status}, scores zero` : p.bye ? 'On a bye' : p.status === 'Questionable' || p.status === 'Doubtful' ? p.status : null;
  return (
    <div className={`ch-pl ${k} ${t.tone}`} data-tip={t.weeks.length ? `${p.name}: ${h.f1(t.avg)} a game this season${t.last3 != null ? `, ${h.f1(t.last3)} over the last three` : ''}${t.best ? `. Best: ${h.f1(t.best.pts)} in week ${t.best.week}` : ''}` : undefined}>
      <div className="ch-pn"><b>{p.name}</b><small>{note ? <em>{note}</em> : `${h.nfl(p.team)}${t.last3 != null ? `, last three ${h.f1(t.last3)}` : ''}`}</small></div>
      <Spark t={t} />
      <span className="ch-pp"><b>{h.f1(p.proj)}</b>{p.played ? <small>Final</small> : t.tone !== 'flat' ? <small className={t.tone}>{t.tone === 'hot' ? 'Hot' : 'Cold'}</small> : null}</span>
    </div>
  );
}
function Lineups({ G, h }) {
  const sum = (k) => G.rows.reduce((x, r) => x + (r[k]?.proj || 0), 0), a = sum('a'), b = sum('b');
  const off = G.status === 'ahead' && (Math.abs(a - G.a.proj) >= 1 || Math.abs(b - G.b.proj) >= 1);
  const stale = [G.a, G.b].filter((s) => !s.set).map((s) => s.first);
  return (
    <section className="ch-lineups" id="ch-lineups" aria-labelledby="ch-lu-h">
      <Title id="ch-lu-h" sub="Bars are each starter's last eight games, the last three lit. Hot and cold compare those three with everything before them.">Starter by starter</Title>
      <div className="ch-lu">
        <div className="ch-lu-head"><b className="a">{G.a.first}</b><span>{G.status === 'final' ? 'Scored' : 'Projected'}</span><b className="b">{G.b.first}</b></div>
        <ol>{G.rows.map((r, i) => (
          <li key={i}><Starter p={r.a} k="a" G={G} h={h} />
            <span className="ch-slot"><PosTag pos={r.slot === 'FLEX' ? 'FLEX' : r.slot} />{Math.abs(r.edge) >= 0.05 ? <small className={r.edge > 0 ? 'a' : 'b'}>{`+${h.f1(Math.abs(r.edge))}`}</small> : <small>Even</small>}</span>
            <Starter p={r.b} k="b" G={G} h={h} /></li>
        ))}</ol>
        <div className="ch-lu-foot"><b className="a">{h.f1(a)}</b><span>Total</span><b className="b">{h.f1(b)}</b></div>
      </div>
      {off || stale.length ? <p className="ch-note">{[
        stale.length ? `${stale.join(' and ')} ${stale.length > 1 ? "haven't" : "hasn't"} set a lineup, so the best one stands in.` : '',
        off ? 'The win odds assume both managers start their best lineup, so the projected score above can differ from these totals.' : '',
      ].filter(Boolean).join(' ')}</p> : null}
    </section>
  );
}

// player names in bold inside a line
function Bold({ text, names }) {
  if (!names?.length) return text;
  const re = new RegExp(`(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');
  return text.split(re).map((s, i) => (i % 2 ? <b key={i}>{s}</b> : s));
}
function Deciders({ G }) {
  return (
    <section className="ch-dec" id="ch-decide" aria-labelledby="ch-dec-h">
      <Title id="ch-dec-h">What could decide it</Title>
      <ul>{G.deciders.map((x, i) => (
        <li key={i} className={x.side}><span className="ch-tag">{x.side === 'n' ? 'Both' : G[x.side].first}</span><h3>{x.head}</h3><p><Bold text={x.text} names={x.names} /></p></li>
      ))}</ul>
    </section>
  );
}

const JUMPS = [['ch-call', 'The call'], ['ch-story', 'The story'], ['ch-lineups', 'Player trends'], ['ch-decide', 'What decides it'], ['ch-watch', 'Games to watch'], ['ch-missing', 'Missing']];

export function ChampionshipPage(props) {
  const { D, me, h, car, ballot, calm, rosError, now } = props;
  const G = gameOf(D, h);
  const wide = useWide();
  const [sel, setSel] = useState(() => (G ? G.winner ?? G[G.favKey].t.rid : null));
  if (!G) return <PlayoffsPage {...props} />;
  const P = D._playoffs, ahead = G.status !== 'final';
  const who = ['Hamza', 'Mo'].map((n) => missing(D, P, G, D.teams.find((t) => h.first(t) === n), { first: h.first })).filter(Boolean);
  // the ballot has a card of its own beside the headlines, so the poll's slide would be the same thing twice
  const stories = car?.stories.filter((st) => !ballot || !st.poll), news = stories?.length ? { ...car, stories } : null;
  const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  const jumps = JUMPS.filter(([id]) => (id !== 'ch-call' || ahead) && (id !== 'ch-decide' || (ahead && G.deciders.length)) && (id !== 'ch-watch' || G.watch.length) && (id !== 'ch-missing' || who.length));
  return <>
    <header className="view-head ch-head">
      <h1 className="page-title"><span className="wk">{G.winner != null ? 'The season is over' : `Week ${G.week}: the final${G.status === 'live' ? ', live' : ''}`}</span>The Championship Hour</h1>
      <nav className="ch-jumps" aria-label="On this page">{jumps.map(([id, label]) => <button type="button" key={id} onClick={() => jump(id)}>{label}</button>)}</nav>
    </header>
    <Marquee G={G} h={h} me={me} now={now} />
    {rosError ? <div className="notice glass"><strong>Results-only mode.</strong>{` The rest-of-season rankings couldn't be loaded (${rosError}), so the odds use this season's scoring alone until they come back.`}</div> : null}
    {ahead ? <Call G={G} h={h} /> : null}
    <Story G={G} h={h} />
    <Tape G={G} />
    <Lineups G={G} h={h} />
    {ahead && G.deciders.length ? <Deciders G={G} /> : null}
    {G.watch.length ? <section className="ch-watch" id="ch-watch" aria-labelledby="ch-watch-h">
      <Title id="ch-watch-h" sub={ahead ? `${G.watch.length} NFL games carry this matchup. Here's when to be on the couch.` : 'Where the points came from.'}>Games to watch</Title>
      <WatchGuide G={G} h={h} />
    </section> : null}
    {ballot || news ? <section className={`ch-press${ballot && news ? '' : ' solo'}`}>
      {news ? <Carousel D={D} h={h} {...news} /> : null}
      {ballot ? <div className="ch-vote" aria-labelledby="ch-vote-h"><h2 id="ch-vote-h">Who are you riding with?</h2><p>One pick per person. You can change it until Thursday's kickoff.</p><TitlePoll st={ballot} D={D} h={h} /></div> : null}
    </section> : null}
    <Missing list={who} h={h} week={G.week} />
    <div className="ch-title"><h2>The bracket that got us here</h2></div>
    <Bracket wide={wide} D={D} P={P} me={me} sel={sel} onPick={setSel} h={h} />
    <Toilet D={D} P={P} me={me} h={h} />
  </>;
}
