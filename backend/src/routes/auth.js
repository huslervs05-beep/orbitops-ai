const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const prisma = require('../config/prisma');
const env = require('../config/env');
const { requireAuth } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { logActivity } = require('../services/activityService');

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
  companyName: z.string().trim().max(120).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const settingsSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  companyName: z.string().trim().max(120).optional().nullable(),
  n8nWebhookUrl: z
    .string()
    .trim()
    .refine((v) => !v || /^https?:\/\//i.test(v), 'Webhook URL must start with http:// or https://')
    .optional()
    .nullable(),
  autoScoreLeads: z.boolean().optional(),
});

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function sanitizeUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    companyName: user.companyName,
    n8nWebhookUrl: user.n8nWebhookUrl,
    autoScoreLeads: user.autoScoreLeads,
    createdAt: user.createdAt,
  };
}

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new AppError('An account with this email already exists', 409);
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        email: data.email,
        name: data.name,
        passwordHash,
        companyName: data.companyName || `${data.name}'s Workspace`,
      },
    });

    await logActivity({
      userId: user.id,
      actionType: 'USER_REGISTER',
      category: 'Auth',
      description: `Registered operator account ${user.email}`,
      entityType: 'User',
      entityId: user.id,
      entityLabel: user.email,
    });

    const token = signToken(user);
    res.status(201).json({ success: true, token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user) {
      throw new AppError('Invalid email or password', 401);
    }

    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password', 401);
    }

    await logActivity({
      userId: user.id,
      actionType: 'USER_LOGIN',
      category: 'Auth',
      description: `Operator ${user.email} signed in`,
      entityType: 'User',
      entityId: user.id,
      entityLabel: user.email,
    });

    const token = signToken(user);
    res.json({ success: true, token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ success: true, user: req.user });
});

router.get('/team', requireAuth, async (req, res, next) => {
  try {
    const members = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, members });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', requireAuth, async (req, res, next) => {
  try {
    const data = settingsSchema.parse(req.body);
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.companyName !== undefined ? { companyName: data.companyName } : {}),
        ...(data.n8nWebhookUrl !== undefined ? { n8nWebhookUrl: data.n8nWebhookUrl || null } : {}),
        ...(data.autoScoreLeads !== undefined ? { autoScoreLeads: data.autoScoreLeads } : {}),
      },
    });

    await logActivity({
      userId: req.user.id,
      actionType: 'SETTINGS_UPDATED',
      category: 'Settings',
      description: 'Updated workspace & integration preferences',
      entityType: 'User',
      entityId: req.user.id,
      entityLabel: updated.email,
    });

    res.json({ success: true, user: sanitizeUser(updated) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
