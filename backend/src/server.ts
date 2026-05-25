import { app } from './app.js';
import { db, pingDb } from './config/db.js';
import { env } from './config/env.js';

async function bootstrap(): Promise<void> {
  try {
    await pingDb();

    app.listen(env.PORT, () => {
      console.log(`API is running on http://localhost:${env.PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server', error);
    process.exit(1);
  }
}

process.on('SIGINT', async () => {
  await db.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await db.$disconnect();
  process.exit(0);
});

void bootstrap();
