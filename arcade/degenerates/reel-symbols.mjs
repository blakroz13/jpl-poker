import { artwork, personalities } from './config.mjs'

export const symbols = Object.freeze(Object.fromEntries(
  ['chip', 'aces', 'trophy', 'spoon', 'pineapple', 'pint', 'chips', 'hand', 'reaper', 'bounty', 'bbq',
    'host', 'guest', 'director', 'statistician'].map(id => [id, Object.freeze([...(artwork[id] ?? personalities[id]).slice(0, 2)])])
))
export const symbolIds = Object.freeze(Object.keys(symbols))
export const columnCount = 5
export const rowCount = 4
export const distributionVersion = 'placement-limited-demo-v2'

const pocketAces = 'aces'
const eligibleAfterAces = Object.freeze(symbolIds.filter(id => id !== pocketAces))

const openingRows = [
  ['trophy', 'spoon', 'host', 'aces', 'pineapple'],
  ['chips', 'pint', 'reaper', 'chip', 'bbq'],
  ['statistician', 'bounty', 'hand', 'guest', 'pint'],
  ['bbq', 'pineapple', 'director', 'trophy', 'chips']
]
export const openingColumns = snapshotColumns(Array.from({ length: columnCount }, (_, column) =>
  openingRows.map(row => row[column])))

export function selectColumns(random = Math.random) {
  return Array.from({ length: columnCount }, () => {
    let eligible = symbolIds
    return Array.from({ length: rowCount }, () => {
      const draw = random()
      if (!Number.isFinite(draw) || draw < 0 || draw >= 1) throw new RangeError('Expected a random value in [0, 1)')
      const id = eligible[Math.floor(draw * eligible.length)]
      if (id === pocketAces) eligible = eligibleAfterAces
      return id
    })
  })
}

export function snapshotColumns(columns) {
  if (!Array.isArray(columns) || columns.length !== columnCount) throw new RangeError('Expected five columns')
  return Object.freeze(Array.from(columns, column => {
    if (!Array.isArray(column) || column.length !== rowCount) throw new RangeError('Expected four symbols per column')
    let hasAces = false
    return Object.freeze(Array.from(column, id => {
      if (!Object.hasOwn(symbols, id)) throw new RangeError('Unknown symbol ID')
      if (id === pocketAces) {
        if (hasAces) throw new RangeError('Pocket Aces may appear only once per reel')
        hasAces = true
      }
      return id
    }))
  }))
}
