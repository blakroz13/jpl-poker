import { personalities } from '../config.mjs'

export const personalityArt = Object.fromEntries(Object.entries(personalities).map(([id, [portrait, , name]]) =>
  [id, { id, name, portrait, tall: null, commentary: null, scoringModifier: null }]))

export function showExpansions(reels, expansions, { reduced, multiplier, notes }) {
  notes.replaceChildren()
  expansions.forEach(({ reel, id }) => {
    const { name, portrait, tall } = personalityArt[id]
    const frame = document.createElement('div')
    frame.className = 'personality-expansion'
    frame.dataset.personality = id
    const image = new Image()
    image.alt = ''
    image.src = tall ?? portrait
    const label = document.createElement('span')
    label.textContent = multiplier ? name + ' ×?' : name
    const note = document.createElement('span')
    const describe = isTemporary => {
      note.textContent = [name, isTemporary && 'Temporary portrait', multiplier && 'Multiplier placeholder']
        .filter(Boolean).join(' · ')
    }
    describe(!tall)
    if (tall) image.addEventListener('error', () => { image.src = portrait; describe(true) }, { once: true })
    frame.append(image, label)
    reels.children[reel].append(frame)
    notes.append(note)
    if (!reduced) frame.animate([{ transform: 'scaleY(.25)', opacity: .35 }, { transform: 'scaleY(1)', opacity: 1 }],
      { duration: 320, easing: 'ease-out' })
  })
}
