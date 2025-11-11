import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../server/app';
import { TaxFiling } from '../../server/models/TaxFiling';
import { encryptObject } from '../../server/crypto';

describe('taxFiling API', () => {
  let mongod: MongoMemoryServer;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri(), { dbName: 'iblizztax' } as any);
    process.env.DATA_ENCRYPTION_KEY = '00000000000000000000000000000000'; // 32-byte hex
    app = createApp(['http://localhost:5555']);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('pOST /api/tax-filings creates document', async () => {
    const res = await request(app)
      .post('/api/tax-filings')
      .set('x-user-roles', 'admin')
      .send({
        clientName: 'Acme Co',
        clientId: 'client-1',
        year: 2024,
        financials: { revenue: 1000, expense: 500 },
      });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    const doc = await TaxFiling.findById(res.body.id).lean();
    expect(doc?.payload.ciphertext).toBeDefined();
    expect(doc?.version).toBe(1);
  });

  it('gET /api/tax-filings lists items', async () => {
    const res = await request(app)
      .get('/api/tax-filings')
      .query({ clientId: 'client-1' });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body[0].data.clientName).toBe('Acme Co');
  });

  it('pUT /api/tax-filings/:id updates with versioning', async () => {
    const created = await TaxFiling.create({
      clientId: 'client-2',
      year: 2024,
      version: 1,
      payload: encryptObject({
        clientName: 'X Ltd',
        clientId: 'client-2',
        year: 2024,
        financials: {},
      }),
    });
    const resOk = await request(app)
      .put(`/api/tax-filings/${created._id}`)
      .set('x-user-roles', 'editor')
      .send({ data: { notes: 'updated' }, expectedVersion: 1 });
    expect(resOk.status).toBe(200);
    expect(resOk.body.version).toBe(2);

    const resConflict = await request(app)
      .put(`/api/tax-filings/${created._id}`)
      .set('x-user-roles', 'editor')
      .send({ data: { notes: 'stale' }, expectedVersion: 1 });
    expect(resConflict.status).toBe(409);
  });

  it('dELETE /api/tax-filings/:id requires admin role', async () => {
    const created = await TaxFiling.create({
      clientId: 'client-3',
      year: 2024,
      version: 1,
      payload: encryptObject({
        clientName: 'Y Ltd',
        clientId: 'client-3',
        year: 2024,
        financials: {},
      }),
    });
    const resForbidden = await request(app).delete(
      `/api/tax-filings/${created._id}`,
    );
    expect(resForbidden.status).toBe(403);
    const resOk = await request(app)
      .delete(`/api/tax-filings/${created._id}`)
      .set('x-user-roles', 'admin');
    expect(resOk.status).toBe(204);
  });
});
