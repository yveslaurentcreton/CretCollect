import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const files = [path.join(here, '..', '..', 'compose.yaml'), path.join(here, 'compose.e2e.yaml')];
const firstPort = Number(process.env.CRETCOLLECT_E2E_PORT ?? 18280);

// The tests run side by side, each worker with a CretCollect and a stand-in of its own. A larger machine can take more.
export const stacks = Array.from({ length: Number(process.env.CRETCOLLECT_E2E_WORKERS ?? 3) }, (_, stack) => stack);

export const portsOf = (stack) => ({ app: firstPort + stack * 10, standIn: firstPort + stack * 10 + 1 });

// Runs `docker compose` on the compose example with the end-to-end overlay, in a project of its own. It is named after its
// port, so that two runs on other ports do not meet.
export function compose(stack, ...args) {
  const { app, standIn } = portsOf(stack);
  const project = `cretcollect-e2e-${app}`;
  const command = spawn('docker', ['compose', '--project-name', project, '--progress', 'quiet', ...files.flatMap((file) => ['--file', file]), ...args], {
    stdio: 'inherit',
    env: { ...process.env, CRETCOLLECT_E2E_NAME: project, CRETCOLLECT_E2E_PORT: String(app), CRETCOLLECT_E2E_STAND_IN_PORT: String(standIn) },
  });
  return new Promise((resolve, reject) => {
    command.on('error', reject);
    command.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`docker compose ${args[0]} of ${project} ended with ${code}.`))));
  });
}
