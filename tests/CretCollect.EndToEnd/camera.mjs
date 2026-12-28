import path from 'node:path';
import { fileURLToPath } from 'node:url';

// What the camera of the tests sees, made before the run starts.
export const film = path.join(path.dirname(fileURLToPath(import.meta.url)), 'test-results', 'boxes.mjpeg');
