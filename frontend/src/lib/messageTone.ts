let audio: AudioContext | null = null

function context() {
  if (!audio) audio = new AudioContext()
  return audio
}

export function unlockMessageTone() {
  const ctx = context()
  if (ctx.state === 'suspended') void ctx.resume()
}

export function playMessageTone() {
  try {
    const ctx = context()
    if (ctx.state === 'suspended') void ctx.resume()
    const now = ctx.currentTime
    ;[880, 1174].forEach((frequency, index) => {
      const start = now + index * 0.12
      const oscillator = ctx.createOscillator()
      const gain = ctx.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2)
      oscillator.connect(gain)
      gain.connect(ctx.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.22)
    })
  } catch {
    // Browsers can block audio until the first click or key press.
  }
}
