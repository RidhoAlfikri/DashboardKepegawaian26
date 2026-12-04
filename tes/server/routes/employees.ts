import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { upsertEmployee, deleteEmployee, getEmployeeByNip } from '../repository';
import type { EmployeeInput } from '../repository';
import type { ImportedEmployee } from '../excel/import';

const employeeInputSchema = z.object({
  nip: z.string().min(1),
  nama: z.string().min(1),
  gol: z.string().default(''),
  eselon: z.string().default(''),
  jabatanStruktural: z.string().default(''),
  jabatanFungsional: z.string().default(''),
  grade: z.number().int().min(1).max(17),
  tarifOverride: z.number().nullable().default(null),
  aktif: z.boolean().default(true),
  id: z.number().int().positive().optional(),
});

const importBodySchema = z.object({
  employees: z.array(employeeInputSchema),
});

export function registerEmployeeRoutes(app: FastifyInstance): void {
  app.post<{ Body: EmployeeInput }>('/api/employees', {
    schema: {
      body: {
        type: 'object',
        required: ['nip', 'nama', 'grade'],
        properties: {
          nip: { type: 'string', minLength: 1 },
          nama: { type: 'string', minLength: 1 },
          gol: { type: 'string', default: '' },
          eselon: { type: 'string', default: '' },
          jabatanStruktural: { type: 'string', default: '' },
          jabatanFungsional: { type: 'string', default: '' },
          grade: { type: 'integer', minimum: 1, maximum: 17 },
          tarifOverride: { type: ['number', 'null'], default: null },
          aktif: { type: 'boolean', default: true },
          id: { type: 'integer', minimum: 1 },
        },
      },
      response: {
        200: { type: 'object', properties: { id: { type: 'integer' } } },
        400: { type: 'object', properties: { error: { type: 'string' } } },
        500: { type: 'object', properties: { error: { type: 'string' } } },
      },
    },
    handler: async (request, reply) => {
      const result = employeeInputSchema.safeParse(request.body);
      if (!result.success) {
        return reply.status(400).send({ error: result.error.errors.map((e) => e.message).join(', ') });
      }
      try {
        const id = upsertEmployee(app.db, result.data);
        return reply.status(200).send({ id });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Database error';
        const status = message.includes('UNIQUE constraint') || message.includes('constraint') ? 400 : 500;
        return reply.status(status).send({ error: message });
      }
    },
  });

  app.delete<{ Params: { id: string } }>('/api/employees/:id', {
    schema: {
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string' } },
      },
      response: {
        200: { type: 'object', properties: { ok: { type: 'boolean' } } },
        400: { type: 'object', properties: { error: { type: 'string' } } },
        500: { type: 'object', properties: { error: { type: 'string' } } },
      },
    },
    handler: async (request, reply) => {
      const id = Number(request.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return reply.status(400).send({ error: 'Invalid id' });
      }
      try {
        deleteEmployee(app.db, id);
        return reply.status(200).send({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Database error';
        return reply.status(500).send({ error: message });
      }
    },
  });

  app.post<{ Body: { employees: ImportedEmployee[] } }>('/api/employees/import', {
    schema: {
      body: {
        type: 'object',
        required: ['employees'],
        properties: {
          employees: {
            type: 'array',
            items: {
              type: 'object',
              required: ['nip', 'nama', 'grade'],
              properties: {
                nip: { type: 'string', minLength: 1 },
                nama: { type: 'string', minLength: 1 },
                gol: { type: 'string', default: '' },
                eselon: { type: 'string', default: '' },
                jabatanStruktural: { type: 'string', default: '' },
                jabatanFungsional: { type: 'string', default: '' },
                grade: { type: 'integer', minimum: 1, maximum: 17 },
                tarifOverride: { type: ['number', 'null'], default: null },
                aktif: { type: 'boolean', default: true },
              },
            },
          },
        },
      },
      response: {
        200: { type: 'object', properties: { added: { type: 'integer' }, updated: { type: 'integer' } } },
        400: { type: 'object', properties: { error: { type: 'string' } } },
        500: { type: 'object', properties: { error: { type: 'string' } } },
      },
    },
    handler: async (request, reply) => {
      const result = importBodySchema.safeParse(request.body);
      if (!result.success) {
        return reply.status(400).send({ error: result.error.errors.map((e) => e.message).join(', ') });
      }
      const incoming = result.data.employees;
      let added = 0;
      let updated = 0;
      try {
        app.db.exec('BEGIN TRANSACTION');
        try {
          for (const employee of incoming) {
            const existing = getEmployeeByNip(app.db, employee.nip);
            if (existing) {
              upsertEmployee(app.db, { ...employee, id: existing.id });
              updated += 1;
            } else {
              upsertEmployee(app.db, employee);
              added += 1;
            }
          }
          app.db.exec('COMMIT');
        } catch (err) {
          app.db.exec('ROLLBACK');
          throw err;
        }
        return reply.status(200).send({ added, updated });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Database error';
        const status = message.includes('UNIQUE constraint') || message.includes('constraint') ? 400 : 500;
        return reply.status(status).send({ error: message });
      }
    },
  });
}