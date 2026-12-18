import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mlDir = path.resolve(__dirname, '../../../vitalis-ml');
const pythonExe = path.join(mlDir, 'venv', 'Scripts', 'python.exe');
const serverScript = path.join(mlDir, 'ml_server.py');

if (!fs.existsSync(pythonExe) || !fs.existsSync(serverScript)) {
  console.warn('[start-ml] vitalis-ml service not found at:', mlDir);
  process.exit(0);
}

const child = spawn(pythonExe, [serverScript], {
  cwd: mlDir,
  stdio: 'inherit'
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});

process.on('SIGINT', () => child.kill('SIGINT'));
process.on('SIGTERM', () => child.kill('SIGTERM'));
