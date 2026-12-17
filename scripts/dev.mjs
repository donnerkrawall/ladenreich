// Startet Server (API + Bots) und Vite-Entwicklungsserver zusammen: npm run dev
import { spawn } from 'node:child_process';

const children = [];
function run(command, args, extraEnv = {}) {
  const child = spawn(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, ...extraEnv },
  });
  children.push(child);
  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`Prozess ${command} ${args.join(' ')} endete mit Code ${code}.`);
    }
  });
  return child;
}

run('npx', ['tsx', 'server/index.ts']);
run('npx', ['vite', '--host', '0.0.0.0', '--port', '3000']);

function stop() {
  for (const child of children) child.kill('SIGTERM');
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
