import { useEffect, useRef, useState } from 'react'
import type { TeacherLine } from './lecture'
import { azureVoices, lectureSpeechPath } from './lectureVoices'

export type NarratedLine = TeacherLine & { id: string }
type SpokenLine = { id: string; text: string }
const localOrigins = new Set(['localhost', '127.0.0.1', '[::1]'])

function spokenText(line: TeacherLine) {
  return line.speech ?? line.text
    .replace(/\$\$[\s\S]+?\$\$|\$[^$\n]+\$/g, ' ')
    .replace(/!?\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`#~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

async function playNeuralVoice({
  context, queue, voice, signal, cache, highlight,
}: {
  context: AudioContext
  queue: SpokenLine[]
  voice: string
  signal: AbortSignal
  cache: Map<string, AudioBuffer>
  highlight: (id: string) => void
}) {
  await context.resume()
  signal.throwIfAborted()

  async function load(line: SpokenLine) {
    const key = JSON.stringify([voice, line.text])
    const cached = cache.get(key)
    if (cached) return cached
    const response = await fetch(lectureSpeechPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voice, text: line.text }),
      signal,
    })
    if (!response.ok || response.headers.get('content-type') !== 'audio/mpeg') throw new Error('Speech unavailable')
    const buffer = await context.decodeAudioData(await response.arrayBuffer())
    if (!signal.aborted) {
      if (cache.size >= 32) {
        const oldest = cache.keys().next().value
        if (oldest !== undefined) cache.delete(oldest)
      }
      cache.set(key, buffer)
    }
    return buffer
  }

  // Fetch at most one sentence ahead and keep it inside the revealed turn.
  const prepare = (line: SpokenLine) => load(line).catch(() => null)
  let prepared = prepare(queue[0])
  for (const [index, line] of queue.entries()) {
    const buffer = await prepared
    signal.throwIfAborted()
    if (!buffer) throw new Error('Speech unavailable')
    if (queue[index + 1]) prepared = prepare(queue[index + 1])
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    await new Promise<void>(resolve => {
      const cancel = () => source.stop()
      signal.addEventListener('abort', cancel, { once: true })
      source.onended = () => {
        signal.removeEventListener('abort', cancel)
        source.disconnect()
        resolve()
      }
      source.start()
      highlight(line.id)
    })
    if (!signal.aborted) highlight('')
  }
}

export function useLectureNarration(language: string | undefined) {
  const engine = typeof SpeechSynthesisUtterance !== 'undefined' ? window.speechSynthesis : undefined
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [neuralEnabled, setNeuralEnabled] = useState(false)
  const [voiceId, setVoiceId] = useState('')
  const [playing, setPlaying] = useState(false)
  const [highlight, setHighlight] = useState('')
  const [audioError, setAudioError] = useState('')
  const current = useRef<SpeechSynthesisUtterance>()
  const neuralPlayback = useRef<AbortController>()
  const audioContext = useRef<AudioContext>()
  const audioCache = useRef(new Map<string, AudioBuffer>())
  const nativeLanguage = language ?? document.documentElement.lang
  const tag = nativeLanguage.toLowerCase()
  const primaryLanguage = tag.split('-')[0]
  const neuralVoices = azureVoices.filter(voice => voice.locale.toLowerCase().startsWith(primaryLanguage + '-'))
  const selectedVoiceId = voiceId || (!engine && neuralEnabled ? neuralVoices[0]?.id ?? '' : '')

  useEffect(() => {
    if (typeof AudioContext === 'undefined' || !localOrigins.has(window.location.hostname) || (primaryLanguage !== 'en' && primaryLanguage !== 'fa')) return
    const request = new AbortController()
    fetch(lectureSpeechPath, { signal: request.signal, cache: 'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(result => { if (!request.signal.aborted) setNeuralEnabled(result?.available === true) })
      .catch(() => { /* Browser speech remains available. */ })
    return () => {
      request.abort()
      neuralPlayback.current?.abort()
      neuralPlayback.current = undefined
      if (audioContext.current) {
        void audioContext.current.close().catch(() => {})
        audioContext.current = undefined
      }
    }
  }, [primaryLanguage])

  useEffect(() => {
    if (!engine) return
    const update = () => setVoices(engine.getVoices())
    update()
    engine.addEventListener('voiceschanged', update)
    return () => {
      engine.removeEventListener('voiceschanged', update)
      if (current.current) {
        current.current = undefined
        engine.cancel()
      }
    }
  }, [engine])

  function stop() {
    neuralPlayback.current?.abort()
    neuralPlayback.current = undefined
    if (current.current) {
      current.current = undefined
      engine?.cancel()
    }
    setHighlight('')
    setPlaying(false)
  }

  function read(lines: NarratedLine[]) {
    stop()
    setAudioError('')
    const queue = lines.map(line => ({ id: line.id, text: spokenText(line) })).filter(line => line.text)
    if (!queue.length) return
    const neural = neuralEnabled && neuralVoices.find(voice => voice.id === selectedVoiceId)
    if (neural) {
      const playback = new AbortController()
      neuralPlayback.current = playback
      setPlaying(true)
      void (async () => {
        const context = audioContext.current ??= new AudioContext()
        await playNeuralVoice({ context, queue, voice: neural.id, signal: playback.signal, cache: audioCache.current, highlight: setHighlight })
      })()
        .then(() => { if (neuralPlayback.current === playback) stop() })
        .catch(() => {
          if (neuralPlayback.current !== playback) return
          stop()
          setAudioError('Azure could not read this turn aloud. Try again or choose a browser voice.')
        })
      return
    }
    if (!engine) return
    const available = engine.getVoices()
    const voice = available.find(item => item.voiceURI === selectedVoiceId)
      ?? available.find(item => item.lang.toLowerCase() === tag && item.default)
      ?? available.find(item => item.lang.toLowerCase() === tag)
      ?? available.find(item => item.lang.toLowerCase().split('-')[0] === primaryLanguage)

    function speak(index: number) {
      const line = queue[index]
      if (!line) {
        stop()
        return
      }
      const utterance = new SpeechSynthesisUtterance(line.text)
      utterance.lang = nativeLanguage
      if (voice) utterance.voice = voice
      utterance.onstart = () => {
        if (current.current !== utterance) return
        setHighlight(line.id)
      }
      utterance.onend = () => {
        if (current.current !== utterance) return
        current.current = undefined
        setHighlight('')
        speak(index + 1)
      }
      utterance.onerror = () => {
        if (current.current !== utterance) return
        stop()
        setAudioError('Read aloud could not play. Try another voice or continue reading on screen.')
      }
      current.current = utterance
      engine?.speak(utterance)
    }
    setPlaying(true)
    speak(0)
  }

  return {
    available: Boolean(engine) || (neuralEnabled && Boolean(neuralVoices.length)),
    browserAvailable: Boolean(engine), neuralEnabled, neuralVoices, voices, voiceId: selectedVoiceId, playing, highlight, audioError, read, stop,
    selectVoice(id: string) {
      stop()
      setAudioError('')
      setVoiceId(id)
    },
  }
}
