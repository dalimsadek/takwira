// The list of games in the app. To add a game: create js/games/<id>/game.js
// (copy football as a starting point), import it here and add it to GAMES.
import football from './football/game.js';
import billiards from './billiards/game.js';

export const GAMES = [football, billiards];

export const findGame = id => GAMES.find(g => g.id === id) || GAMES[0];
