// The bracket, chalked on the field (Dan's request Dec 15): the six contenders as cards, the championship at midfield.
// Wide screens lay it out left to right, the 1 seed's half on the left and the 2 seed's on the right, meeting in the
// middle; narrower the byes enter in the semifinals and both halves advance down to the final. The chalk lines between the cards are measured
// from wherever the cards landed (one SVG over the grid), so one set of markup serves both arrangements. The picked
// team's road lights up in amber from its first game to the trophy.
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ChampTag, TeamAvatar } from '../shared.jsx';

const WIDE = '(min-width: 1100px)';
const watch = (f) => { const m = matchMedia(WIDE); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
export const useWide = () => useSyncExternalStore(watch, () => matchMedia(WIDE).matches, () => true);

// which card feeds which, and into which of its two lines
const EDGES = [['b1', 's1', 'a'], ['q1', 's1', 'b'], ['b2', 's2', 'a'], ['q2', 's2', 'b'], ['s1', 'f', 'a'], ['s2', 'f', 'b']];
// the cards a team plays in, by seed
const firstNode = (seed) => (seed === 1 ? 'b1' : seed === 2 ? 'b2' : seed === 4 || seed === 5 ? 'q1' : 'q2');
const semiNode = (seed) => ([1, 4, 5].includes(seed) ? 's1' : 's2');

// a polyline with rounded corners: start, two elbows, end
function elbow(x1, y1, x2, y2, across) {
  const pts = across
    ? [[x1, y1], [(x1 + x2) / 2, y1], [(x1 + x2) / 2, y2], [x2, y2]]
    : [[x1, y1], [x1, (y1 + y2) / 2], [x2, (y1 + y2) / 2], [x2, y2]];
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < 3; i++) {
    const [px, py] = pts[i - 1], [cx, cy] = pts[i], [nx, ny] = pts[i + 1];
    const l1 = Math.hypot(cx - px, cy - py), l2 = Math.hypot(nx - cx, ny - cy);
    const r = Math.min(14, l1 / 2, l2 / 2);
    if (r < 0.5) { d += ` L${cx},${cy}`; continue; }
    d += ` L${cx - ((cx - px) / l1) * r},${cy - ((cy - py) / l1) * r} Q${cx},${cy} ${cx + ((nx - cx) / l2) * r},${cy + ((ny - cy) / l2) * r}`;
  }
  return `${d} L${pts[3][0]},${pts[3][1]}`;
}

/** The nodes a team's road runs through, and the chalk lines it has lit (it stops where the team went out). */
export function roadOf(P, rid) {
  const r = P.roads[rid];
  if (!r) return { nodes: new Set(), edges: new Set() };
  const nodes = [firstNode(r.seed), semiNode(r.seed), 'f'];
  const edges = new Set();
  const [s0, s1] = r.steps;
  if (!s0.lost && s1.reach > 0) edges.add(`${nodes[0]}>${nodes[1]}`);
  if (!s0.lost && !s1.lost && r.final > 0) edges.add(`${nodes[1]}>f`);
  return { nodes: new Set(nodes.slice(0, edges.size + 1)), edges };
}

function Line({ t, seed, val, compact, cls = '', sel, onPick, mine, h }) {
  return (
    <button type="button" className={`po-team ${cls}${sel ? ' on' : ''}${mine ? ' mine' : ''}`} aria-pressed={sel} onClick={() => onPick(t.rid)}
      aria-label={`${compact ? h.first(t) + ', ' : ''}${seed} seed ${t.name}${val ? `, ${val}` : ''}${mine ? ', your team' : ''}. Show its road`}>
      <span className="po-seed">{seed}</span>
      {compact ? <span className="po-name">{h.first(t)}</span> : <>
        <TeamAvatar t={t} cls="po-av" />
        <span className="po-name">{t.name}<ChampTag t={t} h={h} label={false} /></span>
      </>}
      {val ? <span className="po-val">{val}</span> : null}
    </button>
  );
}

// a slot whose team isn't decided yet: who it could be, most likely first
function Maybe({ D, slot, label, h }) {
  const top = slot.cands.slice(0, 3);
  return (
    <div className="po-team tbd" data-tip={slot.cands.slice(0, 4).map((c) => `${D.byRid[c.rid].name} ${h.pct(c.p)}`).join(', ')}>
      <span className="po-seed">?</span>
      <span className="po-stack" aria-hidden="true">{top.map((c) => <TeamAvatar key={c.rid} t={D.byRid[c.rid]} cls="po-av" />)}</span>
      <span className="po-name">{label}</span>
    </div>
  );
}

const FROM = { s1: { b: 'Winner of 4 v 5' }, s2: { b: 'Winner of 3 v 6' }, f: { a: 'Left semifinal winner', b: 'Right semifinal winner' } };
const COMPACT_FROM = { s1: { b: '4 vs 5 winner' }, s2: { b: '3 vs 6 winner' }, f: { a: 'Semifinal 1 winner', b: 'Semifinal 2 winner' } };

export function Bracket({ D, P, me, sel, onPick, h, wide, bracketRef }) {
  const box = useRef(null), refs = useRef({});
  const [lines, setLines] = useState({ w: 0, h: 0, paths: [] });
  const road = roadOf(P, sel);
  const reg = (k) => (el) => { if (el) refs.current[k] = el; else delete refs.current[k]; };

  // measure the cards and draw the chalk between them
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const draw = () => {
      const o = el.getBoundingClientRect();
      const at = (k) => { const r = refs.current[k]?.getBoundingClientRect(); return r && { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, cx: (r.left + r.right) / 2 - o.left, cy: (r.top + r.bottom) / 2 - o.top }; };
      const paths = EDGES.map(([from, to, side]) => {
        const c = at(from), p = at(to), land = at(`${to}:${side}`) || p;
        if (!c || !p) return null;
        let d;
        if (wide) {
          const right = p.cx > c.cx; // the child sits left of its parent
          d = elbow(right ? c.r : c.l, c.cy, right ? p.l : p.r, land.cy, true);
        } else {
          const x2 = to === 'f' ? p.l + (side === 'a' ? 0.25 : 0.75) * (p.r - p.l) : p.cx;
          d = elbow(c.cx, c.b, x2, p.t, false);
        }
        return { k: `${from}>${to}`, d };
      }).filter(Boolean);
      setLines({ w: o.width, h: o.height, paths });
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    document.fonts?.ready.then(draw);
    return () => ro.disconnect();
  }, [wide, P]);

  const T = D.byRid, g = P.byId;
  const line = (game, side, label) => {
    const s = game[side];
    if (s.rid == null) {
      if (wide) return <Maybe D={D} slot={s} label={label} h={h} />;
      const candidate = s.cands.find((c) => c.rid === sel);
      return <div className="po-team tbd">
        {candidate ? <strong>{`${h.first(T[sel])} ${h.pct(candidate.p)}`}<span className="sr-only"> to reach this round</span></strong> : null}
        <span>{COMPACT_FROM[game.id][side]}</span>
      </div>;
    }
    const t = T[s.rid];
    const val = game.status ? h.f1(s.pts) : game.pA != null ? h.pct(side === 'a' ? game.pA : 1 - game.pA) : null;
    const cls = game.winner == null ? '' : game.winner === s.rid ? 'won' : 'lost';
    const bye = !wide && game.round === 1 && s.seed <= 2 && val == null;
    return <Line t={t} compact={!wide} seed={s.seed} val={bye ? `W${P.weeks[0]} bye` : val} cls={cls} sel={sel === s.rid} mine={me === s.rid} onPick={onPick} h={h} />;
  };
  // the picked team's chance of reaching a card it isn't in yet, pinned to the card's top edge
  const reach = (k) => {
    const r = P.roads[sel];
    if (!wide || !r || !road.nodes.has(k) || !r.alive) return null;
    const step = k === 'f' ? r.steps[2] : k.startsWith('s') ? r.steps[1] : null;
    if (!step || step.reach >= 0.999) return null;
    return <span className="po-reach">{`${h.first(T[sel])}: ${h.pct(step.reach)} to get here`}</span>;
  };
  const statusNote = (game) => (game.status === 'final' ? 'Final' : game.status === 'live' ? 'Live' : `Week ${game.week}`);
  const caption = (game) => {
    const semi = !wide && game.round === 1;
    const title = semi ? `Semifinal ${game.id.slice(1)}` : game.name;
    const note = wide || game.status ? statusNote(game) : `W${game.week}`;
    return <div className="po-cap"><b>{title}</b><span className={game.status === 'live' ? 'live' : ''}>{note}</span></div>;
  };
  const node = (k) => {
    const game = g[k];
    const lit = road.nodes.has(k) && !!sel;
    return (
      <div key={k} ref={reg(k)} className={`po-node po-${k}${lit ? ' lit' : ''}`} style={{ gridArea: k }}>
        {reach(k)}
        {caption(game)}
        <div ref={reg(`${k}:a`)}>{line(game, 'a', FROM[k]?.a)}</div>
        <div ref={reg(`${k}:b`)}>{line(game, 'b', FROM[k]?.b)}</div>
      </div>
    );
  };
  const bye = (k, seed) => {
    const rid = P.seeds[seed - 1], t = T[rid];
    return (
      <div key={k} ref={reg(k)} className={`po-node po-bye${road.nodes.has(k) ? ' lit' : ''}`} style={{ gridArea: k }}>
        <div className="po-cap"><b>Bye</b><span>{`Week ${P.weeks[0]}`}</span></div>
        <Line t={t} seed={seed} val={h.record(t)} sel={sel === rid} mine={me === rid} onPick={onPick} h={h} />
      </div>
    );
  };
  const f = g.f, champ = P.champion != null ? T[P.champion] : null;

  return (
    <section id="po-path" ref={bracketRef} tabIndex={-1} className={`po-bracket ${wide ? 'wide' : 'tall'}`} aria-label="Playoff bracket">
      {wide ? <div className="po-rounds" aria-hidden="true">
        <span style={{ gridColumn: 1 }}>{`Week ${P.weeks[0]}`}</span><span style={{ gridColumn: 2 }}>{`Week ${P.weeks[1]}`}</span>
        <span style={{ gridColumn: 3 }}>{`Week ${P.weeks[2]}`}</span>
        <span style={{ gridColumn: 4 }}>{`Week ${P.weeks[1]}`}</span><span style={{ gridColumn: 5 }}>{`Week ${P.weeks[0]}`}</span>
      </div> : <div className="po-tree-head">
        <h2>Playoff bracket</h2>
        <p>Tap a team to trace its path to the title.</p>
      </div>}
      <div className="po-grid" ref={box}>
        <svg className="po-lines" width={lines.w} height={lines.h} aria-hidden="true">
          {lines.paths.map((p) => <path key={p.k} className="chalk" d={p.d} />)}
          {lines.paths.filter((p) => road.edges.has(p.k)).map((p) => <g key={`${p.k}-${sel}`} className="lit"><path className="case" d={p.d} /><path className="glow" d={p.d} pathLength="1" /></g>)}
        </svg>
        {wide ? bye('b1', 1) : null}
        {node('q1')}
        {node('q2')}
        {node('s1')}
        {node('s2')}
        <div ref={reg('f')} className={`po-node po-f${road.nodes.has('f') && sel ? ' lit' : ''}`} style={{ gridArea: 'f' }}>
          {reach('f')}
          <span className="po-sheen" aria-hidden="true" />
          <svg className="po-cup" viewBox="0 0 64 64" aria-hidden="true">
            <defs><linearGradient id="po-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: 'var(--photon)' }} /><stop offset="0.45" style={{ stopColor: 'var(--amber)' }} /><stop offset="1" style={{ stopColor: 'var(--tone-amber-35)' }} />
            </linearGradient></defs>
            <path d="M18 8h28v6h9v8a11 11 0 0 1-11 11 14 14 0 0 1-8 8v6h9v9H19v-9h9v-6a14 14 0 0 1-8-8A11 11 0 0 1 9 22v-8h9zm0 11h-4v3a5 5 0 0 0 4 5zm28 0v8a5 5 0 0 0 4-5v-3z" />
            <path className="glint" d="M22 12h4v14a8 8 0 0 1-2 5 10 10 0 0 1-2-6z" />
          </svg>
          {caption(f)}
          <div ref={reg('f:a')}>{line(f, 'a', FROM.f.a)}</div>
          <div ref={reg('f:b')}>{line(f, 'b', FROM.f.b)}</div>
          {champ ? <p className="po-champ">{`${champ.name} won it all`}</p> : null}
        </div>
        {wide ? bye('b2', 2) : null}
      </div>
    </section>
  );
}
