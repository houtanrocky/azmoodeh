// Reuse one audio context so repeated answers do not exhaust browser resources.
let context: AudioContext | undefined
const soundPreferenceKey = 'stillroom.answerSounds'

export function answerSoundsEnabled() {
  try { return localStorage.getItem(soundPreferenceKey) !== 'off' } catch { return true }
}

export function setAnswerSoundsEnabled(enabled: boolean) {
  try { localStorage.setItem(soundPreferenceKey, enabled ? 'on' : 'off') } catch { /* Keep the current setting in memory. */ }
  soundsEnabled = enabled
}

let soundsEnabled = answerSoundsEnabled()

export function playAnswerSound(correct: boolean) {
  if (!soundsEnabled) return
  try {
    context ??= new AudioContext()
    const audio = context
    const play = () => {
      if (!soundsEnabled) return
      try {
        const now = audio.currentTime
        const tone = audio.createOscillator()
        const volume = audio.createGain()
        tone.type = 'sine'
        tone.frequency.setValueAtTime(correct ? 660 : 340, now)
        tone.frequency.exponentialRampToValueAtTime(correct ? 880 : 250, now + 0.1)
        volume.gain.setValueAtTime(0.0001, now)
        volume.gain.exponentialRampToValueAtTime(0.06, now + 0.015)
        volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
        tone.connect(volume)
        volume.connect(audio.destination)
        tone.start(now)
        tone.stop(now + 0.17)
        tone.onended = () => { tone.disconnect(); volume.disconnect() }
      } catch { /* Answering still works if audio is unavailable. */ }
    }
    if (audio.state === 'running') play()
    else void audio.resume().then(play).catch(() => {})
  } catch { /* Audio is optional. */ }
}
