import 'dotenv/config';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { readFileSync } from 'node:fs';
import { createServer as createHttpsServer } from 'node:https';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { connectDatabase } from './config/db.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { requireHttps } from './middleware/requireHttps.js';
import accountRoutes from './routes/accountRoutes.js';
import atmRoutes from './routes/atmRoutes.js';
import authRoutes from './routes/authRoutes.js';
import cardRoutes from './routes/cardRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import { migrateLegacyCardNumbers } from './services/cardManagementService.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
  throw new Error('JWT_SECRET must be configured with at least 24 characters.');
}

const isProduction = process.env.NODE_ENV === 'production';
const tlsCertificatePath = process.env.TLS_CERT_PATH?.trim();
const tlsPrivateKeyPath = process.env.TLS_KEY_PATH?.trim();
if (Boolean(tlsCertificatePath) !== Boolean(tlsPrivateKeyPath)) {
  throw new Error('TLS_CERT_PATH and TLS_KEY_PATH must be configured together.');
}

const configuredProxyHops = process.env.TRUST_PROXY_HOPS?.trim();
if (configuredProxyHops && !/^\d+$/.test(configuredProxyHops)) {
  throw new Error('TRUST_PROXY_HOPS must be a non-negative integer.');
}
const trustProxyHops = configuredProxyHops ? Number(configuredProxyHops) : 0;
const hasDirectTls = Boolean(tlsCertificatePath && tlsPrivateKeyPath);
if (isProduction && !hasDirectTls && trustProxyHops < 1) {
  throw new Error('Production requires TLS_CERT_PATH/TLS_KEY_PATH or TRUST_PROXY_HOPS for a trusted TLS-terminating proxy.');
}
const useDirectTls = isProduction && hasDirectTls;

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', trustProxyHops);
app.use(helmet({ hsts: isProduction ? { maxAge: 31_536_000 } : false }));
app.use(requireHttps);
const allowedFrontendOrigins = new Set([
  ...(process.env.FRONTEND_ORIGIN || '').split(','),
  ...(process.env.FRONTEND_ORIGINS || '').split(','),
  ...(process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173'])
].map((origin) => origin.trim()).filter(Boolean));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedFrontendOrigins.has(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error('The request origin is not allowed by CORS.'));
  },
  credentials: true
}));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use('/api/auth/register', rateLimit({ windowMs: 15 * 60_000, limit: 10 }));
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60_000, limit: 30 }));
app.use('/api/atm/verify-card', rateLimit({ windowMs: 15 * 60_000, limit: 30 }));
app.use('/api/atm/authenticate', rateLimit({ windowMs: 15 * 60_000, limit: 30 }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/cards', cardRoutes);
app.use('/api/account', accountRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/atm', atmRoutes);
app.use(notFound);
app.use(errorHandler);

const server = useDirectTls
  ? createHttpsServer({
    cert: readFileSync(tlsCertificatePath),
    key: readFileSync(tlsPrivateKeyPath)
  }, app)
  : app;
const PORT = Number(process.env.PORT) || 4000;
await connectDatabase();
const migratedCards = await migrateLegacyCardNumbers();
if (migratedCards > 0) console.log(`Migrated ${migratedCards} legacy card number(s) to keyed digests.`);
server.listen(PORT, () => {
  console.log('Server is started');
  console.log(`${useDirectTls ? 'HTTPS' : 'HTTP'} server running on port ${PORT}`);
});
