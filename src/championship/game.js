// The title game for a computed league, worked out once and kept on it (app.js's headlines share it). Null until both
// finalists are known.
import { playoffPicture } from '../../lib/playoffs.js';
import { titleGame } from '../../lib/championship.js';

export const gameOf = (D, h) => (D._title !== undefined ? D._title : (D._title = titleGame(D, (D._playoffs ||= playoffPicture(D)), { first: h.first })));
