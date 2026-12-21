window.__ModuleLoader__.load({
  id: 'dsh-sidebar-notes',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState, useSyncExternalStore } = React

    const PANEL_ID = 'sidebar-notes'
    const NS = 'sidebarNotes'
    const NOTE_ROUTE = 'api/sidebar-notes/note'
    const MAX_NOTE_BYTES = 256 * 1024

    const zh = {
      panel: '便签',
      title: '随手记一页',
      subtitle: '想到什么就先写在这里：未成形的念头、临时待办，或下一轮想接着说的话。内容会自动保存到当前 DSH 数据目录。',
      sheetLabel: '便签编辑区',
      editorLabel: '便签正文',
      placeholder: '从这里开始写……内容会自动保存。',
      copy: '复制全文',
      copied: '已复制',
      copyFailed: '复制失败',
      copyAnnouncement: '便签全文已复制到剪贴板。',
      copyFailedAnnouncement: '复制失败，请手动选择文本复制。',
      loading: '正在打开便签……',
      loadError: '没有读到便签内容',
      loadErrorHint: '可能是 DSH 后台暂时没有回应，也可能便签文件暂时无法读取。再试一次看看。',
      retry: '重试',
      retrySave: '重试保存',
      saveError: '这次修改没有保存成功。确认 DSH 仍在运行后再试一次。',
      tooLongError: '便签超过了 256 KB 上限，未保存。请精简一些内容。',
      statusIdle: '空白便签',
      statusSaving: '正在保存…',
      statusSaved: '已保存',
      statusError: '保存失败',
      statusTooLong: '超出长度上限',
      countUnit: ' 字',
    }

    const en = {
      panel: 'Notes',
      title: 'Jot it down',
      subtitle: 'A place for half-formed ideas, quick to-dos, or a thought to pick up next time. Changes save automatically to the DSH data directory.',
      sheetLabel: 'Note editor',
      editorLabel: 'Note text',
      placeholder: 'Start writing… It saves automatically.',
      copy: 'Copy text',
      copied: 'Copied',
      copyFailed: 'Copy failed',
      copyAnnouncement: 'Full note copied to the clipboard.',
      copyFailedAnnouncement: 'Couldn’t copy. Select the text and copy it manually.',
      loading: 'Opening your note…',
      loadError: 'Couldn’t open your note',
      loadErrorHint: 'DSH may not have answered yet, or the note file may be unreadable. Try again in a moment.',
      retry: 'Try again',
      retrySave: 'Try saving again',
      saveError: 'Your latest change didn’t save. Make sure DSH is still running, then try again.',
      tooLongError: 'This note is over the 256 KB limit and wasn’t saved. Trim it down a little.',
      statusIdle: 'Blank note',
      statusSaving: 'Saving…',
      statusSaved: 'Saved',
      statusError: 'Not saved',
      statusTooLong: 'Too long',
      countUnit: ' characters',
    }

    const STYLES = `
.dsn-page {
  box-sizing: border-box;
  height: 100%;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: clamp(24px, 4vw, 44px) clamp(20px, 4vw, 48px) 32px;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-base);
}
html[data-platform='darwin'] .dsn-page {
  padding-top: calc(var(--dsh-frame-top-clearance, 48px) + 24px);
}
.dsn-shell {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  gap: 22px;
  width: 100%;
  max-width: 860px;
  min-width: 0;
}
.dsn-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}
.dsn-heading {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  min-width: 0;
}
.dsn-mark {
  flex: 0 0 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin-top: 2px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-brand-primary);
}
.dsn-title {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: clamp(24px, 2.5vw, 30px);
  font-weight: 650;
  line-height: 1.25;
  letter-spacing: -0.025em;
  text-wrap: balance;
}
.dsn-subtitle {
  max-width: 610px;
  margin: 8px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 14px;
  line-height: 1.65;
  text-wrap: pretty;
}
.dsn-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 2px;
}
.dsn-button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 34px;
  padding: 0 13px;
  box-sizing: border-box;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
@media (hover: hover) {
  .dsn-button:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}
.dsn-button:active:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-active);
}
.dsn-button:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.dsn-button:disabled {
  opacity: 0.42;
  cursor: default;
}
.dsn-button[data-state='copied'] {
  color: var(--dsw-alias-state-success-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 40%, var(--dsw-alias-border-l2));
}
.dsn-button[data-state='failed'] {
  color: var(--dsw-alias-state-error-primary);
}
.dsn-sheet {
  position: relative;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-height: 320px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 18px;
  background: var(--dsw-alias-bg-layer-1);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.dsn-sheet:focus-within {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, var(--dsw-alias-border-l2));
}
.dsn-alert {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 8px 10px;
  padding: 12px 16px;
  border-bottom: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 20%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 1.55;
}
.dsn-alert-icon {
  flex: 0 0 auto;
  display: inline-flex;
  margin-top: 2px;
  color: var(--dsw-alias-state-error-primary);
}
.dsn-alert-text {
  flex: 1 1 260px;
  min-width: 0;
}
.dsn-link-button {
  appearance: none;
  align-self: flex-start;
  padding: 0 2px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--dsw-alias-brand-primary);
  font: inherit;
  font-weight: 600;
  line-height: 1.55;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
@media (hover: hover) {
  .dsn-link-button:hover {
    color: var(--dsw-alias-brand-text);
  }
}
.dsn-link-button:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 3px;
}
.dsn-editor {
  flex: 1 1 auto;
  box-sizing: border-box;
  width: 100%;
  min-height: 250px;
  margin: 0;
  padding: 24px 26px 18px;
  border: 0;
  outline: none;
  resize: none;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 15px;
  line-height: 1.85;
  caret-color: var(--dsw-alias-brand-primary);
}
.dsn-editor::placeholder {
  color: var(--dsw-alias-label-tertiary);
  opacity: 1;
}
.dsn-editor:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: -3px;
  border-radius: 14px;
}
.dsn-sheet-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 44px;
  padding: 0 20px;
  box-sizing: border-box;
  border-top: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 1.4;
}
.dsn-count {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dsn-count[data-over='true'] {
  color: var(--dsw-alias-state-error-primary);
}
.dsn-save {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--dsw-alias-label-tertiary);
  white-space: nowrap;
  transition: color 0.15s ease;
}
.dsn-save::before {
  content: '';
  display: block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.dsn-save[data-status='saved'] {
  color: var(--dsw-alias-state-success-primary);
}
.dsn-save[data-status='saving'] {
  color: var(--dsw-alias-label-secondary);
}
.dsn-save[data-status='saving']::before {
  animation: dsn-pulse 1.2s ease-in-out infinite;
}
.dsn-save[data-status='error'],
.dsn-save[data-status='too-long'] {
  color: var(--dsw-alias-state-error-primary);
}
.dsn-sheet--state {
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px 24px;
  box-sizing: border-box;
  text-align: center;
}
.dsn-sheet--state:focus-within {
  border-color: var(--dsw-alias-border-l1);
  box-shadow: none;
}
.dsn-state-icon {
  display: inline-flex;
  color: var(--dsw-alias-state-error-primary);
}
.dsn-state-text {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 15px;
  line-height: 1.6;
}
.dsn-state-hint {
  max-width: 420px;
  margin: -4px 0 6px;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 1.6;
}
.dsn-spinner {
  width: 22px;
  height: 22px;
  box-sizing: border-box;
  border: 2px solid var(--dsw-alias-border-l2);
  border-top-color: var(--dsw-alias-brand-primary);
  border-radius: 50%;
  animation: dsn-spin 0.9s linear infinite;
}
.dsn-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
@keyframes dsn-spin {
  to { transform: rotate(360deg); }
}
@keyframes dsn-pulse {
  0%, 100% { opacity: 0.35; transform: scale(0.82); }
  50% { opacity: 1; transform: scale(1); }
}
@media (max-width: 620px) {
  .dsn-page {
    padding: 22px 16px 24px;
  }
  .dsn-header {
    gap: 16px;
  }
  .dsn-heading {
    gap: 11px;
  }
  .dsn-mark {
    flex-basis: 36px;
    width: 36px;
    height: 36px;
    border-radius: 11px;
  }
  .dsn-actions {
    width: 100%;
  }
  .dsn-button {
    min-height: 36px;
  }
  .dsn-editor {
    padding: 18px 18px 14px;
    font-size: 16px;
    line-height: 1.75;
  }
  .dsn-sheet-foot {
    padding: 0 16px;
  }
}
@media (pointer: coarse) {
  .dsn-editor {
    font-size: 16px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .dsn-button,
  .dsn-sheet,
  .dsn-save {
    transition: none;
  }
  .dsn-spinner,
  .dsn-save[data-status='saving']::before {
    animation: none;
  }
}
`

    function NoteGlyph({ size = 18 }) {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: false,
      },
        h('path', { d: 'M6.25 3.25h6.25l4.25 4.25v12.25c0 .552-.448 1-1 1H6.25a1 1 0 0 1-1-1V4.25a1 1 0 0 1 1-1Z' }),
        h('path', { d: 'M12.5 3.25V7.5c0 .552.448 1 1 1h4.25' }),
        h('path', { d: 'M8.5 12h7' }),
        h('path', { d: 'M8.5 15.5h4.75' }),
      )
    }

    function CopyGlyph({ size = 15 }) {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: false,
      },
        h('rect', { x: 8.5, y: 8.5, width: 10.5, height: 11.5, rx: 2 }),
        h('path', { d: 'M15.5 8.5V7.25a2 2 0 0 0-2-2H7.25a2 2 0 0 0-2 2v8.5a2 2 0 0 0 2 2H8.5' }),
      )
    }

    function CheckGlyph({ size = 15 }) {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.9,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: false,
      }, h('path', { d: 'M5.5 12.5 9.7 16.7 18.5 7.5' }))
    }

    function AlertGlyph({ size = 16 }) {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: false,
      },
        h('path', { d: 'M10.3 4.9 2.9 17.5a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.9a2 2 0 0 0-3.4 0Z' }),
        h('path', { d: 'M12 9v4.25' }),
        h('path', { d: 'M12 16.7h.01' }),
      )
    }

    function createNotesStore() {
      let snapshot = {
        phase: 'loading',
        text: '',
        savedText: '',
        updatedAt: null,
        bytes: 0,
        status: 'idle',
        error: null,
      }
      let disposed = false
      let loadTicket = 0
      let timer = null
      let inFlight = false
      let flushAfterFlight = false
      const listeners = new Set()
      const encoder = new TextEncoder()

      function emit(next) {
        snapshot = next
        for (const listener of [...listeners]) {
          try {
            listener()
          } catch (error) {
            console.error('[sidebar-notes] store listener failed', error)
          }
        }
      }

      function patch(changes) {
        emit({ ...snapshot, ...changes })
      }

      function bytesOf(text) {
        return encoder.encode(text).length
      }

      function routeUrl() {
        return new URL(NOTE_ROUTE, document.baseURI).href
      }

      function clearTimer() {
        if (timer !== null) {
          clearTimeout(timer)
          timer = null
        }
      }

      function armSave(delay = 420) {
        clearTimer()
        timer = setTimeout(() => {
          timer = null
          void flush()
        }, delay)
      }

      function postInit(text) {
        const body = JSON.stringify({ text })
        const init = {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body,
        }
        // Keep small saves alive across a tab close or reload. Larger bodies
        // are covered by the leave prompt instead of exceeding the 64 KiB quota.
        if (encoder.encode(body).length <= 60 * 1024) init.keepalive = true
        return init
      }

      async function flush() {
        if (disposed || inFlight || snapshot.phase !== 'ready') return
        if (snapshot.text === snapshot.savedText) {
          patch({ status: snapshot.text ? 'saved' : 'idle', error: null })
          return
        }
        if (snapshot.bytes > MAX_NOTE_BYTES) {
          patch({ status: 'too-long', error: 'too-long' })
          return
        }

        const sending = snapshot.text
        inFlight = true
        patch({ status: 'saving', error: null })
        try {
          const response = await fetch(routeUrl(), postInit(sending))
          let payload = null
          try {
            payload = await response.json()
          } catch {
            // The status code below still produces a useful failure.
          }
          if (!response.ok) {
            const error = new Error('sidebar-notes: save failed')
            error.code = payload !== null && typeof payload === 'object' && typeof payload.error === 'string'
              ? payload.error
              : 'save-failed'
            throw error
          }
          if (disposed) return
          const matches = snapshot.text === sending
          const tooLong = snapshot.bytes > MAX_NOTE_BYTES
          patch({
            savedText: sending,
            updatedAt: payload !== null && typeof payload === 'object' && typeof payload.updatedAt === 'string'
              ? payload.updatedAt
              : snapshot.updatedAt,
            status: tooLong ? 'too-long' : (matches ? (sending ? 'saved' : 'idle') : 'saving'),
            error: tooLong ? 'too-long' : null,
          })
        } catch (error) {
          if (disposed) return
          if (snapshot.text === sending || snapshot.status === 'too-long') {
            const tooLong = (error !== null && typeof error === 'object' && error.code === 'too-long') || snapshot.bytes > MAX_NOTE_BYTES
            patch({
              status: tooLong ? 'too-long' : 'error',
              error: tooLong ? 'too-long' : 'save-failed',
            })
          }
        } finally {
          inFlight = false
          if (disposed) {
            if (flushAfterFlight) {
              flushAfterFlight = false
              if (snapshot.phase === 'ready' && snapshot.bytes <= MAX_NOTE_BYTES) {
                void fetch(routeUrl(), postInit(snapshot.text)).catch(() => {})
              }
            }
          } else if (snapshot.phase === 'ready') {
            // Reconcile against the *current* value: an in-flight save can fail
            // after the user has already edited back to the saved text.
            if (snapshot.text === snapshot.savedText) {
              if (snapshot.status === 'saving') {
                patch({ status: snapshot.text ? 'saved' : 'idle', error: null })
              }
            }
            if (flushAfterFlight) {
              flushAfterFlight = false
              if (
                snapshot.text !== snapshot.savedText
                && snapshot.status === 'saving'
                && snapshot.bytes <= MAX_NOTE_BYTES
              ) {
                clearTimer()
                void flush()
                return
              }
            }
            if (
              snapshot.text !== snapshot.savedText
              && snapshot.status === 'saving'
              && snapshot.bytes <= MAX_NOTE_BYTES
              && timer === null
            ) {
              armSave(200)
            }
          } else {
            flushAfterFlight = false
          }
        }
      }

      /** Skip the debounce, e.g. when the page is hiding or the plugin is unloading. */
      function flushNow() {
        if (disposed || snapshot.phase !== 'ready') return
        clearTimer()
        if (snapshot.bytes > MAX_NOTE_BYTES) return
        if (snapshot.text === snapshot.savedText) {
          if (inFlight) {
            // Let the in-flight request settle first, then re-save the reverted
            // text if that request succeeded.
            flushAfterFlight = true
          } else if (snapshot.status === 'saving') {
            patch({ status: snapshot.text ? 'saved' : 'idle', error: null })
          }
          return
        }
        if (inFlight) {
          flushAfterFlight = true
          return
        }
        void flush()
      }

      function hasUnsaved() {
        return !disposed
          && snapshot.phase === 'ready'
          && (snapshot.text !== snapshot.savedText || snapshot.status === 'saving')
      }

      function setText(next) {
        if (disposed || snapshot.phase !== 'ready') return
        clearTimer()
        const bytes = bytesOf(next)
        if (bytes > MAX_NOTE_BYTES) {
          patch({ text: next, bytes, status: 'too-long', error: 'too-long' })
          return
        }
        if (next === snapshot.savedText) {
          patch({
            text: next,
            bytes,
            status: inFlight ? 'saving' : (next ? 'saved' : 'idle'),
            error: null,
          })
          return
        }
        patch({ text: next, bytes, status: 'saving', error: null })
        armSave()
      }

      async function load() {
        if (disposed) return
        clearTimer()
        const ticket = ++loadTicket
        patch({ phase: 'loading', error: null })
        try {
          const response = await fetch(routeUrl(), {
            headers: { accept: 'application/json' },
            cache: 'no-store',
          })
          let payload = null
          try {
            payload = await response.json()
          } catch {
            // Handled as a load failure below.
          }
          if (!response.ok) throw new Error('sidebar-notes: load failed')
          if (disposed || ticket !== loadTicket) return
          if (payload === null || typeof payload !== 'object' || typeof payload.text !== 'string') {
            throw new Error('sidebar-notes: invalid load response')
          }
          const text = payload.text
          emit({
            phase: 'ready',
            text,
            savedText: text,
            updatedAt: typeof payload.updatedAt === 'string'
              ? payload.updatedAt
              : null,
            bytes: bytesOf(text),
            status: text ? 'saved' : 'idle',
            error: null,
          })
        } catch {
          if (disposed || ticket !== loadTicket) return
          patch({ phase: 'error', error: 'load-failed' })
        }
      }

      function retrySave() {
        if (disposed || snapshot.status !== 'error' || inFlight) return
        patch({ status: 'saving', error: null })
        void flush()
      }

      return {
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        getSnapshot() {
          return snapshot
        },
        load,
        setText,
        retrySave,
        flushNow,
        hasUnsaved,
        dispose() {
          if (disposed) return
          listeners.clear()
          clearTimer()
          if (inFlight) {
            flushAfterFlight = true
          } else if (
            snapshot.phase === 'ready'
            && snapshot.text !== snapshot.savedText
            && snapshot.bytes <= MAX_NOTE_BYTES
          ) {
            void flush()
          }
          disposed = true
          clearTimer()
        },
      }
    }

    function SidebarNotesIcon({ size = 16 }) {
      return h(NoteGlyph, { size })
    }

    function countCodePoints(text) {
      let count = 0
      for (const _character of text) count += 1
      return count
    }

    function formatBytes(bytes) {
      if (bytes < 1024) return `${bytes} B`
      const kilobytes = bytes / 1024
      if (kilobytes < 10) return `${Math.ceil(kilobytes * 10) / 10} KB`
      return `${Math.ceil(kilobytes)} KB`
    }

    function NotesPage({ t, store }) {
      const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
      const [copyState, setCopyState] = useState('idle')
      const copyTimer = useRef(null)
      const ready = snapshot.phase === 'ready'
      const countLabel = `${countCodePoints(snapshot.text).toLocaleString()}${t('countUnit')} · ${formatBytes(snapshot.bytes)} / 256 KB`

      useEffect(() => () => {
        if (copyTimer.current !== null) clearTimeout(copyTimer.current)
      }, [])

      const handleCopy = useCallback(async () => {
        const text = store.getSnapshot().text
        if (!text) return
        let nextState = 'copied'
        try {
          await navigator.clipboard.writeText(text)
        } catch {
          nextState = 'failed'
        }
        setCopyState(nextState)
        if (copyTimer.current !== null) clearTimeout(copyTimer.current)
        copyTimer.current = setTimeout(() => {
          copyTimer.current = null
          setCopyState('idle')
        }, 1800)
      }, [store])

      const copyLabel = copyState === 'copied' ? t('copied') : copyState === 'failed' ? t('copyFailed') : t('copy')
      const copyAnnouncement = copyState === 'copied'
        ? t('copyAnnouncement')
        : copyState === 'failed' ? t('copyFailedAnnouncement') : ''
      const statusLabel = snapshot.status === 'saved'
        ? t('statusSaved')
        : snapshot.status === 'saving'
          ? t('statusSaving')
          : snapshot.status === 'error'
            ? t('statusError')
            : snapshot.status === 'too-long'
              ? t('statusTooLong')
              : t('statusIdle')

      let content
      if (ready) {
        const hasProblem = snapshot.status === 'error' || snapshot.status === 'too-long'
        content = h('section', {
          className: 'dsn-sheet',
          'aria-label': t('sheetLabel'),
          'aria-busy': snapshot.status === 'saving' || undefined,
        },
          hasProblem
            ? h('div', { className: 'dsn-alert', role: 'alert' },
                h('span', { className: 'dsn-alert-icon', 'aria-hidden': true }, h(AlertGlyph, { size: 16 })),
                h('span', { className: 'dsn-alert-text' },
                  snapshot.status === 'too-long' ? t('tooLongError') : t('saveError'),
                ),
                snapshot.status === 'error'
                  ? h('button', {
                      type: 'button',
                      className: 'dsn-link-button',
                      onClick: () => { store.retrySave() },
                    }, t('retrySave'))
                  : null,
              )
            : null,
          h('textarea', {
            className: 'dsn-editor',
            value: snapshot.text,
            placeholder: t('placeholder'),
            'aria-label': t('editorLabel'),
            spellCheck: false,
            autoCapitalize: 'off',
            onChange: event => { store.setText(event.target.value) },
          }),
          h('div', { className: 'dsn-sheet-foot' },
            h('span', {
              className: 'dsn-count',
              'data-over': snapshot.status === 'too-long' || undefined,
            }, countLabel),
            h('span', {
              className: 'dsn-save',
              'data-status': snapshot.status,
              role: 'status',
              'aria-live': 'polite',
            }, statusLabel),
          ),
        )
      } else if (snapshot.phase === 'error') {
        content = h('div', { className: 'dsn-sheet dsn-sheet--state', role: 'alert' },
          h('span', { className: 'dsn-state-icon', 'aria-hidden': true }, h(AlertGlyph, { size: 22 })),
          h('p', { className: 'dsn-state-text' }, t('loadError')),
          h('p', { className: 'dsn-state-hint' }, t('loadErrorHint')),
          h('button', {
            type: 'button',
            className: 'dsn-button',
            onClick: () => { void store.load() },
          }, t('retry')),
        )
      } else {
        content = h('div', { className: 'dsn-sheet dsn-sheet--state', role: 'status', 'aria-live': 'polite' },
          h('span', { className: 'dsn-spinner', 'aria-hidden': true }),
          h('p', { className: 'dsn-state-text' }, t('loading')),
        )
      }

      return h('div', { className: 'dsn-page' },
        h('div', { className: 'dsn-shell' },
          h('header', { className: 'dsn-header' },
            h('div', { className: 'dsn-heading' },
              h('span', { className: 'dsn-mark', 'aria-hidden': true }, h(NoteGlyph, { size: 22 })),
              h('div', null,
                h('h1', { className: 'dsn-title' }, t('title')),
                h('p', { className: 'dsn-subtitle' }, t('subtitle')),
              ),
            ),
            h('div', { className: 'dsn-actions' },
              h('button', {
                type: 'button',
                className: 'dsn-button',
                disabled: !ready || snapshot.text.length === 0,
                'data-state': copyState === 'idle' ? undefined : copyState,
                onClick: () => { void handleCopy() },
              },
                copyState === 'copied' ? h(CheckGlyph, { size: 15 }) : h(CopyGlyph, { size: 15 }),
                h('span', null, copyLabel),
              ),
              h('span', { className: 'dsn-sr-only', role: 'status', 'aria-live': 'polite' }, copyAnnouncement),
            ),
          ),
          content,
        ),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'sidebar-notes: dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.effect(() => {
          const style = document.createElement('style')
          style.dataset.dshSidebarNotes = ''
          style.textContent = STYLES
          document.head.appendChild(style)
          return () => { style.remove() }
        }, 'sidebar-notes: styles')

        const store = createNotesStore()
        ctx.effect(() => () => { store.dispose() }, 'sidebar-notes: store')
        ctx.effect(() => {
          const onVisibility = () => {
            if (document.visibilityState === 'hidden') store.flushNow()
          }
          const onPageHide = () => { store.flushNow() }
          const onBeforeUnload = (event) => {
            if (!store.hasUnsaved()) return
            store.flushNow()
            event.preventDefault()
            event.returnValue = ''
          }
          document.addEventListener('visibilitychange', onVisibility)
          window.addEventListener('pagehide', onPageHide)
          window.addEventListener('beforeunload', onBeforeUnload)
          return () => {
            document.removeEventListener('visibilitychange', onVisibility)
            window.removeEventListener('pagehide', onPageHide)
            window.removeEventListener('beforeunload', onBeforeUnload)
          }
        }, 'sidebar-notes: leave guards')
        void store.load()

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ store }),
        }, NotesPage))

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 20,
          label: () => t('panel'),
          locale: NS,
        }, SidebarNotesIcon))
      },
    }
  },
})
