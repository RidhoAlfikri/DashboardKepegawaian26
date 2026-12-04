import { buildApp } from './app';

const dbPath = process.env.TUKIN_DB ?? 'data/tukin.sqlite';
const app = await buildApp({ dbPath });

const shutdown = async (): Promise<void> => {
  try {
    await app.close();
  } finally {
    process.exit(0);
  }
};

process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());

try {
  await app.listen({ host: '127.0.0.1', port: 3000 });
  console.log('Dashboard Tukin berjalan di http://127.0.0.1:3000');
} catch (err) {
  console.error(err);
  await app.close();
  process.exit(1);
}
