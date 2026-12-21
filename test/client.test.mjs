import assert from 'node:assert/strict'

let definition
function eventBus() {
  const listeners = new Map()
  return {
    addEventListener(type, listener) {
      const bucket = listeners.get(type) ?? new Set()
      bucket.add(listener)
      listeners.set(type, bucket)
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener)
    },
    dispatch(type, event = {}) {
      for (const listener of [...(listeners.get(type) ?? [])]) listener(event)
    },
  }
}
globalThis.window = {
  __ModuleLoader__: {
    load(candidate) {
      definition = candidate
    },
  },
  ...eventBus(),
}
const styleNodes = []
const documentBus = eventBus()
globalThis.document = {
  ...documentBus,
  baseURI: 'http://127.0.0.1:6000/',
  visibilityState: 'visible',
  createElement() {
    return { dataset: {}, textContent: '', remove() {} }
  },
  head: {
    appendChild(node) {
      styleNodes.push(node)
    },
  },
}

await import('../client.js')
assert.equal(definition.id, 'dsh-sidebar-notes')

let hookCursor = 0
let hookMemory = []
const React = {
  createElement(type, props, ...children) {
    return {
      type,
      props: {
        ...(props ?? {}),
        children: children.length === 0 ? undefined : children.length === 1 ? children[0] : children,
      },
    }
  },
  useCallback(fn) {
    hookCursor += 1
    return fn
  },
  useEffect(fn) {
    hookCursor += 1
    hookMemory[hookCursor - 1] = fn
  },
  useRef(value) {
    const index = hookCursor++
    if (!(index in hookMemory)) hookMemory[index] = { current: value }
    return hookMemory[index]
  },
  useState(value) {
    const index = hookCursor++
    if (!(index in hookMemory)) hookMemory[index] = value
    return [hookMemory[index], next => {
      hookMemory[index] = typeof next === 'function' ? next(hookMemory[index]) : next
    }]
  },
  useSyncExternalStore(_subscribe, getSnapshot) {
    hookCursor += 1
    return getSnapshot()
  },
}

let saved = ''
let saveCalls = 0
let failLoad = false
let failSave = false
let saveDelay = 5
const postRequests = []
globalThis.fetch = async (url, init = {}) => {
  assert.equal(url, 'http://127.0.0.1:6000/api/sidebar-notes/note')
  if ((init.method ?? 'GET') === 'GET') {
    if (failLoad) return Response.json({ error: 'internal' }, { status: 500 })
    return Response.json({ version: 1, text: saved, updatedAt: null })
  }
  saveCalls += 1
  const payload = JSON.parse(init.body)
  postRequests.push({ text: payload.text, keepalive: init.keepalive === true, bodyBytes: Buffer.byteLength(init.body) })
  const shouldFail = failSave
  await new Promise(resolve => setTimeout(resolve, saveDelay))
  if (shouldFail) return Response.json({ error: 'internal' }, { status: 500 })
  saved = payload.text
  return Response.json({ version: 1, text: saved, updatedAt: new Date().toISOString() })
}

let mainOptions
let mainComponent
let panelOptions
let panelComponent
const patch = definition.factory(() => React)
assert.deepEqual(patch.inject, ['slots', 'locale'])

patch.apply({
  effect(callback) {
    return callback()
  },
  locale: {
    register() {
      return () => {}
    },
    bind() {
      return key => key
    },
  },
  slots: {
    inject(_name, callback) {
      return callback()
    },
    register(options, component) {
      if (options.name === 'main') {
        mainOptions = options
        mainComponent = component
        assert.equal(options.key, 'sidebar-notes')
      } else if (options.name === 'sidebar.panellist') {
        panelOptions = options
        panelComponent = component
      }
      return () => {}
    },
  },
})

assert.equal(panelOptions.id, 'sidebar-notes')
assert.equal(panelOptions.order, 20)
assert.equal(typeof panelComponent, 'function')
assert.equal(styleNodes.length, 1)
assert.match(styleNodes[0].textContent, /\.dsn-editor/)

const store = mainOptions.inject().store
assert.ok(store)

async function waitFor(predicate, label) {
  const deadline = Date.now() + 2500
  while (Date.now() < deadline) {
    if (predicate()) return
    await new Promise(resolve => setTimeout(resolve, 15))
  }
  throw new Error(`timed out waiting for: ${label}`)
}

try {
  await waitFor(() => store.getSnapshot().phase === 'ready', 'initial load')
  assert.equal(store.getSnapshot().text, '')
  assert.equal(store.getSnapshot().status, 'idle')

  store.setText('第一行\n第二行')
  assert.equal(store.getSnapshot().status, 'saving')
  assert.equal(saveCalls, 0, 'save is debounced')
  await waitFor(() => store.getSnapshot().status === 'saved', 'first save')
  assert.equal(saved, '第一行\n第二行')
  assert.equal(saveCalls, 1)

  store.setText('a')
  store.setText('ab')
  store.setText('abc')
  await waitFor(() => store.getSnapshot().status === 'saved' && saved === 'abc', 'latest debounced save')
  assert.equal(store.getSnapshot().text, 'abc')
  assert.equal(saveCalls, 2, 'rapid typing collapses into one save')

  failSave = true
  store.setText('retry me')
  await waitFor(() => store.getSnapshot().status === 'error', 'save failure')
  failSave = false
  store.retrySave()
  await waitFor(() => store.getSnapshot().status === 'saved' && saved === 'retry me', 'save retry')

  const callsBeforeTooLong = saveCalls
  store.setText('你'.repeat(Math.floor((256 * 1024) / 3) + 1))
  assert.equal(store.getSnapshot().status, 'too-long')
  await new Promise(resolve => setTimeout(resolve, 520))
  assert.equal(saveCalls, callsBeforeTooLong, 'too-long text is not posted')
  assert.equal(saved, 'retry me')

  store.setText('saved after too long')
  await waitFor(() => store.getSnapshot().status === 'saved' && saved === 'saved after too long', 'recover after too long')

  failLoad = true
  await store.load()
  assert.equal(store.getSnapshot().phase, 'error')
  failLoad = false
  await store.load()
  assert.equal(store.getSnapshot().phase, 'ready')
  assert.equal(store.getSnapshot().text, 'saved after too long')
  assert.equal(store.getSnapshot().status, 'saved')

  function renderPage() {
    hookCursor = 0
    const tree = mainComponent({ t: key => key, store })
    for (const hook of hookMemory) {
      if (typeof hook === 'function') hook()
    }
    return tree
  }

  function textOf(node) {
    if (node === null || node === undefined || typeof node === 'boolean') return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(textOf).join('')
    return textOf(node.props?.children)
  }

  function find(node, predicate) {
    if (node === null || node === undefined || typeof node !== 'object') return undefined
    if (Array.isArray(node)) {
      for (const child of node) {
        const hit = find(child, predicate)
        if (hit !== undefined) return hit
      }
      return undefined
    }
    if (predicate(node)) return node
    return find(node.props?.children, predicate)
  }

  let tree = renderPage()
  assert.equal(textOf(tree).includes('title'), true)
  assert.equal(find(tree, node => node.props?.className === 'dsn-title').type, 'h1')
  let editor = find(tree, node => node.type === 'textarea')
  assert.ok(editor)
  assert.equal(editor.props.value, 'saved after too long')
  assert.equal(find(tree, node => node.props?.className === 'dsn-save').props['data-status'], 'saved')
  assert.equal(find(tree, node => node.type === 'button' && node.props.disabled !== true).props.onClick instanceof Function, true)

  editor.props.onChange({ target: { value: 'typed in rendered page' } })
  await waitFor(() => store.getSnapshot().status === 'saved' && saved === 'typed in rendered page', 'save from rendered handler')
  tree = renderPage()
  editor = find(tree, node => node.type === 'textarea')
  assert.equal(editor.props.value, 'typed in rendered page')
  assert.match(textOf(tree), /\/ 256 KB/)

  failLoad = true
  await store.load()
  tree = renderPage()
  assert.match(textOf(tree), /loadError/)
  assert.match(textOf(tree), /loadErrorHint/)
  assert.ok(find(tree, node => node.type === 'button' && textOf(node) === 'retry'))
  failLoad = false
  await store.load()
  assert.equal(store.getSnapshot().phase, 'ready')

  // An in-flight save that fails after the user reverted to the saved text
  // must reconcile back to "saved" instead of staying on "saving" forever.
  // A flushNow() in between must not leave an untracked write behind.
  const savedBeforeRevert = store.getSnapshot().savedText
  saveDelay = 80
  failSave = true
  const callsBeforeRevert = saveCalls
  store.setText('will fail in flight')
  await waitFor(() => saveCalls === callsBeforeRevert + 1, 'failing save starts')
  store.setText('newer text while saving')
  store.flushNow()
  store.setText(savedBeforeRevert)
  assert.equal(store.getSnapshot().status, 'saving')
  await waitFor(() => store.getSnapshot().status === 'saved', 'reverted in-flight failure reconciles')
  assert.equal(store.getSnapshot().text, savedBeforeRevert)
  assert.equal(store.getSnapshot().error, null)
  assert.equal(saved, savedBeforeRevert)
  await new Promise(resolve => setTimeout(resolve, 150))
  assert.equal(saveCalls, callsBeforeRevert + 1, 'no untracked write follows the failed request')
  assert.equal(saved, savedBeforeRevert)
  failSave = false
  saveDelay = 5

  // Keepalive is decided by the actual JSON body, including JSON escaping.
  store.setText('a small keepalive request')
  await waitFor(() => store.getSnapshot().status === 'saved', 'small save before keepalive check')
  assert.equal(postRequests.at(-1).keepalive, true)
  const quoteHeavy = '"'.repeat(60 * 1024)
  store.setText(quoteHeavy)
  await waitFor(
    () => store.getSnapshot().status === 'saved' && saved === quoteHeavy,
    'quote-heavy save',
  )
  const quoteRequest = postRequests.at(-1)
  assert.ok(quoteRequest.bodyBytes > 64 * 1024, 'escaped JSON body exceeds the keepalive budget')
  assert.equal(quoteRequest.keepalive, false)
  store.setText('small again')
  await waitFor(() => store.getSnapshot().status === 'saved' && saved === 'small again', 'small again save')

  // Leaving the page skips the debounce and sends the latest text.
  let callsBeforeLeave = saveCalls
  store.setText('flush on pagehide')
  assert.equal(saveCalls, callsBeforeLeave, 'still inside the debounce before pagehide')
  globalThis.window.dispatch('pagehide')
  assert.equal(saveCalls, callsBeforeLeave + 1, 'pagehide flushes immediately')
  await waitFor(() => saved === 'flush on pagehide' && store.getSnapshot().status === 'saved', 'pagehide save')

  callsBeforeLeave = saveCalls
  globalThis.document.visibilityState = 'hidden'
  store.setText('flush when hidden')
  assert.equal(saveCalls, callsBeforeLeave)
  globalThis.document.dispatch('visibilitychange')
  assert.equal(saveCalls, callsBeforeLeave + 1, 'hidden visibility flushes immediately')
  await waitFor(() => saved === 'flush when hidden' && store.getSnapshot().status === 'saved', 'visibility save')
  globalThis.document.visibilityState = 'visible'

  store.setText('leave prompt pending')
  const leaveEvent = {
    prevented: false,
    returnValue: undefined,
    preventDefault() {
      this.prevented = true
    },
  }
  globalThis.window.dispatch('beforeunload', leaveEvent)
  assert.equal(leaveEvent.prevented, true)
  assert.equal(leaveEvent.returnValue, '')
  await waitFor(() => saved === 'leave prompt pending' && store.getSnapshot().status === 'saved', 'beforeunload save')

  // Disposal (plugin reload/unload) flushes a debounce that has not fired yet.
  const callsBeforeDispose = saveCalls
  store.setText('pending at dispose')
  assert.equal(saveCalls, callsBeforeDispose)
  store.dispose()
  assert.equal(saveCalls, callsBeforeDispose + 1, 'dispose flushes immediately')
  await waitFor(() => saved === 'pending at dispose', 'dispose save')

  console.log('client store tests passed')
} finally {
  store.dispose()
}
