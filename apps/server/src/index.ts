import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { ApolloServer } from '@apollo/server'
import { GraphQLError } from 'graphql'
import { expressMiddleware } from '@as-integrations/express5'
import { typeDefs } from './graphql/schema'
import { resolvers, type GraphQLContext } from './graphql/resolvers'
import { verifySupabaseToken } from './middleware/authenticate'
import { externalJobsRouter } from './routes/external-jobs'
import { matchScoreRouter } from './routes/match-score'
import { jobsRouter } from './routes/jobs'
import { resumeRouter } from './routes/resume'
import { logger } from './lib/logger'
import { prisma } from './lib/prisma'
import { primeJobEmbeddings } from './lib/job-embeddings'

const PORT = Number(process.env.PORT ?? 4000)

// Every GraphQL request re-upserts the signed-in user, which only ever needs to happen
// once - after the first request from a given user, their email/name in Supabase won't
// change mid-process. A process restart just re-upserts once more, which is harmless.
const upsertedUserIds = new Set<string>()

// A 401 rather than Apollo's default 500, so the web app can tell an expired session (refresh it and
// try again) from a server failure.
function unauthenticated(message: string): GraphQLError {
  return new GraphQLError(message, { extensions: { code: 'UNAUTHENTICATED', http: { status: 401 } } })
}

async function main() {
  const app = express()
  // On Angkop's own listing pages the extension's fetch() calls carry the dashboard's origin. On
  // external job sites its service worker makes the calls, and host_permissions exempts those
  // from CORS. So one allowed origin covers both, and no external site is ever allowed here.
  // maxAge lets the browser cache the OPTIONS preflight (Chrome's default is 5s) - without it,
  // nearly every GraphQL POST pays a second round trip first, which hurts most on a slow link.
  app.use(cors({ origin: process.env.WEB_URL, maxAge: 60 * 60 * 24 }))
  app.use(express.json())

  app.get('/health', (_req, res) => res.json({ status: 'ok' }))
  app.use('/api/match-score', matchScoreRouter)
  app.use('/api/external-jobs', externalJobsRouter)
  app.use('/api/jobs', jobsRouter)
  app.use('/api/resume', resumeRouter)

  const apolloServer = new ApolloServer<GraphQLContext>({ typeDefs, resolvers })
  await apolloServer.start()

  app.use(
    '/graphql',
    expressMiddleware(apolloServer, {
      context: async ({ req }) => {
        const header = req.headers.authorization
        if (!header?.startsWith('Bearer ')) {
          throw unauthenticated('Missing bearer token — sign in with Google first')
        }
        const { userId, email, name } = await verifySupabaseToken(header.slice('Bearer '.length)).catch(() => {
          throw unauthenticated('Invalid or expired session')
        })

        // First request after a real Google sign-in — mirrors the upsert pattern already
        // used in prisma/seed.ts, since User.id has no default and must be supplied.
        if (!upsertedUserIds.has(userId)) {
          await prisma.user.upsert({
            where: { id: userId },
            update: { email, name },
            create: { id: userId, email, name }
          })
          upsertedUserIds.add(userId)
        }

        return { userId }
      }
    })
  )

  const server = app.listen(PORT, () => {
    logger.info(`Express API listening on http://localhost:${PORT}`)
    logger.info(`GraphQL endpoint at http://localhost:${PORT}/graphql`)
  })

  // Loaded in the background so the first feed after a restart does not have to; if it fails, that
  // feed loads them itself.
  primeJobEmbeddings().catch((error) =>
    logger.warn({ error }, 'Could not preload job embeddings, the first feed will load them')
  )

  // Without this, a second `pnpm dev` instance started by accident fails to bind the
  // port but can sit around alive anyway, still able to open its own DB connections —
  // exactly what happened the night this got added. Fail loud and immediate instead.
  server.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      logger.fatal(`Port ${PORT} is already in use — is another apps/server instance already running?`)
    } else {
      logger.fatal({ error }, 'Server failed to start')
    }
    process.exit(1)
  })
}

// Without this, killing the process (tsx watch's restart-on-save, Ctrl+C, a deploy
// redeploy) leaves Prisma's connections open until the DB's pooler notices the socket
// died on its own — against Supabase's session-mode pooler (small client cap) that can
// starve the next process of a connection slot. Releasing them here is immediate instead.
async function shutdown() {
  await prisma.$disconnect()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

main().catch((error) => {
  logger.error({ error }, 'Failed to start server')
  process.exit(1)
})
