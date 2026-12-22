import { openingColumns, symbols } from './reel-symbols.mjs'

function symbol(id, transient = false) {
  const img = new Image()
  const [path, label] = symbols[id]
  img.src = path
  img.alt = transient ? '' : label
  img.className = id === 'chip' || id === 'aces' ? 'symbol feature-symbol' : 'symbol'
  img.dataset.symbolId = id
  return img
}

export function createReelView(element, { heldRows = () => [] } = {}) {
  const windows = openingColumns.map(() => {
    const column = document.createElement('div')
    column.className = 'reel-window'
    return column
  })
  element.replaceChildren(...windows)
  let shown = openingColumns
  function finishColumn(index, ids) {
    const held = heldRows(index)
    windows[index].replaceChildren(...ids.map((id, row) => {
      const image = symbol(id)
      if (held.includes(row)) image.classList.add('held-symbol')
      return image
    }))
  }
  function final(columns) {
    shown = columns
    columns.forEach((ids, index) => finishColumn(index, ids))
    element.removeAttribute('aria-busy')
  }
  final(shown)
  return {
    final,
    async move(columns, signal, stopped) {
      element.setAttribute('aria-busy', 'true')
      await Promise.all(windows.map(async (column, index) => {
        if (signal.aborted) return
        const held = heldRows(index)
        if (held.length === shown[index].length) return
        const track = document.createElement('div')
        track.className = 'reel-track'
        track.setAttribute('aria-hidden', 'true')
        const filler = shown[(index + 1) % windows.length]
        const strip = [...columns[index], ...filler, ...shown[index], ...shown[index]]
        track.append(...strip.map(id => symbol(id, true)))
        const stationary = held.map(row => {
          const image = column.children[row]
          image.classList.add('held-symbol', 'stationary-symbol')
          image.style.top = row * 25 + '%'
          return image
        })
        column.replaceChildren(track, ...stationary)
        const travel = 75
        const animation = track.animate([
          { transform: `translateY(-${travel}%)`, easing: 'linear' },
          { transform: 'translateY(-8%)', offset: .81, easing: 'cubic-bezier(.2,.75,.2,1)' },
          { transform: 'translateY(0)' }
        ], { duration: 620 + index * 140, fill: 'forwards' })
        const cancel = () => animation.cancel()
        signal.addEventListener('abort', cancel, { once: true })
        try {
          await animation.finished
          if (!signal.aborted) {
            finishColumn(index, columns[index])
            stopped(index)
          }
        } catch {
          if (!signal.aborted) throw new Error('Reel motion interrupted')
        } finally {
          signal.removeEventListener('abort', cancel)
          animation.cancel()
        }
      }))
    }
  }
}
