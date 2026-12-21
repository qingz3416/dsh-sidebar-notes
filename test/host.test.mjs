import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../index.js'

const home = await mkdtemp(join(tmpdir(), 'dsh-sidebar-notes-'))
process.env.DSH_HOME = home

let route
const ctx = {
  logger: { error() {} },
  effect(callback) {
    callback()
  },
  connection: {
    fetch: {
      register(candidate) {
        route = candidate
        return async () => {}
      },
    },
  },
}

apply(ctx)
assert.ok(route, 'route was registered')
assert.equal(route.path, '/api/sidebar-notes/note')
assert.deepEqual(route.methods, ['GET', 'POST'])
assert.equal(route.requestBody, 'buffered')

async function call(method, body, contentType = 'application/json') {
  const headers = {}
  if (body !== undefined) headers['content-type'] = contentType
  return route.fetch(new Request('http://127.0.0.1/api/sidebar-notes/note', {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  }))
}

try {
  let response = await call('GET')
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { version: 1, text: '', updatedAt: null })

  response = await call('POST', { text: '第一行\n第二行 🌿' })
  assert.equal(response.status, 200)
  const saved = await response.json()
  assert.equal(saved.text, '第一行\n第二行 🌿')
  assert.equal(saved.version, 1)
  assert.match(saved.updatedAt, /^\d{4}-\d{2}-\d{2}T/)

  response = await call('GET')
  assert.deepEqual(await response.json(), saved)

  const stored = JSON.parse(await readFile(join(home, 'sidebar-notes', 'note.json'), 'utf8'))
  assert.deepEqual(stored, saved)
  assert.deepEqual(await readdir(join(home, 'sidebar-notes')), ['note.json'])

  response = await call('POST', { text: '顺序一' })
  const first = response.json()
  response = await call('POST', { text: '顺序二' })
  const second = response.json()
  assert.equal((await first).text, '顺序一')
  assert.equal((await second).text, '顺序二')
  response = await call('GET')
  assert.equal((await response.json()).text, '顺序二')

  response = await call('POST', { text: 'x' }, 'text/plain')
  assert.equal(response.status, 415)
  response = await call('POST', '{broken', 'application/json')
  assert.equal(response.status, 400)
  response = await call('POST', { nope: true })
  assert.equal(response.status, 400)
  response = await call('POST', { text: 'x'.repeat(256 * 1024 + 1) })
  assert.equal(response.status, 413)
  response = await call('GET')
  assert.equal((await response.json()).text, '顺序二')

  route = undefined
  const secondCtx = {
    ...ctx,
    connection: {
      fetch: {
        register(candidate) {
          route = candidate
          return async () => {}
        },
      },
    },
  }
  apply(secondCtx)
  response = await call('GET')
  assert.equal((await response.json()).text, '顺序二')

  console.log('host route tests passed')
} finally {
  await rm(home, { recursive: true, force: true })
}
