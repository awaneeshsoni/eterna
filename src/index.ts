import { app } from './app';
import { setupWorker } from './queue';
import { config } from './config';

const start = async () => {
  try {
    setupWorker();
    await app.listen({ port: Number(config.port), host: '0.0.0.0' });
    console.log(`Server running at http://localhost:${config.port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();