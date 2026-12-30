// The Playoff Hour. Phones and portrait tablets lead with the combined rankings and odds board, then the
// ballot, bracket and picked team's road. Wide screens keep the full midfield layout.
import { useRef, useState } from 'react';
import { playoffPicture, favourite } from '../../lib/playoffs.js';
import { ChampTag, Headshot, TeamAvatar, Xp } from '../shared.jsx';
import { Carousel } from '../hero/Carousel.jsx';
import { PlayoffReport } from './PlayoffReport.jsx';
import { TitlePoll } from '../hero/TitlePoll.jsx';
import { PlayoffBoard } from './PlayoffBoard.jsx';
import { Bracket, useWide } from './Bracket.jsx';

let picked = null; // the team whose road is lit, kept for the visit

function Head({ D, P, wide }) {
  const champ = P.champion != null ? D.byRid[P.champion] : null;
  const live = P.games.find((g) => g.status === 'live');
  const round = P.games.find((g) => g.week === P.week)?.name;
  const wk = !P.set ? `Week ${D.meta.lastScored + 1}: if the season ended today`
    : champ ? 'The season is over'
    : `Week ${P.week}: ${round === 'Wild card' ? 'wild card weekend' : round === 'Semifinal' ? 'the semifinals' : 'the championship'}${live ? ', live' : ''}`;
  if (!wide) return (
    <header className="view-head po-head">
      <h1 className="page-title">
        <span className="wk">{champ ? 'Season complete' : wk}</span>
        The Playoff Hour
      </h1>
      <svg className="po-emblem" viewBox="0 0 96 88" aria-hidden="true">
        <defs>
          <linearGradient id="po-metal">
            <stop stopColor="var(--tone-amber-35)" /><stop offset=".24" stopColor="var(--amber)" />
            <stop offset=".43" stopColor="var(--tone-amber-88)" /><stop offset=".66" stopColor="var(--photon)" />
            <stop offset=".92" stopColor="var(--impulse)" /><stop offset="1" stopColor="var(--tone-amber-35)" />
          </linearGradient>
        </defs>
        <g fill="url(#po-metal)" stroke="var(--outline-day)" strokeWidth="2.6" strokeLinejoin="round">
          <path fillRule="evenodd" d="M29 16H8Q8 47 36 47L34 40Q16 39 15 23H29ZM67 16H88Q88 47 60 47L62 40Q80 39 81 23H67Z" />
          <path d="M43 49H53Q52 64 62 66V73H34V66Q44 64 43 49Z" />
          <path d="M24 12H72Q70 55 48 55T24 12Z" />
          <rect x="21" y="7" width="54" height="7" rx="3" />
          <rect x="29" y="69" width="38" height="11" rx="3" fill="var(--board-day)" />
          <path d="M37 73H59V77H37Z" stroke="none" />
          <path d="M48 21L51 28L59 29L53 34L55 42L48 38L41 42L43 34L37 29L45 28Z" fill="var(--amber)" strokeWidth="1.8" />
        </g>
      </svg>
      {champ ? <p>{`${champ.name} won it all.`}</p> : null}
    </header>
  );
  const lede = champ ? `${champ.name} won it all. The bracket stays up until next season.`
    : P.set ? 'Tap a team to light up its road to the trophy, with its odds at every step.'
    : 'The top six in the standings make it. Tap a team to see its road if the bracket were set today.';
  return (
    <section className="view-head po-head">
      <div>
        <h2 className="page-title"><span className="wk">{wk}</span>The Playoff Hour</h2>
        <p>{lede}</p>
      </div>
    </section>
  );
}

// one round of a team's road: where it plays, against whom, and its chances
function Step({ D, s, h, last }) {
  const T = D.byRid, opp = s.opp?.[0] && T[s.opp[0].rid];
  let title, line, tone = '';
  if (s.bye) { title = 'Bye'; line = 'Straight to the semifinal.'; tone = 'won'; }
  else if (s.gone) { title = "Didn't get here"; line = 'Out before this round.'; tone = 'gone'; }
  else if (s.status === 'final') {
    const won = !s.lost;
    title = `${won ? 'Beat' : 'Lost to'} ${opp.name}`;
    line = `${h.f1(s.pts)} to ${h.f1(s.oppPts)}.${won ? (last ? ' Champions.' : '') : ' Season over.'}`;
    tone = won ? 'won' : 'lost';
  } else if (s.status === 'live') {
    title = `Playing ${opp.name}`;
    line = `${h.f1(s.pts)} to ${h.f1(s.oppPts)} so far, ${h.pct(s.win)} to win.`;
    tone = 'live';
  } else if (s.reach >= 0.999 && s.opp.length > 1) {
    title = `${h.pct(s.win)} to win`;
    line = `Likely opponents are ${s.opp.map(({ rid, p }) => `${T[rid].name} (${h.pct(p)})`).join(' or ')}.`;
  } else if (s.reach >= 0.999) {
    title = `vs ${opp.name}`;
    line = `${h.pct(s.win)} to win.`;
  } else {
    const [a, b] = s.opp;
    title = `${h.pct(s.reach)} to get here`;
    const who = a.p >= 0.995 ? `Would face ${T[a.rid].name}` : `Most likely against ${T[a.rid].name} (${h.pct(a.p)})${b ? `, else ${T[b.rid].name} (${h.pct(b.p)})` : ''}`;
    line = `${who}. If it gets here, ${h.pct(s.win)} to win.`;
  }
  return (
    <li className={`po-step ${tone}`}>
      <span className="po-wk">{`Week ${s.week}`}</span>
      <span className="po-rn">{s.name}</span>
      <b className="po-st">{title}</b>
      <span className="po-ln">{line}</span>
    </li>
  );
}

function Road({ D, P, rid, me, h, open, onOpen, roadRef }) {
  const t = D.byRid[rid], r = P.roads[rid];
  const mine = rid === me;
  const champ = P.champion === rid;
  return (
    <section ref={roadRef} className={`po-road glass rim${mine ? ' mine' : ''}`} aria-live="polite">
      <div className="po-road-top">
        <Headshot t={t} cls="po-face" h={h} />
        <div className="po-who">
          <h2>{mine ? 'Your road' : `${h.first(t)}'s road`}</h2>
          <p className="po-tn"><b>{t.name}</b><ChampTag t={t} h={h} />{mine ? <span className="you">You</span> : null}</p>
          <p className="po-sub">{`${h.ordinal(r.seed)} seed at ${h.record(t)}, the ${r.strengthRank === 1 ? 'strongest' : `${h.ordinal(r.strengthRank)}-strongest`} lineup of the six`}</p>
        </div>
        <div className="po-title-odds">
          {champ ? <b>Champs</b> : <b>{r.alive ? h.pct(r.champ) : 'Out'}</b>}
          <small>{champ ? 'won the title' : r.alive ? `to win the title, ${h.american(r.champ)}` : 'of the title race'}</small>
        </div>
      </div>
      <ol className="po-steps">{r.steps.map((s, i) => <Step key={s.round} D={D} s={s} h={h} last={i === 2} />)}</ol>
      <details className="po-report" open={open} onToggle={(e) => onOpen(e.currentTarget.open)}>
        <summary><span>Scouting report</span><Xp /></summary>
        {open ? <div className="po-report-body"><PlayoffReport key={t.rid} P={P} D={D} t={t} h={h} /></div> : null}
      </details>
    </section>
  );
}

// the six by how strong they project over the playoff games they have left, with their title odds
function Strength({ D, P, sel, me, onPick, h }) {
  const rows = [...P.field].sort((a, b) => P.strengthRank[a] - P.strengthRank[b]);
  const vals = rows.map((rid) => P.strength[rid]);
  const lo = Math.min(...vals) - 8, hi = Math.max(...vals);
  return (
    <div className="po-power">
      <div className="po-str-head" aria-hidden="true"><span>Strength</span><span>Projected points a week</span><span>Title odds</span></div>
      <ol className="po-str">{rows.map((rid) => {
        const t = D.byRid[rid], r = P.roads[rid];
        return (
          <li key={rid}>
            <button type="button" className={`po-str-row${sel === rid ? ' on' : ''}${me === rid ? ' mine' : ''}${r.alive ? '' : ' out'}`} aria-pressed={sel === rid} onClick={() => onPick(rid, true)}
              data-tip={`${t.name}: projects ${h.f1(P.strength[rid])} a week over its playoff games left, ${r.alive ? `${(r.champ * 100).toFixed(1)}% to win the title` : 'out of the playoffs'}`}>
              <span className="po-rk">{P.strengthRank[rid]}</span>
              <TeamAvatar t={t} cls="po-av" />
              <span className="po-sn"><b>{t.name}</b><small>{`${h.ordinal(r.seed)} seed`}</small></span>
              <span className="po-bar" style={{ '--f': Math.max(0.04, (P.strength[rid] - lo) / (hi - lo)) }}><i /><em>{h.f1(P.strength[rid])}</em></span>
              <span className="po-odds">{r.alive ? <><b>{h.pct(r.champ)}</b><small>{h.american(r.champ)}</small></> : <b>Out</b>}</span>
            </button>
          </li>
        );
      })}</ol>
      <p className="po-note">Strength is each team's projected points a week over the playoff games it still has to play (the 1 and 2 seeds skip their bye week): its best lineup from the rest-of-season projections, blended with what it has scored, the same as the playoff odds. Title odds are its chance to win it all in 20,000 playouts of the bracket, with the fair sportsbook price under them.</p>
    </div>
  );
}

// championship futures: fair sportsbook odds to win the title and to reach the final, from the bracket's playouts
function Futures({ D, P, me, sel, onPick, h }) {
  const rows = [...P.field].sort((a, b) => P.roads[b].champ - P.roads[a].champ || P.roads[b].final - P.roads[a].final);
  const fav = rows[0];
  return (
    <section className="po-book" aria-labelledby="po-book-h">
      <span className="po-sheen" aria-hidden="true" />
      <div className="po-book-head">
        <h2 id="po-book-h">Championship futures</h2>
        <p>Fair odds from 20,000 playouts of the bracket. No house cut, so they beat anything a book would give you.</p>
      </div>
      <div className="po-book-cols" aria-hidden="true"><span>Team</span><span>To win the title</span><span>To reach the final</span></div>
      <ol className="po-book-list">{rows.map((rid) => {
        const t = D.byRid[rid], r = P.roads[rid];
        return (
          <li key={rid}>
            <button type="button" className={`po-line${rid === fav && r.alive ? ' fav' : ''}${rid === me ? ' mine' : ''}${rid === sel ? ' on' : ''}${r.alive ? '' : ' out'}`} aria-pressed={rid === sel} onClick={() => onPick(rid, true)}
              aria-label={`${t.name}: ${r.alive ? `${h.american(r.champ)} to win the title, ${h.american(r.final)} to reach the final` : 'out'}`}>
              <span className="po-seed">{r.seed}</span>
              <TeamAvatar t={t} cls="po-av" />
              <span className="po-sn"><b>{t.name}</b><small>{r.alive ? `${(r.champ * 100).toFixed(1)}% implied` : 'Eliminated'}</small></span>
              <span className="po-price gold">{r.alive ? h.american(r.champ) : 'Off'}</span>
              <span className="po-price">{r.alive ? (r.final >= 0.999 ? 'In' : h.american(r.final)) : 'Off'}</span>
            </button>
          </li>
        );
      })}</ol>
    </section>
  );
}

// the second half: the six who missed, ranked by power score, best of the worst first
export function Toilet({ D, P, me, h }) {
  const [open, setOpen] = useState(() => new Set());
  const flip = (rid, on) => setOpen((s) => { const n = new Set(s); if (on) n.add(rid); else n.delete(rid); return n; });
  return (
    <section className="po-toilet" aria-labelledby="po-toilet-h">
      <div className="po-half"><span>Second half</span></div>
      <div className="po-toilet-head">
        <h2 id="po-toilet-h">The toilet bowl</h2>
        <p>{`Seeds ${P.seeds.length - 5} to ${P.seeds.length}. Nothing left to play for but pride, so here they are ranked by power score, from the best of the worst down to last place.`}</p>
      </div>
      <ol className="po-tb">{P.toilet.map((x, i) => {
        const t = D.byRid[x.rid], last = i === P.toilet.length - 1, mine = x.rid === me;
        const spurned = x.leagueStrengthRank <= 6;
        return (
          <li key={x.rid} className={`po-tb-row${mine ? ' mine' : ''}${last ? ' last' : ''}`}>
            <details open={open.has(x.rid)} onToggle={(e) => flip(x.rid, e.currentTarget.open)}>
              <summary>
                <span className="po-tb-rk">{x.rank}</span>
                <TeamAvatar t={t} cls="po-av" />
                <span className="po-tb-who">
                  <b>{t.name}{mine ? <span className="you">You</span> : null}</b>
                  <small>{`${h.record(t)}, ${h.ordinal(x.seed)} seed, ${h.f1(t.pfPerGame)} points a game`}</small>
                  {last ? <span className="tier stinks">This Guy Stinks</span>
                    : spurned ? <span className="po-fact">{`Has the league's ${h.ordinal(x.leagueStrengthRank)}-strongest lineup now. Too late.`}</span> : null}
                </span>
                <span className="po-tb-score"><b>{t.score.toFixed(1)}</b><small>power score</small></span>
                <Xp />
              </summary>
              {open.has(x.rid) ? <div className="po-report-body"><PlayoffReport key={t.rid} P={P} D={D} t={t} h={h} /></div> : null}
            </details>
          </li>
        );
      })}</ol>
    </section>
  );
}

/** car: the headline carousel's props, or null; calm: reduced motion. */
export function PlayoffsPage({ D, me, h, car, ballot, calm, rosError }) {
  const P = (D._playoffs ||= playoffPicture(D));
  const start = picked != null && P.roads[picked] ? picked : me != null && P.roads[me] ? me : favourite(P);
  const [sel, setSel] = useState(start);
  const [report, setReport] = useState(false);
  const wide = useWide();
  const roadRef = useRef(null), bracketRef = useRef(null), pollRef = useRef(null);
  const jumpTo = (ref) => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  };
  const pick = (rid, jump = false) => {
    picked = rid;
    setSel(rid);
    setReport(false);
    if (jump && !wide) jumpTo(bracketRef);
    else if (jump) roadRef.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
  };
  return <>
    <Head D={D} P={P} wide={wide} />
    {rosError ? <div className="notice glass"><strong>Results-only mode.</strong>{` The rest-of-season rankings couldn't be loaded (${rosError}), so strength and odds use this season's scoring alone until they come back.`}</div> : null}
    {!wide ? <>
      <PlayoffBoard D={D} P={P} me={me} h={h} onPick={pick} onBracket={() => jumpTo(bracketRef)} />
      {ballot ? <section ref={pollRef} tabIndex={-1} className="po-poll glass" aria-labelledby="po-vote">
        <h2 id="po-vote">Pick your champion</h2>
        <TitlePoll st={ballot} D={D} h={h} compact />
      </section> : null}
    </> : null}
    <Bracket wide={wide} bracketRef={bracketRef} D={D} P={P} me={me} sel={sel} onPick={pick} h={h} />
    <Road D={D} P={P} rid={sel} me={me} h={h} open={report} onOpen={setReport} roadRef={roadRef} />
    {wide || car ? <section className={`po-mid${car ? '' : ' solo'}`}>
      {car ? <Carousel D={D} h={h} {...car} onShowPoll={!wide && ballot ? () => jumpTo(pollRef) : null} /> : null}
      {wide ? <div className="po-side">
        <h2 className="sec-title">How the six stack up<small>by strength from here</small></h2>
        <Strength D={D} P={P} sel={sel} me={me} onPick={pick} h={h} />
      </div> : null}
    </section> : null}
    {wide ? <Futures D={D} P={P} me={me} sel={sel} onPick={pick} h={h} /> : null}
    <Toilet D={D} P={P} me={me} h={h} />
  </>;
}
