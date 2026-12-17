import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Op } from 'sequelize';
import { requireRole } from '../middleware/auth.js';
import logger from '../middleware/errorHandler.js';

const createArticleSchema = z.object({
  title: z.string().min(1).max(300),
  content: z.string().min(1),
  category: z.string().min(1).max(100).default('General'),
  tags: z.array(z.string()).default([]),
  keywords: z.array(z.string()).default([]),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
});

const updateArticleSchema = z.object({
  title: z.string().min(1).max(300).optional(),
  content: z.string().min(1).optional(),
  category: z.string().min(1).max(100).optional(),
  tags: z.array(z.string()).optional(),
  keywords: z.array(z.string()).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
});

export function createKnowledgeRouter(models: any) {
  const router = Router();

  // GET /api/knowledge — list articles (filter by category, tag, search)
  router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { category, tag, search, status, page = 1, limit = 20 } = (req.query as any);
      const where: any = {};

      // Default: hide archived articles unless explicitly requested
      if (status) {
        where.status = status;
      } else {
        where.status = { [Op.ne]: 'archived' };
      }

      if (category) where.category = category;

      if (tag) {
        where.tags = { [Op.contains]: [tag] };
      }

      if (search) {
        const like = `%${search}%`;
        where[Op.or] = [
          { title: { [Op.iLike]: like } },
          { content: { [Op.iLike]: like } },
          { keywords: { [Op.contains]: [search.toLowerCase()] } },
        ];
      }

      const offset = (Math.max(1, +page) - 1) * Math.min(100, +limit);
      const { rows, count } = await models.KnowledgeArticle.findAndCountAll({
        where,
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

  // GET /api/knowledge/search?q= — full-text search across title+content+keywords
  router.get('/search', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { q } = (req.query as any);
      if (!q || !String(q).trim()) {
        return res.json({ results: [] });
      }

      const like = `%${q}%`;
      const results = await models.KnowledgeArticle.findAll({
        where: {
          status: 'published',
          [Op.or]: [
            { title: { [Op.iLike]: like } },
            { content: { [Op.iLike]: like } },
            { keywords: { [Op.contains]: [String(q).toLowerCase()] } },
          ],
        },
        order: [['updatedAt', 'DESC']],
        limit: 20,
      });

      res.json({ results });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/knowledge/:id — single article
  router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const article = await models.KnowledgeArticle.findByPk((req.params as any).id);
      if (!article) return res.status(404).json({ error: 'Article not found' });

      // Increment view count
      await article.increment('viewCount');

      res.json(article);
    } catch (err) {
      next(err);
    }
  });

  // POST /api/knowledge — create (admin/supervisor only)
  router.post('/', requireRole('admin', 'supervisor'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data: any = createArticleSchema.parse(req.body);
      data.authorId = (req as any).user.id;

      const article = await models.KnowledgeArticle.create(data);
      logger.info({ articleId: article.id, title: data.title }, 'Knowledge article created');
      res.status(201).json(article);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ error: err.issues });
      next(err);
    }
  });

  // PATCH /api/knowledge/:id — update
  router.patch('/:id', requireRole('admin', 'supervisor'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = updateArticleSchema.parse(req.body);
      const article = await models.KnowledgeArticle.findByPk((req.params as any).id);
      if (!article) return res.status(404).json({ error: 'Article not found' });

      await article.update(data);
      res.json(article);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ error: err.issues });
      next(err);
    }
  });

  // DELETE /api/knowledge/:id — soft delete (set status=archived)
  router.delete('/:id', requireRole('admin', 'supervisor'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const article = await models.KnowledgeArticle.findByPk((req.params as any).id);
      if (!article) return res.status(404).json({ error: 'Article not found' });

      await article.update({ status: 'archived' });
      logger.info({ articleId: article.id }, 'Knowledge article archived');
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
