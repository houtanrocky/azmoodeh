export function createSpeechSounds() {
  let context: AudioContext | undefined
  return {
    prepare() {
      try {
        context ??= new AudioContext()
        if (context.state === 'suspended') void context.resume().catch(() => {})
      } catch { /* Audio feedback is optional when unavailable. */ }
    },
    play(kind: 'start' | 'stop') {
      if (!context || context.state !== 'running') return
      try {
        const now = context.currentTime
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(kind === 'start' ? 620 : 500, now)
        oscillator.frequency.exponentialRampToValueAtTime(kind === 'start' ? 900 : 320, now + 0.12)
        gain.gain.setValueAtTime(0.0001, now)
        gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
        oscillator.connect(gain); gain.connect(context.destination)
        oscillator.start(now); oscillator.stop(now + 0.17)
      } catch { /* Speech recognition should still work without sound. */ }
    },
    close() {
      const audio = context
      if (audio) window.setTimeout(() => { void audio.close().catch(() => {}) }, 200)
    },
  }
}
