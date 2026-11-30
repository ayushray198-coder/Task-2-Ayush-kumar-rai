import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDirectory = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(serverDirectory, '../.env') });

const { app } = await import('./app.js');

const port = Number(process.env.PORT) || 5000;

if (process.env.VERCEL !== '1') {
  app.listen(port, () => {
    console.log(`Showing Day Planner API listening on port ${port}`);
  });
}

export default app;
