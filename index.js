/** Host half: one authenticated note route backed by a file in the DSH home. */
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const inject = ['connection']

/** Authenticated exact Fetch route, served through DSH's shared `/api` channel. */
const NOTE_ROUTE = '/api/sidebar-notes/note'
/** Keep a scratchpad bounded; the Client mirrors this value. */
const MAX_NOTE_BYTES = 256 * 1024

function notesDirectory() {
  const configured = typeof process.env.DSH_HOME === 'string' ? process.env.DSH_HOME.trim() : ''
  return join(configured !== '' ? configured : join(homedir(), '.dsh'), 'sidebar-notes')
}

function emptyNote() {
  return { version: 1, text: '', updatedAt: null }
}

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

/**
 * Register the sidebar-note route.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  const directory = notesDirectory()
  const file = join(directory, 'note.json')
  /** Serialize complete writes so two quick saves can never land out of order. */
  let chain = Promise.resolve()

  function enqueue(task) {
    const result = chain.then(task, task)
    chain = result.then(() => undefined, () => undefined)
    return result
  }

  async function readNote() {
    await chain
    try {
      const raw = await readFile(file, 'utf8')
      const parsed = JSON.parse(raw)
      if (parsed === null || typeof parsed !== 'object' || typeof parsed.text !== 'string') {
        throw new Error('sidebar-notes: stored note has an invalid shape')
      }
      return {
        version: 1,
        text: parsed.text,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      }
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'ENOENT') return emptyNote()
      throw error
    }
  }

  function saveNote(text) {
    return enqueue(async () => {
      await mkdir(directory, { recursive: true, mode: 0o700 })
      const record = { version: 1, text, updatedAt: new Date().toISOString() }
      const temporary = join(
        directory,
        `.note.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`,
      )
      try {
        await writeFile(temporary, `${JSON.stringify(record, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
        await rename(temporary, file)
      } catch (error) {
        await rm(temporary, { force: true }).catch(() => {})
        throw error
      }
      return record
    })
  }

  async function handle(request) {
    try {
      if (request.method === 'GET') return json(await readNote())

      if (request.method === 'POST') {
        const contentType = (request.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase()
        if (contentType !== 'application/json') return json({ error: 'content-type' }, 415)

        let body
        try {
          body = await request.json()
        } catch {
          return json({ error: 'invalid-json' }, 400)
        }
        if (body === null || typeof body !== 'object' || Array.isArray(body) || typeof body.text !== 'string') {
          return json({ error: 'invalid-body' }, 400)
        }
        if (Buffer.byteLength(body.text, 'utf8') > MAX_NOTE_BYTES) {
          return json({ error: 'too-long' }, 413)
        }
        return json(await saveNote(body.text))
      }

      return json({ error: 'method-not-allowed' }, 405)
    } catch (error) {
      ctx.logger?.error?.('sidebar-notes: request failed', error)
      return json({ error: 'internal' }, 500)
    }
  }

  ctx.effect(
    () => ctx.connection.fetch.register({
      path: NOTE_ROUTE,
      methods: ['GET', 'POST'],
      requestBody: 'buffered',
      fetch: handle,
    }),
    'sidebar-notes: note route',
  )
}
