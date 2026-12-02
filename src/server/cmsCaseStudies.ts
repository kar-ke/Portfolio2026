import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import {
  buildDefaultCaseStudyRecords,
  type CmsCaseStudyRecord,
  type RichCaseStudyContent,
  type RichDecisionDetail,
  type RichDesignDecision,
  type RichMetaItem,
} from '../types/caseStudies.ts';
import {
  decodeImageDataUrl,
  resolveConfinedChild,
  sanitizeMetadataText,
} from './cmsAssets.ts';
import { processUploadedImage } from './imagePipeline.ts';

interface CaseStudiesStoreFile {
  readonly version: 1;
  readonly items: CmsCaseStudyRecord[];
}

export interface CmsCaseStudiesOptions {
  readonly requireSession: (req: Request, res: Response, next: NextFunction) => void;
  readonly enforceSameOrigin: (req: Request, res: Response, next: NextFunction) => void;
  readonly projectRoot?: string;
}

export interface CmsCaseStudiesSystem {
  readonly publicRouter: Router;
  readonly cmsRouter: Router;
}

const VALID_CASE_STUDY_ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

function sanitizeMultilineText(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim();
  if (!cleaned || cleaned.length > maxLen) return null;
  return cleaned;
}

function sanitizeStringArray(
  raw: unknown,
  maxItems: number,
  maxItemLen: number,
): string[] | null {
  if (!Array.isArray(raw) || raw.length > maxItems) return null;
  const out: string[] = [];
  for (const entry of raw) {
    const cleaned = sanitizeMultilineText(entry, maxItemLen);
    if (cleaned) {
      out.push(cleaned);
    }
  }
  return out;
}

function sanitizeMetaItems(
  raw: unknown,
  maxItems: number,
  maxLabelLen = 100,
  maxValueLen = 500,
): RichMetaItem[] | null {
  if (!Array.isArray(raw) || raw.length > maxItems) return null;
  const out: RichMetaItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const rec = item as { label?: unknown; value?: unknown };
    const label = sanitizeMetadataText(rec.label, maxLabelLen);
    const value = sanitizeMultilineText(rec.value, maxValueLen);
    if (!label || !value) return null;
    out.push({ label, value });
  }
  return out;
}

function sanitizeRichDecisions(raw: unknown): RichDesignDecision[] | null {
  if (!Array.isArray(raw) || raw.length > 12) return null;
  const out: RichDesignDecision[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') return null;
    const rec = item as {
      number?: unknown;
      title?: unknown;
      placeholderLabel?: unknown;
      details?: unknown;
    };
    const number =
      sanitizeMetadataText(rec.number, 8) ?? String(i + 1).padStart(2, '0');
    const title = sanitizeMetadataText(rec.title, 220);
    const placeholderLabel =
      sanitizeMetadataText(rec.placeholderLabel, 140) ??
      `Design Decision ${i + 1} UI screens placeholder`;
    if (!title || !Array.isArray(rec.details) || rec.details.length > 10) {
      return null;
    }
    const details: RichDecisionDetail[] = [];
    for (const det of rec.details) {
      if (!det || typeof det !== 'object') return null;
      const dRec = det as { label?: unknown; text?: unknown };
      const label = sanitizeMetadataText(dRec.label, 80);
      const text = sanitizeMultilineText(dRec.text, 800);
      if (!label || !text) return null;
      details.push({ label, text });
    }
    out.push({ number, title, placeholderLabel, details });
  }
  return out;
}

function sanitizeRichContent(raw: unknown): RichCaseStudyContent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const pageTitle = sanitizeMetadataText(obj.pageTitle, 200);
  const metadata = sanitizeMetaItems(obj.metadata, 8, 60, 200);
  const summary = sanitizeMetaItems(obj.summary, 6, 60, 600);

  const ps = obj.problemStatement as Record<string, unknown> | undefined;
  const psParagraphs = ps ? sanitizeStringArray(ps.paragraphs, 10, 1200) : null;
  const psHmw = ps ? sanitizeMultilineText(ps.hmw, 400) : null;

  const ur = obj.userResearch as Record<string, unknown> | undefined;
  const urIntro = ur ? sanitizeStringArray(ur.introParagraphs, 8, 1200) : null;
  const urGoals = ur ? sanitizeStringArray(ur.goals, 12, 400) : null;
  const urQual = ur ? sanitizeStringArray(ur.qualitative, 8, 1200) : null;
  const urQuant = ur ? sanitizeStringArray(ur.quantitative, 8, 1200) : null;
  const urSurveyIntro = ur ? sanitizeMultilineText(ur.surveyInsightsIntro, 600) : null;
  const urSurveyInsights = ur ? sanitizeStringArray(ur.surveyInsights, 12, 400) : null;
  const urCompIntro = ur ? sanitizeMultilineText(ur.competitorIntro, 600) : null;
  const urCompetitors = ur ? sanitizeMetaItems(ur.competitors, 10, 120, 400) : null;
  const urCompGap = ur ? sanitizeMultilineText(ur.competitorGap, 400) : null;
  const urTakeaways = ur ? sanitizeStringArray(ur.takeaways, 16, 300) : null;

  const uxs = obj.uxSolution as Record<string, unknown> | undefined;
  const uxsParagraphs = uxs ? sanitizeStringArray(uxs.paragraphs, 8, 1200) : null;
  const uxsPillars = uxs ? sanitizeStringArray(uxs.pillars, 10, 400) : null;

  const ideation = obj.ideation as Record<string, unknown> | undefined;
  const ideationSubheading = ideation
    ? sanitizeMetadataText(ideation.subheading, 180)
    : null;
  const ideationBody = ideation ? sanitizeMultilineText(ideation.body, 1400) : null;

  const wireframes = obj.wireframes as Record<string, unknown> | undefined;
  const wireframesBody = wireframes ? sanitizeMultilineText(wireframes.body, 1400) : null;

  const ui = obj.uiDesign as Record<string, unknown> | undefined;
  const uiIntro = ui ? sanitizeMultilineText(ui.intro, 800) : null;
  const uiFlows = ui ? sanitizeMetaItems(ui.flows, 8, 80, 400) : null;
  const uiDecisions = ui ? sanitizeRichDecisions(ui.decisions) : null;

  const val = obj.validation as Record<string, unknown> | undefined;
  const valIntro = val ? sanitizeMultilineText(val.intro, 800) : null;
  const valMetrics = val ? sanitizeStringArray(val.metrics, 12, 400) : null;
  const valNextStep = val ? sanitizeMultilineText(val.nextStep, 500) : null;

  const whatsNext = sanitizeStringArray(obj.whatsNext, 12, 500);

  const cta = obj.closingCta as Record<string, unknown> | undefined;
  const ctaHeading = cta ? sanitizeMetadataText(cta.heading, 160) : null;
  const ctaBody = cta ? sanitizeMultilineText(cta.body, 400) : null;

  if (
    !pageTitle ||
    !metadata ||
    !summary ||
    !psParagraphs ||
    !psHmw ||
    !urIntro ||
    !urGoals ||
    !urQual ||
    !urQuant ||
    !urSurveyIntro ||
    !urSurveyInsights ||
    !urCompIntro ||
    !urCompetitors ||
    !urCompGap ||
    !urTakeaways ||
    !uxsParagraphs ||
    !uxsPillars ||
    !ideationSubheading ||
    !ideationBody ||
    !wireframesBody ||
    !uiIntro ||
    !uiFlows ||
    !uiDecisions ||
    !valIntro ||
    !valMetrics ||
    !valNextStep ||
    !whatsNext ||
    !ctaHeading ||
    !ctaBody
  ) {
    return null;
  }

  return {
    pageTitle,
    metadata,
    summary,
    problemStatement: {
      paragraphs: psParagraphs,
      hmw: psHmw,
    },
    userResearch: {
      introParagraphs: urIntro,
      goals: urGoals,
      qualitative: urQual,
      quantitative: urQuant,
      surveyInsightsIntro: urSurveyIntro,
      surveyInsights: urSurveyInsights,
      competitorIntro: urCompIntro,
      competitors: urCompetitors,
      competitorGap: urCompGap,
      takeaways: urTakeaways,
    },
    uxSolution: {
      paragraphs: uxsParagraphs,
      pillars: uxsPillars,
    },
    ideation: {
      subheading: ideationSubheading,
      body: ideationBody,
    },
    wireframes: {
      body: wireframesBody,
    },
    uiDesign: {
      intro: uiIntro,
      flows: uiFlows,
      decisions: uiDecisions,
    },
    validation: {
      intro: valIntro,
      metrics: valMetrics,
      nextStep: valNextStep,
    },
    whatsNext,
    closingCta: {
      heading: ctaHeading,
      body: ctaBody,
    },
  };
}

async function writeAtomicJson(filePath: string, payload: CaseStudiesStoreFile): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
  await fs.rename(tmpPath, filePath);
}

export function createCmsCaseStudiesSystem(
  options: CmsCaseStudiesOptions,
): CmsCaseStudiesSystem {
  const projectRoot = options.projectRoot ?? process.cwd();
  const storePath = path.join(projectRoot, '.data', 'cms-case-studies.json');
  const uploadDir = path.join(projectRoot, 'public', 'assets', 'aistudio');

  let cachedItems: CmsCaseStudyRecord[] | null = null;
  let cachedMtimeMs = 0;
  let writeChain: Promise<void> = Promise.resolve();

  const loadItems = async (): Promise<CmsCaseStudyRecord[]> => {
    try {
      const stat = await fs.stat(storePath);
      if (cachedItems && stat.mtimeMs === cachedMtimeMs) {
        return cachedItems;
      }
      const raw = await fs.readFile(storePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<CaseStudiesStoreFile>;
      if (Array.isArray(parsed.items)) {
        cachedItems = parsed.items;
        cachedMtimeMs = stat.mtimeMs;
        return cachedItems;
      }
    } catch {
      if (cachedItems) return cachedItems;
    }
    const seeded = buildDefaultCaseStudyRecords();
    cachedItems = seeded;
    await writeAtomicJson(storePath, { version: 1, items: seeded }).catch(() => undefined);
    cachedMtimeMs = await fs
      .stat(storePath)
      .then((s) => s.mtimeMs)
      .catch(() => 0);
    return cachedItems;
  };

  const persistItems = async (nextItems: CmsCaseStudyRecord[]): Promise<void> => {
    cachedItems = nextItems;
    writeChain = writeChain.then(async () => {
      await writeAtomicJson(storePath, { version: 1, items: nextItems });
      cachedMtimeMs = await fs
        .stat(storePath)
        .then((s) => s.mtimeMs)
        .catch(() => cachedMtimeMs);
    });
    await writeChain;
  };

  const saveUploadedImage = async (
    dataUrl: string,
    prefix: string,
    maxWidthPx: number,
  ): Promise<string | null> => {
    const buffer = decodeImageDataUrl(dataUrl);
    if (!buffer) return null;

    await fs.mkdir(uploadDir, { recursive: true });
    const processed = await processUploadedImage(buffer, {
      kind: 'standard',
      maxWidthPx,
    });
    if (processed.kind !== 'standard') return null;

    const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'cs';
    const hash = crypto
      .createHash('sha256')
      .update(processed.avif.buffer)
      .digest('hex')
      .slice(0, 8);
    const filename = `${safePrefix}_${hash}.avif`;
    const targetPath = resolveConfinedChild(uploadDir, filename);
    if (!targetPath) return null;

    await fs.writeFile(targetPath, processed.avif.buffer);
    return `/assets/aistudio/${filename}`;
  };

  // Public read-only endpoint consumed by the portfolio frontend
  const publicRouter = express.Router();
  publicRouter.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  publicRouter.get('/', async (_req, res) => {
    try {
      const items = await loadItems();
      res.json({ items });
    } catch {
      res.status(500).json({ error: 'Unable to load case studies.' });
    }
  });

  // Admin-protected CMS router
  const cmsRouter = express.Router();
  cmsRouter.use(express.json({ limit: '16mb' }));
  cmsRouter.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  cmsRouter.use(options.requireSession);

  cmsRouter.get('/', async (_req, res) => {
    try {
      const items = await loadItems();
      res.json({ items, writable: true });
    } catch {
      res.status(500).json({ error: 'Unable to load case studies.' });
    }
  });

  // Reorder case studies via drag-and-drop
  cmsRouter.patch('/reorder', options.enforceSameOrigin, async (req, res) => {
    try {
      const body = req.body as { orderedIds?: unknown };
      if (!Array.isArray(body.orderedIds)) {
        res.status(400).json({ error: 'orderedIds must be an array.' });
        return;
      }

      const items = await loadItems();
      const orderedIds = body.orderedIds.map((v) => String(v));
      const existingMap = new Map(items.map((item) => [item.id, item]));

      if (
        orderedIds.length !== items.length ||
        new Set(orderedIds).size !== items.length ||
        orderedIds.some((id) => !existingMap.has(id))
      ) {
        res.status(400).json({ error: 'orderedIds must contain every case study ID exactly once.' });
        return;
      }

      const nextItems = orderedIds.map((id) => existingMap.get(id)!);
      await persistItems(nextItems);
      res.json({ items: nextItems });
    } catch {
      res.status(500).json({ error: 'Unable to reorder case studies.' });
    }
  });

  // Edit Selected Work main card contents
  cmsRouter.patch('/:id/card', options.enforceSameOrigin, async (req, res) => {
    const id = String(req.params.id ?? '');
    if (!VALID_CASE_STUDY_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid case study identifier.' });
      return;
    }

    try {
      const items = await loadItems();
      const index = items.findIndex((item) => item.id === id);
      if (index === -1) {
        res.status(404).json({ error: 'Case study not found.' });
        return;
      }

      const body = req.body as {
        displayName?: unknown;
        company?: unknown;
        title?: unknown;
        summary?: unknown;
        ctaLabel?: unknown;
        thumbnailAlt?: unknown;
        thumbnailDataUrl?: unknown;
        iconDataUrl?: unknown;
        clearIcon?: unknown;
      };

      const displayName = sanitizeMetadataText(body.displayName, 80);
      const company = sanitizeMetadataText(body.company, 80);
      const title = sanitizeMetadataText(body.title, 180);
      const summary = sanitizeMultilineText(body.summary, 650);
      const ctaLabel = sanitizeMetadataText(body.ctaLabel, 48);
      const thumbnailAlt = sanitizeMetadataText(body.thumbnailAlt, 240);

      if (!displayName || !company || !title || !summary || !ctaLabel || !thumbnailAlt) {
        res.status(400).json({
          error: 'App name, eyebrow, title, description, CTA label, and thumbnail alt text are required.',
        });
        return;
      }

      const current = items[index];
      let nextThumbnailSrc = current.thumbnailSrc;
      let nextIconSrc = current.iconSrc;

      if (typeof body.thumbnailDataUrl === 'string' && body.thumbnailDataUrl.trim().length > 0) {
        const savedThumb = await saveUploadedImage(
          body.thumbnailDataUrl,
          `${id}_thumb`,
          1400,
        );
        if (!savedThumb) {
          res.status(400).json({
            error: 'Invalid thumbnail image. Use PNG, JPG, WebP, or AVIF up to 10 MB.',
          });
          return;
        }
        nextThumbnailSrc = savedThumb;
      }

      if (body.clearIcon === true) {
        nextIconSrc = undefined;
      } else if (typeof body.iconDataUrl === 'string' && body.iconDataUrl.trim().length > 0) {
        const savedIcon = await saveUploadedImage(body.iconDataUrl, `${id}_icon`, 256);
        if (!savedIcon) {
          res.status(400).json({
            error: 'Invalid app icon image. Use PNG, JPG, WebP, or AVIF up to 10 MB.',
          });
          return;
        }
        nextIconSrc = savedIcon;
      }

      const updated: CmsCaseStudyRecord = {
        ...current,
        displayName,
        company: company.toUpperCase(),
        title,
        summary,
        ctaLabel,
        thumbnailAlt,
        thumbnailSrc: nextThumbnailSrc,
        iconSrc: nextIconSrc,
        lastUpdated: new Date().toISOString(),
      };

      const nextItems = items.map((entry, idx) => (idx === index ? updated : entry));
      await persistItems(nextItems);
      res.json({ item: updated, items: nextItems });
    } catch {
      res.status(500).json({ error: 'Unable to update case study card.' });
    }
  });

  // Edit full case study page content
  cmsRouter.patch('/:id/content', options.enforceSameOrigin, async (req, res) => {
    const id = String(req.params.id ?? '');
    if (!VALID_CASE_STUDY_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid case study identifier.' });
      return;
    }

    try {
      const items = await loadItems();
      const index = items.findIndex((item) => item.id === id);
      if (index === -1) {
        res.status(404).json({ error: 'Case study not found.' });
        return;
      }

      const body = req.body as {
        eyebrow?: unknown;
        subtitle?: unknown;
        role?: unknown;
        timeline?: unknown;
        team?: unknown;
        highlightBadge?: unknown;
        summary?: unknown;
        deliverables?: unknown;
        caseStudyPoints?: unknown;
        richContent?: unknown;
      };

      const eyebrow = sanitizeMetadataText(body.eyebrow, 120);
      const subtitle = sanitizeMultilineText(body.subtitle, 400);
      const role = sanitizeMetadataText(body.role, 120);
      const timeline = sanitizeMetadataText(body.timeline, 80);
      const team = sanitizeMetadataText(body.team, 140);
      const highlightBadge = sanitizeMetadataText(body.highlightBadge, 160);
      const summary = sanitizeMultilineText(body.summary, 1000);
      const deliverables = sanitizeStringArray(body.deliverables, 12, 80);
      const caseStudyPoints = sanitizeStringArray(body.caseStudyPoints, 12, 600);

      if (
        !eyebrow ||
        !subtitle ||
        !role ||
        !timeline ||
        !team ||
        !highlightBadge ||
        !summary ||
        !deliverables ||
        !caseStudyPoints
      ) {
        res.status(400).json({
          error: 'Please fill in all required case study content fields.',
        });
        return;
      }

      const current = items[index];
      let nextRichContent = current.richContent;
      if (body.richContent !== undefined) {
        const sanitizedRich = sanitizeRichContent(body.richContent);
        if (!sanitizedRich) {
          res.status(400).json({
            error: 'Rich case study sections contain missing or invalid fields.',
          });
          return;
        }
        nextRichContent = sanitizedRich;
      }

      const updated: CmsCaseStudyRecord = {
        ...current,
        eyebrow,
        subtitle,
        role,
        timeline,
        team,
        highlightBadge,
        summary,
        deliverables,
        caseStudyPoints,
        richContent: nextRichContent,
        lastUpdated: new Date().toISOString(),
      };

      const nextItems = items.map((entry, idx) => (idx === index ? updated : entry));
      await persistItems(nextItems);
      res.json({ item: updated, items: nextItems });
    } catch {
      res.status(500).json({ error: 'Unable to update case study content.' });
    }
  });

  // Delete a case study
  cmsRouter.delete('/:id', options.enforceSameOrigin, async (req, res) => {
    const id = String(req.params.id ?? '');
    if (!VALID_CASE_STUDY_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid case study identifier.' });
      return;
    }

    try {
      const items = await loadItems();
      const exists = items.some((item) => item.id === id);
      if (!exists) {
        res.status(404).json({ error: 'Case study not found.' });
        return;
      }

      const nextItems = items.filter((item) => item.id !== id);
      await persistItems(nextItems);
      res.json({ deleted: true, id, items: nextItems });
    } catch {
      res.status(500).json({ error: 'Unable to delete case study.' });
    }
  });

  return { publicRouter, cmsRouter };
}
