import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalogThumbnail, youtubeThumbnail } from './course-thumbnail'

const THUMBNAIL = 'https://i.ytimg.com/vi/KjY94sAKLlw/mqdefault.jpg'

test('every form of YouTube video link gives its thumbnail', () => {
  for (const url of [
    'https://www.youtube.com/watch?v=KjY94sAKLlw',
    'https://youtube.com/watch?v=KjY94sAKLlw&list=abc',
    'https://m.youtube.com/watch?v=KjY94sAKLlw',
    'https://youtu.be/KjY94sAKLlw?t=10',
    'https://www.youtube.com/embed/KjY94sAKLlw',
    'https://www.youtube.com/live/KjY94sAKLlw?feature=shared'
  ]) {
    assert.equal(youtubeThumbnail(url), THUMBNAIL, url)
  }
})

test('playlists, channels and other sites have no YouTube thumbnail', () => {
  for (const url of [
    'https://www.youtube.com/playlist?list=PLabc',
    'https://www.youtube.com/@freecodecamp',
    'https://notyoutube.com/watch?v=KjY94sAKLlw',
    'https://www.youtube.com/watch?v=../../bad',
    'not a url'
  ]) {
    assert.equal(youtubeThumbnail(url), null, url)
  }
})

test('a catalog image is kept only on the allowed https host', () => {
  const image = 'https://learn.microsoft.com/icon.svg'
  assert.equal(catalogThumbnail(image, 'learn.microsoft.com'), image)
  assert.equal(catalogThumbnail('http://learn.microsoft.com/icon.svg', 'learn.microsoft.com'), null)
  assert.equal(catalogThumbnail('https://example.com/icon.svg', 'learn.microsoft.com'), null)
  assert.equal(catalogThumbnail(null, 'learn.microsoft.com'), null)
})
