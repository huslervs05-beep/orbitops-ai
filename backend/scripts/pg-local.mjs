import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const pgDataDir = path.join(rootDir, '.pgdata');
const pgCtl = path.join(
  rootDir,
  'node_modules',
  '@embedded-postgres',
  `${process.platform}-${process.arch}`,
  'native',
  'bin',
  'pg_ctl'
);

const isPortOpen = (port) =>
  new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    socket.on('connect', () => {
      socket.end();
      resolve(true);
    });
    socket.on('error', () => resolve(false));
  });

const cmd = process.argv[2] || 'start';

async function main() {
  if (cmd === 'stop') {
    const proc = spawn(pgCtl, ['-D', pgDataDir, 'stop'], { stdio: 'inherit' });
    proc.on('exit', (code) => process.exit(code ?? 0));
    return;
  }

  if (await isPortOpen(54329)) {
    console.log('Local PostgreSQL already running on port 54329.');
    return;
  }

  const pg = new EmbeddedPostgres({
    databaseDir: pgDataDir,
    port: 54329,
    persistent: true,
    user: 'postgres',
    password: 'password',
  });

  if (cmd === 'init') {
    await pg.initialise();
  }

  // Start using pg_ctl so it stays alive cleanly in the background
  const logFile = path.join(pgDataDir, 'postgres.log');
  await new Promise((resolve, reject) => {
    const proc = spawn(pgCtl, ['-D', pgDataDir, '-l', logFile, '-o', '-p 54329', 'start'], {
      stdio: 'inherit',
    });
    proc.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`pg_ctl exited ${code}`))));
  });
  console.log('Local PostgreSQL started on port 54329.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
