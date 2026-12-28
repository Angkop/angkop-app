import { Router } from 'express'
import { prisma } from '../lib/prisma'
import { scoreJobForUser } from '../lib/score-job'
import { requireAuth } from '../middleware/authenticate'

export const matchScoreRouter = Router()

// Used by the browser extension's overlay, which sends the signed-in user's Supabase JWT. The
// user comes from the verified token only, so nobody can read another user's score.
matchScoreRouter.get('/:jobId', requireAuth, async (req, res) => {
  // Express types a param as string | string[] once middleware sits before the handler.
  const jobId = String(req.params.jobId)
  const job = await prisma.job.findFirst({ where: { id: jobId, deleted: false } })
  if (!job) {
    res.status(404).json({ error: `Unknown jobId ${jobId}` })
    return
  }

  res.json(await scoreJobForUser(res.locals.userId as string, job.id, async () => job.embedding))
})
