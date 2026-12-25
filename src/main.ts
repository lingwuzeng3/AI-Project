import './style.css';
import { GameKey } from './hub/achievements';
import { mountArcadeHub } from './hub/hub';
import { mountDrunkenGambit } from './games/drunken-gambit/mount';
import { mountNeonProtocol } from './games/neon-protocol/mount';

const root = document.getElementById('app') as HTMLElement;
let unmountCurrent: (() => void) | null = null;

function openHub(): void {
  if (unmountCurrent) {
    unmountCurrent();
    unmountCurrent = null;
  }
  unmountCurrent = mountArcadeHub(root, (game: GameKey) => {
    openGame(game);
  });
}

function openGame(game: GameKey): void {
  if (unmountCurrent) {
    unmountCurrent();
    unmountCurrent = null;
  }
  if (game === 'neon') {
    unmountCurrent = mountNeonProtocol(root, openHub);
  } else {
    unmountCurrent = mountDrunkenGambit(root, openHub);
  }
}

openHub();
