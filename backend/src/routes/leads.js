const express = require('express');
const multer = require('multer');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { requireAuth } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { nextCode } = require('../services/codeGenerator');
const { logActivity } = require('../services/activityService');
const aiClient = require('../services/aiClient');
const {
  autoMapColumns,
  parseUploadedTabularFile,
  validateAndMapRow,
} = require('../services/importService');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /\.(csv|xlsx)$/i.test(file.originalname || '');
    if (!ok) return cb(new AppError('Only .csv and .xlsx files are permitted', 400));
    cb(null, true);
  },
});

const LEAD_STATUSES = ['NEW', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'CONVERTED', 'LOST'];
const PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'];

const leadCreateSchema = z.object({
  name: z.string().trim().min(1, 'Contact name is required').max(120),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')).nullable(),
  phone: z.string().trim().max(40).optional().or(z.literal('')).nullable(),
  company: z.string().trim().min(1, 'Company name is required').max(140),
  source: z.string().trim().max(80).default('Manual'),
  industry: z.string().trim().max(80).default('Technology'),
  notes: z.string().max(4000).default(''),
  priority: z.enum(PRIORITIES).optional(),
  leadScore: z.coerce.number().int().min(0).max(100).optional(),
  dealValue: z.coerce.number().min(0).default(0),
  status: z.enum(LEAD_STATUSES).default('NEW'),
  autoScore: z.boolean().optional(),
});

const leadUpdateSchema = leadCreateSchema.partial();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const {
      search = '',
      status = 'ALL',
      priority = 'ALL',
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = '1',
      limit = '50',
    } = req.query;

    const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
    const take = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * take;

    const where = { ownerId: req.user.id };
    if (status && status !== 'ALL' && LEAD_STATUSES.includes(status)) {
      where.status = status;
    }
    if (priority && priority !== 'ALL' && PRIORITIES.includes(priority)) {
      where.priority = priority;
    }
    if (search && String(search).trim()) {
      const q = String(search).trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { company: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { code: { contains: q, mode: 'insensitive' } },
        { industry: { contains: q, mode: 'insensitive' } },
        { source: { contains: q, mode: 'insensitive' } },
      ];
    }

    const allowedSort = ['createdAt', 'leadScore', 'dealValue', 'company', 'name', 'status', 'priority'];
    const safeSortBy = allowedSort.includes(sortBy) ? sortBy : 'createdAt';
    const safeOrder = sortOrder === 'asc' ? 'asc' : 'desc';

    const [items, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        orderBy: { [safeSortBy]: safeOrder },
        skip,
        take,
        include: {
          _count: { select: { followUps: true, queries: true, approvals: true } },
        },
      }),
      prisma.lead.count({ where }),
    ]);

    res.json({
      success: true,
      leads: items,
      pagination: { page: pageNum, limit: take, total, totalPages: Math.ceil(total / take) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const data = leadCreateSchema.parse(req.body);
    const existingCodes = (
      await prisma.lead.findMany({ where: { ownerId: req.user.id }, select: { code: true } })
    ).map((l) => l.code);
    const code = nextCode('LD', existingCodes, 1042, 3);

    let leadScore = data.leadScore;
    let priority = data.priority;
    let category = null;
    let aiSummary = null;
    let aiScoringResult = null;

    if (data.autoScore || leadScore === undefined || priority === undefined) {
      const [scored, categorized] = await Promise.all([
        aiClient.scoreLead({
          name: data.name,
          email: data.email || undefined,
          phone: data.phone || undefined,
          company: data.company,
          source: data.source,
          industry: data.industry,
          notes: data.notes,
          dealValue: data.dealValue,
          status: data.status,
        }),
        aiClient.categorizeLead({
          name: data.name,
          company: data.company,
          source: data.source,
          industry: data.industry,
          dealValue: data.dealValue,
        }),
      ]);
      if (leadScore === undefined) leadScore = scored.score;
      if (priority === undefined) priority = scored.priority;
      category = categorized.category;
      aiSummary = categorized.summary;
      aiScoringResult = scored;
    }

    const lead = await prisma.lead.create({
      data: {
        code,
        name: data.name,
        email: data.email || null,
        phone: data.phone || null,
        company: data.company,
        source: data.source,
        industry: data.industry,
        notes: data.notes,
        priority: priority || 'MEDIUM',
        leadScore: leadScore ?? 50,
        dealValue: data.dealValue || 0,
        status: data.status,
        category,
        aiSummary,
        ownerId: req.user.id,
      },
    });

    if (aiScoringResult) {
      await prisma.aIResult.create({
        data: {
          serviceType: 'LEAD_SCORING',
          modelUsed: aiScoringResult.modelUsed,
          isFallback: Boolean(aiScoringResult.isFallback),
          promptSummary: `Auto-scored new lead ${lead.company}`,
          outputJson: aiScoringResult,
          leadId: lead.id,
          userId: req.user.id,
        },
      });
    }

    await logActivity({
      userId: req.user.id,
      actionType: 'LEAD_CREATED',
      category: 'Lead',
      description: `Created lead ${lead.company} (${lead.code}) · Score ${lead.leadScore}/100`,
      entityType: 'Lead',
      entityId: lead.id,
      entityLabel: lead.company,
      leadId: lead.id,
    });

    res.status(201).json({ success: true, lead, aiScoring: aiScoringResult });
  } catch (err) {
    next(err);
  }
});

router.post('/import/preview', requireAuth, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw new AppError('Please attach a .csv or .xlsx file', 400);
    const { headers, rows } = await parseUploadedTabularFile(req.file.buffer, req.file.originalname);
    if (!headers.length || !rows.length) {
      throw new AppError('The uploaded file contains no data rows', 400);
    }

    let customMapping = null;
    if (req.body.mapping) {
      try {
        customMapping = JSON.parse(req.body.mapping);
      } catch {
        throw new AppError('Invalid mapping JSON', 400);
      }
    }

    const mapping = customMapping || autoMapColumns(headers);
    const existingLeads = await prisma.lead.findMany({
      where: { ownerId: req.user.id },
      select: { id: true, code: true, name: true, email: true, phone: true, company: true },
    });

    const mappedRows = rows.slice(0, 500).map((raw, idx) => {
      const { mapped, errors } = validateAndMapRow(raw, mapping);
      return { rowIndex: idx, raw, mapped, errors };
    });

    const dupResp = await aiClient.detectDuplicates(
      mappedRows.map((r) => ({
        rowIndex: r.rowIndex,
        name: r.mapped.name,
        email: r.mapped.email,
        phone: r.mapped.phone,
        company: r.mapped.company,
      })),
      existingLeads
    );

    const dupByRow = Object.fromEntries((dupResp.matches || []).map((m) => [m.rowIndex, m]));

    // Also detect duplicates within the uploaded batch itself
    const seenEmails = new Set();
    const seenCompanies = new Set();

    const previewRows = mappedRows.map((r) => {
      const dbDup = dupByRow[r.rowIndex] || null;
      const emailKey = (r.mapped.email || '').toLowerCase();
      const compKey = (r.mapped.company || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      let batchDupReason = null;
      if (emailKey && seenEmails.has(emailKey)) {
        batchDupReason = `Duplicate email within uploaded file (${emailKey})`;
      } else if (compKey && compKey.length >= 4 && seenCompanies.has(compKey)) {
        batchDupReason = `Duplicate company within uploaded file (${r.mapped.company})`;
      }
      if (emailKey) seenEmails.add(emailKey);
      if (compKey) seenCompanies.add(compKey);

      const isDuplicate = Boolean(dbDup || batchDupReason);
      return {
        ...r,
        isDuplicate,
        duplicateMatch: dbDup || (batchDupReason ? { reason: batchDupReason, confidence: 0.9 } : null),
        hasErrors: r.errors.length > 0,
      };
    });

    res.json({
      success: true,
      fileName: req.file.originalname,
      totalRows: rows.length,
      headers,
      mapping,
      summary: {
        validCount: previewRows.filter((r) => !r.hasErrors && !r.isDuplicate).length,
        errorCount: previewRows.filter((r) => r.hasErrors).length,
        duplicateCount: previewRows.filter((r) => r.isDuplicate).length,
      },
      rows: previewRows,
    });
  } catch (err) {
    next(err);
  }
});

const confirmImportSchema = z.object({
  rows: z.array(
    z.object({
      name: z.string().trim().min(1),
      email: z.string().trim().optional().default(''),
      phone: z.string().trim().optional().default(''),
      company: z.string().trim().min(1),
      source: z.string().trim().optional().default('CSV Import'),
      industry: z.string().trim().optional().default('Technology'),
      notes: z.string().optional().default(''),
      priority: z.enum(PRIORITIES).optional().default('MEDIUM'),
      status: z.enum(LEAD_STATUSES).optional().default('NEW'),
      dealValue: z.coerce.number().min(0).optional().default(0),
      isDuplicate: z.boolean().optional(),
      skipDuplicate: z.boolean().optional(),
    })
  ),
  skipDuplicates: z.boolean().default(true),
  autoScore: z.boolean().default(true),
});

router.post('/import', requireAuth, async (req, res, next) => {
  try {
    const { rows, skipDuplicates, autoScore } = confirmImportSchema.parse(req.body);
    const existing = await prisma.lead.findMany({
      where: { ownerId: req.user.id },
      select: { code: true, email: true, company: true },
    });
    const existingEmails = new Set(existing.map((e) => (e.email || '').toLowerCase()).filter(Boolean));
    const existingCodes = existing.map((e) => e.code);

    const created = [];
    let skipped = 0;

    for (const row of rows) {
      const emailLower = (row.email || '').toLowerCase();
      const dupDetected = row.isDuplicate || (emailLower && existingEmails.has(emailLower));
      if ((skipDuplicates || row.skipDuplicate) && dupDetected) {
        skipped += 1;
        continue;
      }

      const code = nextCode('LD', existingCodes, 1042, 3);
      existingCodes.push(code);
      if (emailLower) existingEmails.add(emailLower);

      let score = 55;
      let priority = row.priority || 'MEDIUM';
      let category = null;
      if (autoScore) {
        const scored = await aiClient.scoreLead({
          name: row.name,
          email: row.email || undefined,
          phone: row.phone || undefined,
          company: row.company,
          source: row.source,
          industry: row.industry,
          notes: row.notes,
          dealValue: row.dealValue,
          status: row.status,
        });
        score = scored.score;
        priority = scored.priority;
        category = `${row.industry || 'Technology'} Lead`;
      }

      const lead = await prisma.lead.create({
        data: {
          code,
          name: row.name,
          email: row.email || null,
          phone: row.phone || null,
          company: row.company,
          source: row.source || 'CSV Import',
          industry: row.industry || 'Technology',
          notes: row.notes || '',
          priority,
          leadScore: score,
          dealValue: row.dealValue || 0,
          status: row.status || 'NEW',
          category,
          ownerId: req.user.id,
        },
      });
      created.push(lead);
    }

    await logActivity({
      userId: req.user.id,
      actionType: 'LEAD_IMPORTED',
      category: 'Lead',
      description: `Imported ${created.length} leads (${skipped} duplicates safely skipped)`,
      entityType: 'LeadBatch',
      entityLabel: `${created.length} imported`,
      metadata: { importedCount: created.length, skippedCount: skipped },
    });

    res.status(201).json({
      success: true,
      importedCount: created.length,
      skippedCount: skipped,
      leads: created,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const lead = await prisma.lead.findFirst({
      where: { id: req.params.id, ownerId: req.user.id },
      include: {
        followUps: { orderBy: { dueDate: 'asc' } },
        queries: { orderBy: { createdAt: 'desc' } },
        approvals: { orderBy: { createdAt: 'desc' } },
        activityLogs: { orderBy: { createdAt: 'desc' }, take: 30 },
        aiResults: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });
    if (!lead) throw new AppError('Lead not found', 404);
    res.json({ success: true, lead });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.lead.findFirst({
      where: { id: req.params.id, ownerId: req.user.id },
    });
    if (!existing) throw new AppError('Lead not found', 404);

    const data = leadUpdateSchema.parse(req.body);
    const updated = await prisma.lead.update({
      where: { id: existing.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.email !== undefined ? { email: data.email || null } : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.company !== undefined ? { company: data.company } : {}),
        ...(data.source !== undefined ? { source: data.source } : {}),
        ...(data.industry !== undefined ? { industry: data.industry } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.leadScore !== undefined ? { leadScore: data.leadScore } : {}),
        ...(data.dealValue !== undefined ? { dealValue: data.dealValue } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      },
    });

    const changedStatus = data.status && data.status !== existing.status;
    await logActivity({
      userId: req.user.id,
      actionType: 'LEAD_UPDATED',
      category: 'Lead',
      description: changedStatus
        ? `Updated ${updated.company} (${updated.code}) status from ${existing.status} to ${updated.status}`
        : `Updated details for lead ${updated.company} (${updated.code})`,
      entityType: 'Lead',
      entityId: updated.id,
      entityLabel: updated.company,
      leadId: updated.id,
    });

    res.json({ success: true, lead: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.lead.findFirst({
      where: { id: req.params.id, ownerId: req.user.id },
    });
    if (!existing) throw new AppError('Lead not found', 404);

    // Log before/after deletion while preserving audit log via SetNull
    await logActivity({
      userId: req.user.id,
      actionType: 'LEAD_DELETED',
      category: 'Lead',
      description: `Deleted lead ${existing.company} (${existing.code})`,
      entityType: 'Lead',
      entityId: existing.id,
      entityLabel: `${existing.company} (${existing.code})`,
    });

    await prisma.lead.delete({ where: { id: existing.id } });
    res.json({ success: true, deletedId: existing.id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
