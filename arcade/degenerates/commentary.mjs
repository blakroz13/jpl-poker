export const modes = Object.freeze(['Professional', 'Friendly', 'Pub Poker', 'No Mercy'])
const modeGroups = {
  all: modes,
  straight: modes.slice(0, 2),
  convivial: modes.slice(1, 3),
  pub: modes.slice(2)
}
export const commentarySpeakers = Object.freeze({
  host: 'The Host', guest: 'The Pub Regular', director: 'The Tournament Director', statistician: 'The Statistician'
})
export const fictionalCommentarySpeakers = Object.freeze({
  ...commentarySpeakers, director: 'Matt · The Tournament Director', statistician: 'Nick R · The Statistician'
})

// Each entry has a stable key, written text and optional mode group/profanity flag.
const topics = {
  general: ['General JPL banter', 'host', [
    ['coasters', 'Make yourself comfortable. The committee has provided exactly one coaster.'],
    ['table', 'Welcome to the table. The banter is included.', 'straight'],
    ['chair', 'Take the good chair. Its reputation is mostly hearsay.', 'convivial'],
    ['jpld', 'You’ve been JPL’d. The committee is still arguing over the definition.', 'pub'],
    ['quorum', 'We have a quorum if the spare chair votes.'],
    ['fine-print', 'Typical fucking JPL. Two blokes read the same rule and we need three meetings about it.', 'pub', true]
  ]],
  aces: ['Pocket Aces', 'host', [
    ['welcome', 'Pocket Aces. Welcome to the feature.'],
    ['cards', 'The Aces have arrived, each with a reel of its own.'],
    ['seats', 'The Aces asked for separate seats. Fair enough.', 'convivial'],
    ['gong', 'That gong could get the attention of the table out in the beer garden.', 'pub'],
    ['inspection', 'Aces present and accounted for.', 'straight'],
    ['pockets', 'Pockets full of Aces. Still can’t find the bloody car keys.', 'pub', true]
  ]],
  hold: ['Hold & Spin', 'guest', [
    ['held', 'Hold & Spin. The held chips stay where they are.'],
    ['reserved', 'These chips already have their seats reserved.'],
    ['clack', 'There’s that familiar clack. Mind the stack.', 'convivial'],
    ['squatters', 'Those chips have claimed the best spots and refuse to move.', 'pub'],
    ['display', 'The display marks the chips being held.', 'straight'],
    ['chairs', 'The chips are better at staying in their chairs than we are.', 'pub']
  ]],
  nested: ['Nested features', 'director', [
    ['handover', 'Pocket Aces is paused while Hold & Spin takes the table.'],
    ['return', 'We’ll return to the Pocket Aces feature after this one.'],
    ['bookmark', 'Someone put a bookmark in the Pocket Aces agenda.', 'convivial'],
    ['committee', 'Knowing the committee, we’ll need three meetings to sort this shit out.', 'pub', true],
    ['intermission', 'A brief change of business, then back to the original feature.', 'straight'],
    ['subcommittee', 'A feature inside a feature. This is how you end up with a subcommittee.', 'pub']
  ]],
  expanding: ['Expanding Personalities', 'guest', [
    ['height', 'One familiar face has taken the full height of the reel.'],
    ['portrait', 'That portrait seems to have outgrown its frame.'],
    ['bigger', 'Some people arrive quietly. This one needed a whole reel.', 'convivial'],
    ['planning', 'Someone approved a second storey without telling the committee.', 'pub'],
    ['display', 'The expanded portrait is on display.', 'straight'],
    ['elbowroom', 'Apparently there wasn’t enough bloody elbow room.', 'pub', true]
  ]],
  jackpot: ['The Ultimate Degenerate', 'host', [
    ['title', 'The Ultimate Degenerate. The full grid is covered.'],
    ['legal', 'The committee regrets to inform you that this is not legal tender.'],
    ['trophy', 'Give that trophy a bit of room, would you?', 'convivial'],
    ['imaginary', 'Well, there goes the imaginary prize pool.', 'pub'],
    ['full', 'A complete grid of JPL feature chips.', 'straight'],
    ['frame', 'Someone measure the mantelpiece before the trophy gets ideas.', 'pub']
  ]],
  completion: ['Feature completion', 'host', [
    ['closed', 'That feature is complete.'],
    ['notes', 'That concludes this item on the agenda.'],
    ['breather', 'The record book has asked for a breather.', 'convivial'],
    ['glitter', 'The fanfare’s over. Who’s sweeping up the imaginary confetti?', 'pub'],
    ['main', 'Returning to the main machine.', 'straight'],
    ['adjourned', 'Committee adjourned. The imaginary paperwork can wait.', 'pub']
  ]],
  spoon: ['Wooden Spoon humour', 'guest', [
    ['award', 'The Wooden Spoon occupies its own place in the cabinet.'],
    ['grain', 'At least the grain looks lovely under the lights.'],
    ['kitchen', 'A trophy you can take straight to the kitchen.', 'convivial'],
    ['stir', 'Finally, an award for stirring things up.', 'pub'],
    ['label', 'The Wooden Spoon. Clearly labelled and easy to spot.', 'straight'],
    ['budget', 'That’s coming out of the BBQ budget!', 'pub']
  ]],
  director: ['Tournament Director humour', 'director', [
    ['ruling', 'Can we get a ruling from the Tournament Director?'],
    ['minutes', 'That’s going straight into the minutes.'],
    ['review', 'The rulebook is open and the kettle is on.', 'convivial'],
    ['incident', 'Someone put that in the incident register.', 'pub'],
    ['record', 'The ruling is recorded. We can move on.', 'straight'],
    ['appendix', 'Don’t tell the Tournament Director. They’ll find a fucking rule against it.', 'pub', true]
  ]],
  statistician: ['Statistician humour', 'statistician', [
    ['sheet', 'Hang on, I’ve got a spreadsheet for this.'],
    ['graph', 'The sample size is insufficient, but I’m making a graph anyway.'],
    ['tab', 'I’ve made a fresh tab. It seemed polite.', 'convivial'],
    ['ridiculous', 'That’s statistically ridiculous.', 'pub'],
    ['trend', 'I’d put that in the spreadsheet before calling it a trend.', 'straight'],
    ['formula', 'For fuck’s sake, the Statistician’s making a dashboard about it.', 'pub', true]
  ]],
  session: ['Session completion', 'host', [
    ['finished', 'That’s the session. Thanks for playing.'],
    ['pack', 'Time to put the chips away and push the chairs in.'],
    ['night', 'Cheers for the company. Have a good night.', 'convivial'],
    ['coaster', 'Session done. The coaster has volunteered for the minutes.', 'pub'],
    ['summary', 'The session is complete. The summary is ready.', 'straight'],
    ['locking', 'We’re closing the books. Someone check the spare chair got home.', 'pub']
  ]],
  five: ['Five JPL chips', 'director', [
    ['unfortunate', 'Well, that’s unfortunate. Five JPL chips on this grid.'],
    ['rough', 'Oh, that’s rough! Five on the display this time.', 'convivial'],
    ['shock', 'Oh, that’s fucked…', 'pub', true],
    ['stitch-up', 'What an absolute stitch-up.', 'pub'],
    ['grade', 'That’s some premium-grade bullshit.', 'pub', true],
    ['count', 'Five JPL chips. That’s the count on this result.', 'straight']
  ]]
}

export const commentaryTopics = Object.freeze(Object.fromEntries(
  Object.entries(topics).map(([id, [label]]) => [id, label])
))
export const writtenCommentary = Object.freeze(Object.entries(topics).flatMap(([topic, [, speaker, entries]]) =>
  entries.map(([key, text, group = 'all', profane = false]) => Object.freeze({
    id: topic + ':' + key, topic, speaker, text,
    modes: modeGroups[group], profane, voiceAsset: null
  }))
))

export function selectLine(lines, { mode, topic, enabled, clean = false, previous, preferTone = false }) {
  if (!enabled || !modes.includes(mode)) return undefined
  const eligible = lines.filter(line => line.topic === topic && line.modes.includes(mode) &&
    (!line.profane || (!clean && modeGroups.pub.includes(mode))))
  if (preferTone && modeGroups.pub.includes(mode)) {
    const priority = line => line.profane ? 2 : line.modes === modeGroups.pub ? 1 : 0
    eligible.sort((a, b) => priority(b) - priority(a))
  }
  const last = eligible.findIndex(line => line.id === previous?.id)
  for (let offset = 1; offset <= eligible.length; offset++) {
    const line = eligible[(last + offset) % eligible.length]
    if (line.id !== previous?.id && line.text !== previous?.text) return line
  }
}
