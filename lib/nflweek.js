// The NFL slate for championship week, for the games to watch guide (src/championship/WatchGuide.jsx). Set by hand from
// the NFL's finalized week 17 schedule (nfl.com, Broncos at Patriots flexed into Sunday night), so it costs no extra
// pull. Kickoffs are UTC. A week that isn't here has no guide.
const at = (day, h, m) => Date.UTC(2027, 0, day, h, m); // January 2027, UTC (Eastern is five hours behind)
export const SLATE = {
  17: [
    { away: 'BAL', home: 'CIN', kick: at(1, 1, 15), tv: 'Prime Video' },
    { away: 'WAS', home: 'JAX', kick: at(2, 21, 30), tv: 'NBC' },
    { away: 'KC', home: 'LAC', kick: at(3, 1, 0), tv: 'Peacock' },
    { away: 'NO', home: 'ATL', kick: at(3, 18, 0), tv: 'FOX' },
    { away: 'SEA', home: 'CAR', kick: at(3, 18, 0), tv: 'CBS' },
    { away: 'IND', home: 'CLE', kick: at(3, 18, 0), tv: 'FOX' },
    { away: 'NYG', home: 'DAL', kick: at(3, 18, 0), tv: 'FOX' },
    { away: 'BUF', home: 'MIA', kick: at(3, 18, 0), tv: 'CBS' },
    { away: 'MIN', home: 'NYJ', kick: at(3, 18, 0), tv: 'CBS' },
    { away: 'LAR', home: 'TB', kick: at(3, 18, 0), tv: 'FOX' },
    { away: 'PIT', home: 'TEN', kick: at(3, 18, 0), tv: 'CBS' },
    { away: 'LV', home: 'ARI', kick: at(3, 21, 5), tv: 'CBS' },
    { away: 'DET', home: 'CHI', kick: at(3, 21, 25), tv: 'FOX' },
    { away: 'PHI', home: 'SF', kick: at(3, 21, 25), tv: 'FOX' },
    { away: 'DEN', home: 'NE', kick: at(4, 1, 20), tv: 'NBC' },
    { away: 'HOU', home: 'GB', kick: at(5, 1, 15), tv: 'ESPN' },
  ],
};
