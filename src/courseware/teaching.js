import { CW_PARTS } from './parts.js';
import './physics.js';
import './chemistry.js';
import './languages.js';
import './scenes.js';
import './panorama.js';
import './biology.js';
import './geography.js';
import './weather.js';
import './history.js';
import './games.js';
import { CW_MEDIA } from '../assets/media.js';
import { CW_GAMES } from '../assets/games.js';

document.currentScript.feature = { parts: CW_PARTS, media: CW_MEDIA, games: CW_GAMES };
