import { snapshotColumns } from './reel-symbols.mjs'

export function createReelController({ select, view, emit, scope }) {
  let phase = 'ready'
  let active
  let sequence = 0
  const instance = globalThis.crypto.randomUUID()
  function event(presentation, type, details = {}) {
    emit(Object.freeze({ ...details, id: `${presentation.id}:${type}:${details.column ?? 'all'}`,
      presentationId: presentation.id, scope, type }))
  }
  return {
    get phase() { return phase },
    activate({ reduced = false } = {}) {
      if (phase !== 'ready') return null
      phase = 'selecting'
      let columns
      try {
        columns = snapshotColumns(select())
      } catch (error) {
        phase = 'ready'
        throw error
      }
      const presentation = Object.freeze({ id: `${instance}:${++sequence}`, columns })
      const cancel = new AbortController()
      active = cancel
      phase = 'selected'
      const stopped = new Set()
      async function render() {
        let interrupted = false
        await Promise.resolve()
        event(presentation, 'manual-activation')
        event(presentation, 'result-selected', { columns })
        event(presentation, 'presentation-started')
        try {
          if (!reduced && !cancel.signal.aborted) {
            phase = 'moving'
            event(presentation, 'reel-movement-started')
            await view.move(columns, cancel.signal, column => {
              if (stopped.has(column) || cancel.signal.aborted) return
              phase = 'stopping'
              stopped.add(column)
              event(presentation, 'reel-stopped', { column })
            })
          }
        } catch {
          interrupted = true
          cancel.abort()
        } finally {
          interrupted ||= cancel.signal.aborted
          try {
            phase = 'displayed'
            view.final(columns)
            event(presentation, 'result-displayed')
            phase = 'completed'
            event(presentation, 'presentation-completed', { interrupted })
          } finally {
            active = undefined
            phase = 'ready'
          }
        }
        return presentation
      }
      return render()
    },
    interrupt() { active?.abort() }
  }
}

