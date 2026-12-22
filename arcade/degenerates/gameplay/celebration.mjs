import { artwork } from '../config.mjs'

const trajectories = [
  [-145, 118], [-114, 156], [-81, 132], [-51, 178], [-24, 147], [9, 184],
  [34, 160], [67, 123], [96, 171], [135, 113], [-132, 100], [-97, 142],
  [-62, 111], [-28, 165], [21, 137], [59, 180], [100, 127], [143, 149]
]

function imageFor(key) {
  const image = new Image()
  image.src = artwork[key][0]
  image.alt = ''
  return image
}

export function createCelebration(layer, onMotionEnd) {
  const animations = new Set()
  function stop() {
    for (const animation of animations) animation.cancel()
    animations.clear()
    layer.querySelectorAll('.fountain-chip').forEach(chip => chip.remove())
  }
  function clear() {
    stop()
    layer.replaceChildren()
    layer.hidden = true
    delete layer.dataset.celebration
  }
  function animate(node, frames, timing, onFinish) {
    const animation = node.animate(frames, timing)
    animations.add(animation)
    animation.finished.then(() => {
      if (!animations.delete(animation)) return
      onFinish?.()
      if (!animations.size) onMotionEnd()
    }, () => {})
  }
  function show(kind, { reduced, still, commentary, caption }) {
    clear()
    const jackpot = kind === 'jackpot'
    layer.hidden = false
    layer.dataset.celebration = kind
    const plate = document.createElement('div')
    plate.className = 'celebration-plate'
    const title = document.createElement('strong')
    title.textContent = jackpot ? 'The Ultimate Degenerate' : 'WINNER'
    const description = document.createElement('span')
    description.textContent = caption ?? (jackpot ? 'Grand Jackpot · Fictional JPL$ award pending' : 'Scripted celebration')
    if (jackpot) plate.append(imageFor('trophy'))
    plate.append(title, description)
    if (jackpot && commentary) {
      const quote = document.createElement('span')
      quote.className = 'celebration-quote'
      quote.textContent = commentary
      plate.append(quote)
    }
    layer.append(plate)
    if (reduced || still) return
    animate(plate, [{ opacity: .8, transform: 'scale(.9)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 320, easing: 'ease-out' })
    trajectories.forEach(([x, height], index) => {
      const chip = imageFor('chip')
      chip.className = 'fountain-chip'
      chip.style.filter = `hue-rotate(${index % 4 * 45}deg)`
      layer.append(chip)
      const direction = index % 2 ? -1 : 1
      animate(chip, [
        { transform: 'translate(-50%, 0) rotate(0)', opacity: 0 },
        { transform: `translate(${x * .4}px, -${height}px) rotate(${direction * 180}deg)`, opacity: 1, offset: .42 },
        { transform: `translate(${x}px, 28px) rotate(${direction * 430}deg)`, opacity: 0 }
      ], { duration: 1420 + index % 4 * 100, delay: index * 28, easing: 'linear' }, () => chip.remove())
    })
  }
  return { show, stop, clear, get moving() { return animations.size > 0 } }
}
