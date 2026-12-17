import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Op } from 'sequelize';
import logger from '../middleware/errorHandler.js';
import { generateAgentAssistSuggestions } from '../services/llm.js';

export function createAgentAssistRouter(models: any) {
  const router = Router();

  // POST /api/agent-assist/suggest — real-time AI suggestions for agents
  router.post('/suggest', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({
        transcript: z.string().min(1),
        context: z.record(z.string(), z.any()).optional(),
      });
      const { transcript, context } = schema.parse(req.body);

      const result = await generateAgentAssistSuggestions({ transcript, context });

      // Also search KB articles by keywords found in the transcript
      let kbArticles: any[] = [];
      if (models.KnowledgeArticle) {
        try {
          // Extract keywords from the transcript (simple: split on whitespace, filter short words)
          const words = transcript
            .toLowerCase()
            .split(/\s+/)
            .filter((w: string) => w.length > 4)
            .slice(-50); // last 50 significant words

          // Search for articles matching any keyword in title, content, or keywords array
          const like = words.slice(0, 10).map((w: string) => ({ [Op.iLike]: `%${w}%` }));
          const keywordContains = words.slice(0, 10).map((w: string) => ({ [Op.contains]: [w] }));

          if (like.length > 0) {
            const articles = await models.KnowledgeArticle.findAll({
              where: {
                status: 'published',
                [Op.or]: [
                  { title: { [Op.or]: like } },
                  { content: { [Op.or]: like } },
                  { keywords: { [Op.or]: keywordContains } },
                ],
              },
              order: [['updatedAt', 'DESC']],
              limit: 5,
              attributes: ['id', 'title', 'category', 'tags', 'keywords', 'content', 'viewCount'],
            });
            kbArticles = articles;
          }
        } catch (err: any) {
          logger.warn({ err: err.message }, 'KB article search in agent-assist failed');
        }
      }

      res.json({ ...result, kbArticles });
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ error: err.issues });
      next(err);
    }
  });

  // GET /api/agent-assist/caller/:phoneNumber — lookup caller info for agent panel
  router.get('/caller/:phoneNumber', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { phoneNumber } = (req.params as any);
      if (!phoneNumber) return res.status(400).json({ error: 'phoneNumber is required' });

      // Find contact by phone number
      const contact = models.Contact
        ? await models.Contact.findOne({ where: { phoneNumber } })
        : null;

      if (!contact) {
        return res.json({ found: false, phoneNumber });
      }

      // Get recent call history for this contact
      const recentCalls = await models.Call.findAll({
        where: { from: phoneNumber },
        order: [['startedAt', 'DESC']],
        limit: 5,
        include: [
          { model: models.CaseNote, as: 'caseNote', required: false },
          ...(models.Disposition ? [{ model: models.Disposition, as: 'disposition', required: false }] : []),
        ],
      });

      res.json({
        found: true,
        contact,
        recentCalls,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
