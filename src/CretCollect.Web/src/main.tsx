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

// What the device remembers is read first, so the first thing in sight is the collection.
void start().then(() => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  keepOnDevice();
});
