// The two who aren't here (Dan's request Dec 30: "make fun of Hamza and Mo for not making it"): a missing poster each,
// stapled to the wall. The jokes are the desk's; how it ended, by how much and what would have won it come from the
// snapshot (missing() in lib/championship.js). A manager who is in the final gets no poster.
import { Headshot } from '../shared.jsx';

const BITS = {
  Hamza: {
    marks: 'Traces of egg on the face, dating back to week 11.',
    says: 'Next year.',
    reward: 'One kicker, lightly used.',
  },
  Mo: {
    marks: 'Commissioner. Runs the whole league, except the last week of it.',
    says: 'I approved this.',
    reward: 'One trade, approved without questions.',
  },
};

function ending(m, h, week) {
  const g = m.game;
  if (!g) return `Not seen in week ${week}.`;
  const by = h.f1(g.oppPts - g.pts);
  if (m.madeIt) return `Week ${g.week}, losing the ${g.name.toLowerCase()} to ${m.oppFirst} by ${by}, ${h.f1(g.oppPts)} to ${h.f1(g.pts)}.`;
  return `Week ${g.week}, losing to ${m.oppFirst} by ${by}. Didn't even get to the playoffs.`;
}
function excuse(m, h) {
  const g = m.game;
  if (m.swap) return `${m.swap.in} had ${h.f1(m.swap.inPts)} on the bench. ${m.swap.out} started and had ${h.f1(m.swap.outPts)}. That swap alone wins the game.`;
  if (!m.madeIt && m.gapWins > 0) return `Finished ${m.gapWins} ${m.gapWins === 1 ? 'win' : 'wins'} short of the last playoff spot.`;
  if (!m.madeIt) return `Tied for the last playoff spot and lost it on points, by ${h.f1(m.gapPts)}.`;
  if (g && g.pts < 90) return `${h.f1(g.pts)} points in a playoff game. No swap on the bench could have saved that.`;
  return 'Nobody on the bench could have won it either.';
}

function Poster({ m, h, week }) {
  const bit = BITS[m.first] || { marks: 'None worth mentioning.', says: 'Next year.', reward: 'None offered.' };
  return (
    <article className="ms-poster">
      <i className="ms-pin l" aria-hidden="true" /><i className="ms-pin r" aria-hidden="true" />
      <h3>Missing</h3>
      <p className="ms-from">from the championship</p>
      <Headshot t={m.t} cls="ms-face" h={h} />
      <p className="ms-name">{m.first}</p>
      <p className="ms-team">{`${m.t.name}, ${h.ordinal(m.seed)} seed, ${h.record(m.t)}`}</p>
      <dl>
        <dt>Last seen</dt><dd>{ending(m, h, week)}</dd>
        <dt>What went wrong</dt><dd>{excuse(m, h)}</dd>
        <dt>Distinguishing marks</dt><dd>{bit.marks}</dd>
        <dt>Last words</dt><dd>{`"${bit.says}"`}</dd>
        {m.vsFav ? <><dt>If they were here</dt><dd>{m.vsFav.p > 0.5 ? `The model would make ${m.first} a ${h.pct(m.vsFav.p)} favorite over ${m.vsFav.first}. Which makes this so much worse.` : `The model gives ${m.first} a ${h.pct(m.vsFav.p)} chance against ${m.vsFav.first}. Maybe it's for the best.`}</dd></> : null}
      </dl>
      <p className="ms-reward"><span>Reward</span>{bit.reward}</p>
    </article>
  );
}

export function Missing({ list, h, week }) {
  if (!list.length) return null;
  const who = list.map((m) => m.first).join(' and ');
  return (
    <section className="ms" id="ch-missing" aria-labelledby="ms-h">
      <div className="ch-title"><h2 id="ms-h">{`Has anyone seen ${who}?`}</h2>
        <p>{`Two teams made the final. ${list.length === 2 ? 'Neither of them belongs to these two.' : `Neither of them is ${who}.`} If found, please return to the couch, where the game will be on.`}</p></div>
      <div className={`ms-wall n${list.length}`}>{list.map((m) => <Poster key={m.first} m={m} h={h} week={week} />)}</div>
    </section>
  );
}
