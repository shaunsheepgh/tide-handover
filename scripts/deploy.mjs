import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const databaseId = process.env.TIDE_DATABASE_ID;
if (!databaseId || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(databaseId) || databaseId.startsWith('00000000-0000-4000')) {
  console.error('Set TIDE_DATABASE_ID to the UUID of the Tide D1 database.');
  process.exit(1);
}
const configPath = 'dist/server/wrangler.json';
const config = JSON.parse(readFileSync(configPath, 'utf8'));
const database = config.d1_databases.find(entry => entry.binding === 'DB');
database.database_id = databaseId;
database.migrations_dir = resolve('drizzle');
writeFileSync(configPath, JSON.stringify(config, null, 2));

const wrangler = resolve('node_modules/wrangler/bin/wrangler.js');
const commands = process.argv.includes('--skip-migrations') ? [] : [['d1','migrations','apply','DB','--remote']];
commands.push(['deploy','--keep-vars']);
for (const command of commands) {
  const subprocess = spawnSync(process.execPath, [wrangler,...command,'--config',configPath], {stdio:'inherit'});
  if (subprocess.status !== 0) process.exit(subprocess.status ?? 1);
}
