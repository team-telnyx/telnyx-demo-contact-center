import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Op } from 'sequelize';
import { requireRole } from '../middleware/auth.js';
import logger from '../middleware/errorHandler.js';

const formCreateSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  sections: z.array(z.object({
    name: z.string().min(1).max(200),
    weight: z.number().min(0).max(100).default(0),
    criteria: z.array(z.object({
      label: z.string().min(1).max(300),
      maxScore: z.number().min(1).max(100),
      description: z.string().optional(),
    })).default([]),
  })).default([]),
  passThreshold: z.number().min(0).max(100).default(70),
  isActive: z.boolean().default(true),
});

const formUpdateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  sections: z.array(z.object({
    name: z.string().min(1).max(200),
    weight: z.number().min(0).max(100),
    criteria: z.array(z.object({
      label: z.string().min(1).max(300),
      maxScore: z.number().min(1).max(100),
      description: z.string().optional(),
    })),
  })).optional(),
  passThreshold: z.number().min(0).max(100).optional(),
  isActive: z.boolean().optional(),
});

const evaluationCreateSchema = z.object({
  formId: z.string().uuid(),
  agentId: z.string().uuid(),
  callId: z.string().uuid().optional(),
  scores: z.record(z.string(), z.any()),
  notes: z.string().optional(),
  status: z.enum(['draft', 'submitted', 'reviewed']).default('draft'),
});

const evaluationUpdateSchema = z.object({
  scores: z.record(z.string(), z.any()).optional(),
  notes: z.string().optional(),
  status: z.enum(['draft', 'submitted', 'reviewed']).optional(),
});

/**
 * Calculate the overall weighted score from an evaluation's scores.
 * scores is a JSON object: { [sectionName]: { [criteriaLabel]: number } }
 * The form's sections define weights and maxScore per criteria.
 */
function calculateOverallScore(form: any, scores: Record<string, any>): number {
  if (!form?.sections || !Array.isArray(form.sections)) return 0;

  let totalWeight = 0;
  let weightedSum = 0;

  for (const section of form.sections) {
    const sectionWeight = section.weight || 0;
    const sectionScores = scores[section.name] || {};
    let sectionMaxPossible = 0;
    let sectionAchieved = 0;

    for (const criterion of section.criteria || []) {
      const max = criterion.maxScore || 0;
      const achieved = sectionScores[criterion.label] ?? 0;
      sectionMaxPossible += max;
      sectionAchieved += Math.min(achieved, max);
    }

    if (sectionMaxPossible > 0) {
      const sectionPct = (sectionAchieved / sectionMaxPossible) * 100;
      weightedSum += sectionPct * sectionWeight;
      totalWeight += sectionWeight;
    }
  }

  if (totalWeight === 0) {
    // Fallback: equal weights
    let totalPct = 0;
    let sectionCount = 0;
    for (const section of form.sections) {
      const sectionScores = scores[section.name] || {};
      let sectionMax = 0;
      let sectionAchieved = 0;
      for (const criterion of section.criteria || []) {
        const max = criterion.maxScore || 0;
        const achieved = sectionScores[criterion.label] ?? 0;
        sectionMax += max;
        sectionAchieved += Math.min(achieved, max);
      }
      if (sectionMax > 0) {
        totalPct += (sectionAchieved / sectionMax) * 100;
        sectionCount++;
      }
    }
    return sectionCount > 0 ? Math.round(totalPct / sectionCount) : 0;
  }

  return Math.round(weightedSum / totalWeight);
}

export function createQmRouter(models: any) {
  const router = Router();

  // ═══ FORMS ════════════════════════════════════════════════════

  // GET /api/qm/forms — list forms
  router.get('/forms', requireRole('admin', 'supervisor'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { isActive } = (req.query as any);
      const where: any = {};
      if (isActive != null) where.isActive = isActive === 'true';

      const forms = await models.QmForm.findAll({
        where,
        order: [['createdAt', 'DESC']],
      });
      res.json(forms);
    } catch (err) {
      next(err);
    }
  });

  // GET /api/qm/forms/:id — single form
  router.get('/forms/:id', requireRole('admin', 'supervisor'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const form = await models.QmForm.findByPk((req.params as any).id);
      if (!form) return res.status(404).json({ error: 'Form not found' });
      res.json(form);
    } catch (err) {
      next(err);
    }
  });

  // POST /api/qm/forms — create form (admin/supervisor)
  router.post('/forms', requireRole('admin', 'supervisor'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = formCreateSchema.parse(req.body);
      const form = await models.QmForm.create(data);
      logger.info({ formId: form.id, name: data.name }, 'QM form created');
      res.status(201).json(form);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ error: err.issues });
      next(err);
    }
  });

  // PATCH /api/qm/forms/:id — update form
  router.patch('/forms/:id', requireRole('admin', 'supervisor'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = formUpdateSchema.parse(req.body);
      const form = await models.QmForm.findByPk((req.params as any).id);
      if (!form) return res.status(404).json({ error: 'Form not found' });

      await form.update(data);
      res.json(form);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ error: err.issues });
      next(err);
    }
  });

  // DELETE /api/qm/forms/:id — soft delete (isActive=false)
  router.delete('/forms/:id', requireRole('admin', 'supervisor'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const form = await models.QmForm.findByPk((req.params as any).id);
      if (!form) return res.status(404).json({ error: 'Form not found' });

      await form.update({ isActive: false });
      logger.info({ formId: form.id }, 'QM form deactivated');
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // ═══ EVALUATIONS ══════════════════════════════════════════════

  // GET /api/qm/evaluations — list evaluations (filter by agentId, formId, dateRange)
  router.get('/evaluations', requireRole('admin', 'supervisor'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { agentId, formId, status, fromDate, toDate, page = 1, limit = 20 } = (req.query as any);
      const where: any = {};
      if (agentId) where.agentId = agentId;
      if (formId) where.formId = formId;
      if (status) where.status = status;
      if (fromDate || toDate) {
        where.createdAt = {};
        if (fromDate) where.createdAt[Op.gte] = new Date(fromDate);
        if (toDate) where.createdAt[Op.lte] = new Date(toDate);
      }

      const offset = (Math.max(1, +page) - 1) * Math.min(100, +limit);
      const { rows, count } = await models.QmEvaluation.findAndCountAll({
        where,
        include: [
          { model: models.QmForm, as: 'form', attributes: ['id', 'name', 'passThreshold', 'sections'] },
          { model: models.Agent, as: 'agent', include: [{ model: models.User, as: 'user', attributes: ['id', 'username', 'displayName'] }] },
          { model: models.User, as: 'evaluator', attributes: ['id', 'username', 'displayName'] },
        ],
        order: [['createdAt', 'DESC']],
        limit: Math.min(100, +limit),
        offset,
      });

      res.json({
        rows,
        total: count,
        page: +page,
        totalPages: Math.ceil(count / Math.min(100, +limit)),
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/qm/evaluations/:id — single evaluation with scores
  router.get('/evaluations/:id', requireRole('admin', 'supervisor'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const evaluation = await models.QmEvaluation.findByPk((req.params as any).id, {
        include: [
          { model: models.QmForm, as: 'form' },
          { model: models.Agent, as: 'agent', include: [{ model: models.User, as: 'user', attributes: ['id', 'username', 'displayName'] }] },
          { model: models.User, as: 'evaluator', attributes: ['id', 'username', 'displayName'] },
        ],
      });
      if (!evaluation) return res.status(404).json({ error: 'Evaluation not found' });
      res.json(evaluation);
    } catch (err) {
      next(err);
    }
  });

  // POST /api/qm/evaluations — create evaluation
  router.post('/evaluations', requireRole('admin', 'supervisor'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data: any = evaluationCreateSchema.parse(req.body);
      data.evaluatorId = (req as any).user.id;

      // Calculate overall score from form + scores
      const form = await models.QmForm.findByPk(data.formId);
      if (!form) return res.status(404).json({ error: 'Form not found' });

      data.overallScore = calculateOverallScore(form, data.scores);
      data.passed = data.overallScore >= form.passThreshold;

      if (data.status === 'submitted') {
        data.submittedAt = new Date();
      }

      const evaluation = await models.QmEvaluation.create(data);
      const fresh = await models.QmEvaluation.findByPk(evaluation.id, {
        include: [
          { model: models.QmForm, as: 'form', attributes: ['id', 'name', 'passThreshold', 'sections'] },
          { model: models.Agent, as: 'agent', include: [{ model: models.User, as: 'user', attributes: ['id', 'username', 'displayName'] }] },
          { model: models.User, as: 'evaluator', attributes: ['id', 'username', 'displayName'] },
        ],
      });

      logger.info({ evaluationId: evaluation.id, agentId: data.agentId, overallScore: data.overallScore }, 'QM evaluation created');
      res.status(201).json(fresh);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ error: err.issues });
      next(err);
    }
  });

  // PATCH /api/qm/evaluations/:id — update evaluation
  router.patch('/evaluations/:id', requireRole('admin', 'supervisor'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = evaluationUpdateSchema.parse(req.body);
      const evaluation = await models.QmEvaluation.findByPk((req.params as any).id);
      if (!evaluation) return res.status(404).json({ error: 'Evaluation not found' });

      // Recalculate score if scores changed
      if (data.scores) {
        const form = await models.QmForm.findByPk(evaluation.formId);
        if (form) {
          evaluation.overallScore = calculateOverallScore(form, data.scores);
          evaluation.passed = evaluation.overallScore >= form.passThreshold;
        }
      }

      if (data.status === 'submitted' && !evaluation.submittedAt) {
        evaluation.submittedAt = new Date();
      }
      if (data.status === 'reviewed' && !evaluation.reviewedAt) {
        evaluation.reviewedAt = new Date();
      }

      await evaluation.update(data);
      const fresh = await models.QmEvaluation.findByPk(evaluation.id, {
        include: [
          { model: models.QmForm, as: 'form', attributes: ['id', 'name', 'passThreshold', 'sections'] },
          { model: models.Agent, as: 'agent', include: [{ model: models.User, as: 'user', attributes: ['id', 'username', 'displayName'] }] },
          { model: models.User, as: 'evaluator', attributes: ['id', 'username', 'displayName'] },
        ],
      });

      res.json(fresh);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ error: err.issues });
      next(err);
    }
  });

  return router;
}
