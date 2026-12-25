import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildRawMessage } from './gmail'

function decode(raw: string): string {
  return Buffer.from(raw, 'base64url').toString('utf8')
}

test('buildRawMessage writes To, an encoded Subject and a base64 UTF-8 body', () => {
  const message = decode(buildRawMessage({ to: 'hr@example.com', subject: 'Application – Niño', body: 'Hello\nThanks' }))
  const [headers, body] = message.split('\r\n\r\n')
  assert.match(headers, /^To: hr@example\.com\r\n/)
  const subject = headers.match(/Subject: =\?UTF-8\?B\?([^?]+)\?=/)
  assert.ok(subject)
  assert.equal(Buffer.from(subject[1], 'base64').toString('utf8'), 'Application – Niño')
  assert.equal(Buffer.from(body.replace(/\r\n/g, ''), 'base64').toString('utf8'), 'Hello\r\nThanks')
})

test('buildRawMessage keeps line breaks in the recipient or subject from adding headers', () => {
  const message = decode(
    buildRawMessage({ to: 'hr@example.com\r\nBcc: everyone@example.com', subject: 'Hi\nBcc: x@example.com', body: 'Body' })
  )
  const headers = message.split('\r\n\r\n')[0].split('\r\n')
  assert.equal(headers.filter((line) => line.startsWith('Bcc:')).length, 0)
  assert.equal(headers.filter((line) => line.startsWith('To:')).length, 1)
})
