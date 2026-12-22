import { artwork } from './config.mjs'

export const featureNames = Object.freeze({ aces: 'Pocket Aces', hold: 'Hold & Spin', nested: 'Hold & Spin within Pocket Aces' })

export function showFeature(dialog, feature, { announcement = false, reduced = false, label = 'Feature presentation' } = {}) {
  if (!Object.hasOwn(featureNames, feature) || dialog.open) return false
  dialog.dataset.presentation = feature
  dialog.querySelector('.eyebrow').textContent = label
  dialog.classList.toggle('reduce-motion', reduced)
  const banners = feature === 'nested' ? ['aces', 'hold'] : [feature]
  const images = announcement ? [] : banners.map(key => {
    const image = new Image()
    image.src = artwork[key + 'Banner'][0]
    image.alt = ''
    return image
  })
  dialog.querySelector('.feature-mark').replaceChildren(...images)
  dialog.querySelector('#feature-title').textContent = featureNames[feature]
  dialog.querySelector('.feature-detail').textContent = announcement ? 'Feature announcement · Bell audio pending' : 'Fixed feature presentation'
  dialog.showModal()
  if (announcement) dialog.dispatchEvent(new CustomEvent('feature-announcement', {
    detail: Object.freeze({ id: crypto.randomUUID(), feature })
  }))
  return true
}


