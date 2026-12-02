import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createCmsAuthSystem } from './src/server/cmsAuth.ts';
import { createCmsAssetsRouter } from './src/server/cmsAssets.ts';
import { createAnalyticsSystem } from './src/server/cmsAnalytics.ts';
import { createCmsCaseStudiesSystem } from './src/server/cmsCaseStudies.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Baseline browser security headers (compatible with fonts, media, and preview iframes)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Single-admin CMS Authentication, Website Analytics, Case Studies & Protected Code-Asset Management API
  const cmsAuth = createCmsAuthSystem();
  const analytics = createAnalyticsSystem({
    requireSession: cmsAuth.requireSession,
  });
  const caseStudies = createCmsCaseStudiesSystem({
    requireSession: cmsAuth.requireSession,
    enforceSameOrigin: cmsAuth.enforceSameOrigin,
  });
  app.use('/api/analytics', analytics.publicRouter);
  app.use('/api/case-studies', caseStudies.publicRouter);
  app.use('/api/cms/auth', cmsAuth.router);
  app.use('/api/cms/analytics', analytics.cmsRouter);
  app.use('/api/cms/case-studies', caseStudies.cmsRouter);
  app.use(
    '/api/cms/assets',
    createCmsAssetsRouter({
      requireSession: cmsAuth.requireSession,
      enforceSameOrigin: cmsAuth.enforceSameOrigin,
    }),
  );

  // Clean JSON error response for malformed API payloads instead of raw HTML stack traces
  app.use(
    (
      err: Error & { status?: number; type?: string },
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (req.path.startsWith('/api/')) {
        if (err.type === 'entity.parse.failed' || err.status === 400) {
          res.status(400).json({ error: 'Invalid JSON request body.' });
          return;
        }
        res.status(err.status ?? 500).json({ error: 'Internal server error.' });
        return;
      }
      next(err);
    },
  );

  if (!IS_PROD) {
    const publicDir = path.resolve(process.cwd(), 'public');
    app.use('/assets', (req, res, next) => {
      const cleanRel = decodeURIComponent(req.path).replace(/^\/+/, '');
      const fullPath = path.resolve(publicDir, 'assets', cleanRel);
      const assetsRoot = path.resolve(publicDir, 'assets');
      if (
        !fullPath.startsWith(`${assetsRoot}${path.sep}`) ||
        !fs.existsSync(fullPath) ||
        fs.statSync(fullPath).isDirectory()
      ) {
        res.status(404).end();
        return;
      }
      next();
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');

    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}optimized${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (path.basename(filePath) === 'sw-media.js') {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      }),
    );

    // SPA fallback for client routes (/cms, /workflow, /work/:id, /); never serve HTML for missing /api or /assets files
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/assets/')) {
        next();
        return;
      }
      if (fs.existsSync(indexHtmlPath)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexHtmlPath);
        return;
      }
      res.status(404).send('Build output not found.');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
