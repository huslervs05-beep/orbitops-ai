import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/config/prisma.js';

describe('OrbitOps AI Backend API Integration Suite', () => {
  const testEmail = `test-op-${Date.now()}@orbitops.ai`;
  const testPassword = 'TestPassword123';
  let token = '';
  let userId = '';
  let createdLeadId = '';
  let createdFollowUpId = '';
  let createdQueryId = '';
  let followUpApprovalId = '';
  let queryApprovalId = '';

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    if (userId) {
      await prisma.user.deleteMany({ where: { id: userId } });
    }
    await prisma.$disconnect();
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(401);
  });

  it('registers a new user, validates password, and authenticates with JWT', async () => {
    const bad = await request(app).post('/api/auth/register').send({
      name: 'Bad',
      email: testEmail,
      password: 'short',
    });
    expect(bad.status).toBe(400);

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Test Operator',
      email: testEmail,
      password: testPassword,
      companyName: 'Test Orbital Corp',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeTruthy();
    token = reg.body.token;
    userId = reg.body.user.id;

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(testEmail);
  });

  it('creates, updates, scores, and previews CSV import for leads', async () => {
    const createRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Alice Chen',
        email: 'alice@starlight.io',
        company: 'Starlight Systems',
        source: 'Inbound API',
        industry: 'Cloud Infrastructure',
        dealValue: 250000,
        status: 'QUALIFIED',
        notes: 'Enterprise deal with security review scheduled',
      });
    expect(createRes.status).toBe(201);
    createdLeadId = createRes.body.lead.id;
    expect(createRes.body.lead.leadScore).toBeGreaterThanOrEqual(40);

    const scoreRes = await request(app)
      .post('/api/ai/score-lead')
      .set('Authorization', `Bearer ${token}`)
      .send({ leadId: createdLeadId });
    expect(scoreRes.status).toBe(200);
    expect(scoreRes.body.result.score).toBeGreaterThanOrEqual(0);

    // CSV import preview with 1 duplicate (alice@starlight.io) and 1 new lead
    const csvContent = 'Name,Email,Company,Value,Status\nAlice Chen,alice@starlight.io,Starlight Systems,250000,Qualified\nBob Ross,bob@nebula.co,Nebula AI,90000,New\n';
    const previewRes = await request(app)
      .post('/api/leads/import/preview')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from(csvContent), 'leads.csv');
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.summary.duplicateCount).toBe(1);
    expect(previewRes.body.summary.validCount).toBe(1);

    const confirmRes = await request(app)
      .post('/api/leads/import')
      .set('Authorization', `Bearer ${token}`)
      .send({
        rows: previewRes.body.rows.map((r) => ({ ...r.mapped, isDuplicate: r.isDuplicate })),
        skipDuplicates: true,
        autoScore: true,
      });
    expect(confirmRes.status).toBe(201);
    expect(confirmRes.body.importedCount).toBe(1);
    expect(confirmRes.body.skippedCount).toBe(1);
  });

  it('creates a follow-up, generates AI draft into Approval Queue, and executes on approval', async () => {
    const fuRes = await request(app)
      .post('/api/followups')
      .set('Authorization', `Bearer ${token}`)
      .send({
        leadId: createdLeadId,
        title: 'Send enterprise SLA proposal',
        dueDate: new Date(Date.now() + 3600000).toISOString(),
        channel: 'Email',
        priority: 'HIGH',
      });
    expect(fuRes.status).toBe(201);
    createdFollowUpId = fuRes.body.followUp.id;

    const aiFu = await request(app)
      .post('/api/ai/generate-followup')
      .set('Authorization', `Bearer ${token}`)
      .send({
        leadId: createdLeadId,
        followUpId: createdFollowUpId,
        taskTitle: 'Send enterprise SLA proposal',
        channel: 'Email',
      });
    expect(aiFu.status).toBe(200);
    expect(aiFu.body.approval).toBeTruthy();
    expect(aiFu.body.approval.status).toBe('PENDING');
    followUpApprovalId = aiFu.body.approval.id;

    const approveRes = await request(app)
      .post(`/api/approvals/${followUpApprovalId}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ editedContent: 'Approved SLA message content' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.approval.status).toBe('APPROVED');

    const fuCheck = await request(app)
      .get('/api/followups?bucket=completed')
      .set('Authorization', `Bearer ${token}`);
    expect(fuCheck.body.followUps.some((f) => f.id === createdFollowUpId)).toBe(true);
  });

  it('classifies customer query, queues AI response, and handles rejection without execution', async () => {
    const qRes = await request(app)
      .post('/api/queries')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerName: 'Alice Chen',
        subject: 'Urgent billing invoice discrepancy',
        message: 'We were charged twice on our payment invoice, please help asap.',
        leadId: createdLeadId,
      });
    expect(qRes.status).toBe(201);
    createdQueryId = qRes.body.query.id;
    expect(qRes.body.query.category).toBe('PAYMENT');
    expect(qRes.body.query.priority).toBe('HIGH');

    const draftRes = await request(app)
      .post('/api/ai/generate-response')
      .set('Authorization', `Bearer ${token}`)
      .send({ queryId: createdQueryId, queueForApproval: true });
    expect(draftRes.status).toBe(200);
    queryApprovalId = draftRes.body.approval.id;

    const rejectRes = await request(app)
      .post(`/api/approvals/${queryApprovalId}/reject`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Need billing verification first' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.approval.status).toBe('REJECTED');

    // Query should NOT be resolved because approval was rejected
    const qCheck = await request(app)
      .get(`/api/queries/${createdQueryId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(qCheck.body.query.status).not.toBe('RESOLVED');
  });

  it('computes live Dashboard, Reports, CSV export, and preserves Activity Log after lead delete', async () => {
    const dash = await request(app).get('/api/dashboard').set('Authorization', `Bearer ${token}`);
    expect(dash.status).toBe(200);
    expect(dash.body.metrics.totalLeads).toBe(2);
    expect(dash.body.metrics.totalQueries).toBe(1);
    expect(dash.body.metrics.approvedCount).toBe(1);
    expect(dash.body.metrics.rejectedCount).toBe(1);

    const rep = await request(app).get('/api/reports/weekly').set('Authorization', `Bearer ${token}`);
    expect(rep.status).toBe(200);
    expect(rep.body.metrics.totalLeads).toBe(2);

    const csv = await request(app).get('/api/reports/export?period=weekly').set('Authorization', `Bearer ${token}`);
    expect(csv.status).toBe(200);
    expect(csv.text).toContain('Total Leads');

    const del = await request(app).delete(`/api/leads/${createdLeadId}`).set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);

    const act = await request(app).get('/api/activity').set('Authorization', `Bearer ${token}`);
    expect(act.status).toBe(200);
    expect(act.body.activities.some((a) => a.actionType === 'LEAD_DELETED')).toBe(true);
    expect(act.body.activities.some((a) => a.actionType === 'APPROVAL_APPROVED')).toBe(true);
  });
});
