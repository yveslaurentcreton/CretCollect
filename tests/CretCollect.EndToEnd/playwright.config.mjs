import { defineConfig, devices } from '@playwright/test';
import { film } from './camera.mjs';
import { stacks } from './compose.mjs';

// Runs against the built image, started with the compose example. Build the image first, from the root:
//   docker build --tag cretcollect:e2e .
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.mjs',
  globalSetup: './global-setup.mjs',
  outputDir: 'test-results/failed',
  fullyParallel: true,
  workers: stacks.length,
  timeout: 30_000,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    locale: 'en-GB',
    trace: 'retain-on-failure',
    permissions: ['camera'],
    launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${film}`] },
  },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
});
