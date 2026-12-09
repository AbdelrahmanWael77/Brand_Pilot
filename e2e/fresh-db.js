/* Start every browser run from an empty database (run by the Playwright web server command, before the server).
   `node e2e/fresh-db.js [name]` empties data/<name>.db (default e2e). */
import { rmSync } from 'node:fs';
const n = process.argv[2] || 'e2e';
for (const f of [`data/${n}.db`, `data/${n}.db-wal`, `data/${n}.db-shm`]) rmSync(f, { force: true });
