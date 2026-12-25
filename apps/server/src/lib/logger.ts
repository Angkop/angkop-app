import pino from 'pino'

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  // Errors are logged as `{ error }` throughout; without this pino prints them as `{}`, since an
  // Error's message and stack aren't enumerable. `err` is pino's own default key.
  serializers: { error: pino.stdSerializers.err, err: pino.stdSerializers.err },
  transport: {
    target: 'pino-pretty',
    options: { colorize: true }
  }
})
