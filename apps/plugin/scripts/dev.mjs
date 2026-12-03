import { spawn } from 'node:child_process';
import process from 'node:process';

const npmExecPath = process.env.npm_execpath;
const command = npmExecPath ? process.execPath : 'pnpm';
const baseArgs = npmExecPath ? [npmExecPath] : [];
const modes = ['ui', 'main'];

const children = modes.map((mode) =>
  spawn(command, [...baseArgs, 'exec', 'vite', 'build', '--mode', mode, '--watch'], {
    stdio: 'inherit',
  }),
);

function shutdown() {
  for (const child of children) {
    child.kill();
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
