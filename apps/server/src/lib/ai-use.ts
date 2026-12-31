import { createAiQuota, parseEmailList } from './ai-quota'
import { prisma } from './prisma'
import { redis } from './redis'

const USES_PER_USER_PER_DAY = Number(process.env.AI_USES_PER_USER_PER_DAY || 3)
const UNLIMITED_EMAILS = parseEmailList(process.env.AI_UNLIMITED_EMAILS)

// Wrap every Gemini-backed request in withAiUse, after any check for a stored result.
export const { withAiUse, getAiUsage } = createAiQuota({
  limit: USES_PER_USER_PER_DAY,
  isUnlimited: async (userId) => {
    if (UNLIMITED_EMAILS.size === 0) return false
    const user = await prisma.user.findFirst({ where: { id: userId, deleted: false }, select: { email: true } })
    return user !== null && UNLIMITED_EMAILS.has(user.email.toLowerCase())
  },
  increment: async (key, ttlSeconds) => {
    const used = await redis.incr(key)
    await redis.expire(key, ttlSeconds)
    return used
  },
  decrement: async (key) => {
    await redis.decr(key)
  },
  read: async (key) => Number((await redis.get(key)) ?? 0)
})
