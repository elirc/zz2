import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTypeScript } from './helpers/load-typescript.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const uuids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'];
const { TicketService } = await loadTypeScript('src/server/modules/tickets/service.ts', {
  root,
  stubs: {
    'node:crypto': { randomUUID: () => uuids.shift() },
    '@/server/modules/tickets/schemas': {},
    '@/server/modules/shared/sla-engine': { calculateSlaSnapshot: () => ({ firstResponseDueAt: null, resolutionDueAt: null }) },
  },
});

const actor = { id: 'u1', name: 'Agent', email: 'a@example.test', role: 'support_agent', queueIds: ['q1'] };
const queue = { id: 'q1', key: 'TECH', name: 'Technical', description: null, visibility: 'shared', defaultSlaPolicy: { id: 'p1' } };
const input = (subject) => ({ subject, description: 'A sufficiently long description', requesterId: 'r1', queueId: 'q1', priority: 'low', type: 'question', tags: [] });

test('TicketService sends collision-resistant references to the repository', async () => {
  const records = [];
  const repo = {
    async createTicket(record) { records.push(record); return record; },
    async getTicketById() { return null; }, async updateTicket() {}, async addComment() {}, async listTickets() {},
  };
  const queues = { async getById(id) { return id === 'q1' ? queue : null; }, async listSummaries() { return []; } };
  const service = new TicketService(repo, queues);
  await service.createTicket(actor, input('First ticket'));
  await service.createTicket(actor, input('Second ticket'));
  assert.equal(records.length, 2);
  for (const record of records) assert.match(record.reference, /^SUP-[A-Z0-9]{32}$/);
  assert.notEqual(records[0].reference, records[1].reference);
});

test('queue authorization rejects before repository writes', async () => {
  let writes = 0;
  const repo = { async createTicket() { writes += 1; }, async getTicketById() { return null; }, async updateTicket() {}, async addComment() {}, async listTickets() {} };
  const queues = { async getById() { return queue; }, async listSummaries() { return []; } };
  const service = new TicketService(repo, queues);
  await assert.rejects(() => service.createTicket({ ...actor, queueIds: [] }, input('Forbidden ticket')), /outside the user's visibility scope/);
  assert.equal(writes, 0);
});
