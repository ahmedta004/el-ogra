import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '../src/App';
import { systemGameClock } from '../src/engine/clock/gameClock';
import { advanceRandom } from '../src/engine/rng/seededRng';
import '../src/styles/game.css';

/**
 * Only injected by the Playwright page route. Production main.tsx neither imports
 * this module nor accepts a seed/roll from URL, storage, or window globals.
 */
export function mountFixture(roll: number) {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App services={{
        clock: systemGameClock,
        randomStep: (snapshot) => ({ ...advanceRandom(snapshot), value: roll }),
      }} />
    </React.StrictMode>,
  );
}
