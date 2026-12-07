/* Start every browser run from an empty database (run by the Playwright web server command, before the server). */
import { rmSync } from 'node:fs';
for (const f of ['data/e2e.db', 'data/e2e.db-wal', 'data/e2e.db-shm']) rmSync(f, { force: true });
