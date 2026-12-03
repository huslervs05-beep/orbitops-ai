const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const env = require('./config/env');
const { errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const leadsRoutes = require('./routes/leads');
const followUpsRoutes = require('./routes/followups');
const queriesRoutes = require('./routes/queries');
const approvalsRoutes = require('./routes/approvals');
const reportsRoutes = require('./routes/reports');
const activityRoutes = require('./routes/activity');
const notificationsRoutes = require('./routes/notifications');
const aiRoutes = require('./routes/ai');
const searchRoutes = require('./routes/search');

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = env.corsOrigin
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
if (process.env.VERCEL_URL) {
  allowedOrigins.push(`https://${process.env.VERCEL_URL}`);
}
if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  allowedOrigins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
}

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many authentication attempts. Please try again shortly.' },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

app.get('/api/health', (req, res) => {
  res.json({ success: true, service: 'orbitops-backend', status: 'ok' });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/dashboard', apiLimiter, dashboardRoutes);
app.use('/api/leads', apiLimiter, leadsRoutes);
app.use('/api/followups', apiLimiter, followUpsRoutes);
app.use('/api/queries', apiLimiter, queriesRoutes);
app.use('/api/approvals', apiLimiter, approvalsRoutes);
app.use('/api/reports', apiLimiter, reportsRoutes);
app.use('/api/activity', apiLimiter, activityRoutes);
app.use('/api/notifications', apiLimiter, notificationsRoutes);
app.use('/api/ai', apiLimiter, aiRoutes);
app.use('/api/search', apiLimiter, searchRoutes);

app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, error: 'API endpoint not found' });
});

app.use(errorHandler);

module.exports = app;
