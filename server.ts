import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Security Headers Middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  // Security Headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  // Content Security Policy (allows Vite HMR in dev)
  const csp = process.env.NODE_ENV !== 'production'
    ? "default-src 'self' 'unsafe-inline' ws:; script-src 'self' 'unsafe-inline' 'unsafe-eval' data:;"
    : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none';"
  ;
  res.setHeader('Content-Security-Policy', csp);
  next();
});

app.use(express.json({ limit: '2mb' }));

// Observability and Telemetry State
const serverStartTime = Date.now();
const serverMetrics = {
  totalRequests: 0,
  aiRequests: 0,
  aiFallbacks: 0,
  errorCount: 0,
  rateLimitHits: 0,
};

// In-Memory Sliding Window Rate Limiting for Abuse Protection
// In‑memory rate limiting is retained for local development only.
// Production should rely on Firebase native protection (Firestore/Function quotas).
if (process.env.NODE_ENV !== 'production') {
  interface RateLimitBucket { count: number; resetAt: number; }
  const rateLimitStore = new Map<string, RateLimitBucket>();
  function createRateLimiter(limit = 60, windowMs = 60000, isAi = false) {
    return (req: Request, res: Response, next: NextFunction) => {
      const ip = req.ip || req.headers['x-forwarded-for'] || 'client-ip';
      const key = `${isAi ? 'ai:' : 'api:'}${ip}`;
      const now = Date.now();
      let bucket = rateLimitStore.get(key);
      if (!bucket || now > bucket.resetAt) {
        bucket = { count: 0, resetAt: now + windowMs };
        rateLimitStore.set(key, bucket);
      }
      bucket.count++;
      if (bucket.count > limit) {
        serverMetrics.rateLimitHits++;
        res.setHeader('Retry-After', Math.ceil((bucket.resetAt - now) / 1000));
        return res.status(429).json({
          success: false,
          error: 'Too many requests. Please slow down.',
          retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
        });
      }
      next();
    };
  }
  // Apply general API rate limiter (dev only)
  app.use('/api', createRateLimiter(120, 60000, false));
  // Apply stricter rate limiter to AI endpoints (dev only)
  app.use('/api/ai', createRateLimiter(30, 60000, true));
}


// Lazy-initialized Gemini AI client
// Gemini client is now served via Firebase Cloud Functions.
// The server retains a placeholder for local development if needed.
let aiClient: GoogleGenAI | null = null;
function getAi(): GoogleGenAI | null {
  // In production, the API key is stored securely in Functions and not exposed here.
  // Returning null forces fallback behavior for client-side routes.
  return null;
}

// Request counter middleware
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  serverMetrics.totalRequests++;
  next();
});

// 1. Health Check & Telemetry Metrics
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor((Date.now() - serverStartTime) / 1000),
    aiConfigured: !!getAi(),
    environment: process.env.NODE_ENV || 'development',
  });
});

app.get('/api/metrics', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor((Date.now() - serverStartTime) / 1000),
    metrics: serverMetrics,
    memoryUsage: process.memoryUsage(),
  });
});

// 2. Third-Party Integration & SIS / ERP Data Exchange Contract
app.get('/api/integration/export-schema', (req: Request, res: Response) => {
  res.json({
    system: 'SkillBridge SIH26044 Ecosystem',
    version: '1.0.0',
    supportedEntities: [
      'STUDENTS',
      'OPPORTUNITIES',
      'APPLICATIONS',
      'ASSESSMENT_RESULTS',
      'PUBLIC_PASSPORTS',
      'PLACEMENTS',
      'FACULTY_COLLABORATIONS',
    ],
    verificationStandard: 'SkillBridge 3-Tier Proof Ledger (SELF_DECLARED, ASSESSED, VERIFIED)',
    exportFormats: ['JSON', 'CSV_SUMMARY'],
  });
});

// 3. AI Endpoint: Skill Gap Guidance (Non-Authoritative Advisory Only)
// NOTE: Gemini AI endpoints are now provided via Firebase Cloud Functions.
// This route is retained for local development fallback only.
app.post('/api/ai/skill-gap-guidance', (req: Request, res: Response) => {
  res.status(501).json({ success: false, error: 'Gemini endpoint moved to Cloud Functions. Use deployed function URL.' });
});

// 4. AI Endpoint: Industry Job Description & Skill Requirements Architect
// Gemini job description endpoint migrated to Cloud Functions.
app.post('/api/ai/generate-job-description', (req: Request, res: Response) => {
  res.status(501).json({ success: false, error: 'Gemini endpoint moved to Cloud Functions. Use deployed function URL.' });
});

// 5. AI Endpoint: Candidate Recruiter Synthesis
// Gemini candidate summary endpoint migrated to Cloud Functions.
app.post('/api/ai/candidate-summary', (req: Request, res: Response) => {
  res.status(501).json({ success: false, error: 'Gemini endpoint moved to Cloud Functions. Use deployed function URL.' });
});

// Match Explanation endpoint moved to Cloud Functions.
app.post('/api/ai/match-explanation', (req: Request, res: Response) => {
  res.status(501).json({ success: false, error: 'Gemini endpoint moved to Cloud Functions. Use deployed function URL.' });
});

// 6. Assessment API: Get published assessments (answer keys stripped)
app.get('/api/assessments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { SkillBridgeStorage } = await import('./src/services/storageService');
    const demoAssessments = SkillBridgeStorage.getAssessments();
    const { stripAnswerKeys } = await import('./src/lib/assessmentEngine');
    const published = demoAssessments.filter((a) => a.status === 'PUBLISHED');
    const sanitized = published.map(stripAnswerKeys);
    res.json({ success: true, assessments: sanitized });
  } catch (err: any) {
    next(err);
  }
});

// 7. Assessment API: Get single published assessment (answer keys stripped)
app.get('/api/assessments/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { SkillBridgeStorage } = await import('./src/services/storageService');
    const demoAssessments = SkillBridgeStorage.getAssessments();
    const { stripAnswerKeys } = await import('./src/lib/assessmentEngine');
    const target = demoAssessments.find((a) => a.id === req.params.id && a.status === 'PUBLISHED');
    if (!target) {
      return res.status(404).json({ success: false, error: 'Published assessment not found' });
    }
    res.json({ success: true, assessment: stripAnswerKeys(target) });
  } catch (err: any) {
    next(err);
  }
});

// 8. Assessment API: Submit assessment answers with server-authoritative scoring
app.post('/api/assessments/submit', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { assessmentId, answers, studentId, studentName } = req.body;
    if (!assessmentId) {
      return res.status(400).json({ success: false, error: 'assessmentId is required' });
    }
    if (!studentId) {
      return res.status(401).json({ success: false, error: 'studentId is required' });
    }

    const { SkillBridgeStorage } = await import('./src/services/storageService');
    const demoAssessments = SkillBridgeStorage.getAssessments();
    const { evaluateAssessment } = await import('./src/lib/assessmentEngine');

    const target = demoAssessments.find((a) => a.id === assessmentId);
    if (!target) {
      return res.status(404).json({ success: false, error: 'Assessment not found' });
    }
    if (target.status !== 'PUBLISHED') {
      return res.status(400).json({ success: false, error: 'Cannot submit answers for non-published assessment' });
    }

    const result = evaluateAssessment(target, answers || [], studentId, studentName);
    res.json({ success: true, result });
  } catch (err: any) {
    next(err);
  }
});

// 9. Passport API: Get Public Sanitized Passport
app.get('/api/passport/:studentId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { studentId } = req.params;
    const { PassportService } = await import('./src/services/passportService');
    const passport = await PassportService.getPublicPassport(studentId);
    if (!passport) {
      return res.status(404).json({
        success: false,
        error: 'Passport not found or is set to private by the student.',
      });
    }
    res.json({ success: true, passport });
  } catch (err: any) {
    next(err);
  }
});

// 10. Passport API: Publish or update visibility
app.post('/api/passport/publish', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { studentId, isPublic } = req.body;
    if (!studentId) {
      return res.status(400).json({ success: false, error: 'studentId is required' });
    }
    const { PassportService } = await import('./src/services/passportService');
    const passport = await PassportService.publishPublicPassport(
      studentId,
      isPublic !== undefined ? Boolean(isPublic) : true
    );
    res.json({ success: true, passport });
  } catch (err: any) {
    next(err);
  }
});

// 11. Projects API: Get student projects
app.get('/api/projects/:studentId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { studentId } = req.params;
    const { PassportService } = await import('./src/services/passportService');
    const projects = await PassportService.getStudentProjects(studentId);
    res.json({ success: true, projects });
  } catch (err: any) {
    next(err);
  }
});

// Centralized Error Handling Middleware
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  serverMetrics.errorCount++;
  console.error('[API Server Error]:', err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal Server Error',
    code: err.code || 'INTERNAL_ERROR',
    timestamp: new Date().toISOString(),
  });
});

// Vite & Static file serving setup
async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SkillBridge server running on http://0.0.0.0:${PORT}`);
  });
}

start();
