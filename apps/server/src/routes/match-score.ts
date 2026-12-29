import { Router } from 'express'
import { JOB_FACTS_SELECT } from '../lib/preference-fit'
import { prisma } from '../lib/prisma'
import { scoreJobForUser } from '../lib/score-job'
import { requireAuth } from '../middleware/authenticate'

export const matchScoreRouter = Router()

// Used by the browser extension's overlay, which sends the signed-in user's Supabase JWT. The
// user comes from the verified token only, so nobody can read another user's score.
matchScoreRouter.get('/:jobId', requireAuth, async (req, res) => {
  // Express types a param as string | string[] once middleware sits before the handler.
  const jobId = String(req.params.jobId)
  const userId = res.locals.userId as string
  const job = await prisma.job.findFirst({
    where: { id: jobId, deleted: false },
    select: { id: true, ...JOB_FACTS_SELECT, savedBy: { where: { userId, deleted: false }, select: { id: true } } }
  })
  if (!job) {
    res.status(404).json({ error: `Unknown jobId ${jobId}` })
    return
  }

  const { savedBy, ...scorable } = job
  const score = await scoreJobForUser(userId, scorable)
  if (!score) {
    res.status(409).json({ error: 'This job cannot be scored yet' })
    return
  }
  res.json({ ...score, saved: savedBy.length > 0 })
})
