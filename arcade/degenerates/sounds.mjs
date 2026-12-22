// Original mono synth definitions. A voice is [offset, length, frequency, level].
// A frequency of zero selects enveloped, low-pass noise.
const voice = (offset, length, frequency, level) => [offset, length, frequency, level]
const tone = (frequency, length, level = .5, offset = 0) => voice(offset, length, frequency, level)
const notes = (frequencies, spacing, length) => frequencies.flatMap((hz, index) => [
  tone(hz, length, .38, index * spacing), tone(hz * 2, length * .65, .1, index * spacing)
])
export const sound = (name, category, voices, options = {}) => ({
  name, category, voices, duration: Math.max(...voices.map(([offset, length]) => offset + length)), ...options
})
export const bellPartials = (hz, length) => [
  tone(hz, length, .50), tone(hz * 1.47, length * .72, .22),
  tone(hz * 2.13, length * .36, .15), tone(hz * 3.06, length * .21, .08),
  tone(0, .045, .23)
]
export function gong(name, root, duration, drum, shimmer) {
  return sound(name, 'feature', [
    tone(drum, .32, .64), tone(drum * 1.8, .14, .25), tone(0, .085, .12),
    tone(root, duration, .50, .018), tone(root * 1.57, duration * .89, .27, .029),
    tone(root * 2.31, duration * .68, .17, .039), tone(shimmer, duration * .44, .08, .105),
    tone(shimmer * 1.19, duration * .37, .055, .143)
  ])
}
export const sounds = {
  spin: sound('Spin button click', 'reel', [tone(0, .053, .55), tone(190, .039, .32)]),
  roll: sound('Rolling reels', 'reel', [tone(0, .48, .36), ...[0, .12, .24, .36].map(time =>
    tone(88, .09, .25, time))], { loop: true }),
  stop: sound('Reel stop clunk', 'reel', [tone(112, .102, .56), tone(235, .055, .24), tone(0, .039, .34)]),
  bell: sound('Bell B · Electronic-mechanical (provisional)', 'feature', [
    ...bellPartials(493.88, .84), tone(659.25, .15, .12, .065)
  ]),
  aces: gong('Gong A · Deep bronze and drum (provisional)', 164.8, 1.16, 65, 720),
  hold: sound('Hold & Spin introduction', 'feature', [
    ...notes([196, 293.66, 349.23], .105, .23), tone(0, .045, .33, .17)
  ]),
  chip: sound('Held chip clack', 'reel', [tone(0, .06, .47), tone(745, .034, .21), tone(538, .048, .21, .023)]),
  'chip-clatter': sound('Feature chip clatter', 'reel', [
    tone(0, .056, .28), tone(590, .033, .19), tone(0, .055, .22, .053), tone(740, .036, .14, .087)
  ]),
  counter: sound('Counter reset', 'feature', notes([440, 554.37], .055, .15)),
  personality: sound('Personality reveal', 'feature', notes([261.63, 392, 523.25], .078, .24)),
  complete: sound('Neutral feature completion', 'feature', notes([329.63, 293.66], .09, .18)),
  winner: sound('WINNER fountain', 'feature', notes([261.63, 329.63, 392, 523.25], .093, .31)),
  jackpot: sound('The Ultimate Degenerate fanfare', 'feature', [
    ...notes([196, 261.63, 392, 440, 523.25], .142, .48),
    tone(130.81, .55, .23, .48), tone(329.63, .48, .22, .57)
  ]),
  commentary: sound('Commentary appearance', 'commentary', [tone(260, .075, .27), tone(391, .105, .16, .028)]),
  navigation: sound('Navigation click', 'reel', [tone(0, .041, .29), tone(176, .03, .19)])
}

export function renderSound(definition, rate) {
  const samples = new Float32Array(Math.ceil(definition.duration * rate))
  let seed = 71
  for (const [offset, length, hz, level] of definition.voices) {
    const start = Math.round(offset * rate)
    const count = Math.min(samples.length - start, Math.round(length * rate))
    let filtered = 0
    for (let i = 0; i < count; i++) {
      const t = i / rate
      const envelope = Math.min(1, t * 230, (count - i - 1) / (rate * .008)) * Math.exp(-3.8 * t / length)
      let value
      if (hz) value = Math.sin(2 * Math.PI * hz * t)
      else {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        filtered += .32 * (seed / 2147483648 - 1 - filtered)
        value = filtered
      }
      samples[start + i] += value * level * envelope
    }
  }
  let peak = .8
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
  const gain = .8 / peak
  for (let i = 0; i < samples.length; i++) samples[i] *= gain
  return samples
}
