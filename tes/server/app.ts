import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import fastifyMultipart from '@fastify/multipart';
import { closeDatabase, openDatabase } from './db';
import {
  getSettings,
  listClassRates,
  listEmployees,
  listPeriods,
  seedClassRates,
} from './repository';
import { registerEmployeeRoutes } from './routes/employees';
import { registerPeriodRoutes } from './routes/periods';
import { registerAttendanceRoutes } from './routes/attendance';

declare module 'fastify' {
  interface FastifyInstance {
    db: DatabaseSync;
  }
}

export interface BuildAppOptions {
  dbPath: string;
}

export async function buildApp(opts: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

  const db = openDatabase(opts.dbPath);
  seedClassRates(db);
  app.decorate('db', db);
  app.addHook('onClose', async () => {
    closeDatabase(db);
  });

  await app.register(fastifyStatic, {
    root: path.resolve(import.meta.dirname, '../web'),
    prefix: '/',
  });
  await app.register(fastifyMultipart);

  app.setErrorHandler((err: FastifyError, _request, reply) => {
    const status =
      err.statusCode && err.statusCode >= 400 && err.statusCode < 500
        ? err.statusCode
        : 500;
    reply.status(status).send({ error: err.message });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.status(404).send({ error: 'Route tidak ditemukan' });
  });

  app.get('/api/bootstrap', async () => ({
    employees: listEmployees(app.db, true),
    periods: listPeriods(app.db),
    settings: getSettings(app.db),
    classRates: listClassRates(app.db),
  }));

  registerEmployeeRoutes(app);
  registerPeriodRoutes(app);
  registerAttendanceRoutes(app);

  return app;
}
