import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { start } from './store/sync';
import './styles/index.css';
import { keepOnDevice } from './updates';

const root = document.getElementById('root');
if (root === null) {
  throw new Error('The page has no place for the app.');
}

// The letters come with the first screen, so that no line jumps. A slow connection does not hold the screen up.
const slow = 400;
const letters = Promise.race([Promise.all(["1em 'Instrument Sans Variable'", "700 1em 'Quicksand'"].map((letter) => document.fonts.load(letter))), new Promise((resolve) => setTimeout(resolve, slow))]).catch(() => undefined);

// What the device remembers is read first as well, so the first thing in sight is the collection.
void Promise.all([start(), letters]).then(() => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  keepOnDevice();

  // For the spines, ready before someone asks for the shelf.
  void document.fonts.load("700 1em 'Sofia Sans Extra Condensed'").catch(() => undefined);
});
