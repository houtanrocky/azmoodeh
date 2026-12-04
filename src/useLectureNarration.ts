import { useEffect, useRef, useState } from 'react'
import type { TeacherLine } from './lecture'
import { azureVoices, lectureSpeechPath } from './lectureVoices'

export type NarratedLine = TeacherLine & { id: string; student?: boolean; classmateId?: string; seat?: number }
type SpokenLine = Pick<NarratedLine, 'id' | 'text' | 'student' | 'seat'>
const localOrigins = new Set(['localhost', '127.0.0.1', '[::1]'])

export function spokenText(line: TeacherLine) {
  return line.speech ?? line.text
    .replace(/\$\$[\s\S]+?\$\$|\$[^$\n]+\$/g, ' ')
    .replace(/!?\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`#~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function speechStartingAt(line: TeacherLine, selected: string, before: string) {
  const word = selected.trim().match(/[\p{L}\p{M}\p{N}\u200c]+/u)?.[0]?.toLowerCase()
  if (!word) return undefined
  const speech = spokenText(line)
  const matches = (text: string) => Array.from(text.matchAll(/[\p{L}\p{M}\p{N}\u200c]+/gu)).filter(match => match[0].toLowerCase() === word)
  const occurrences = matches(speech)
  const index = occurrences[Math.min(matches(before).length, occurrences.length - 1)]?.index
  return index === undefined ? undefined : speech.slice(index)
}

async function playNeuralVoice({
  context, queue, voice, studentVoice, signal, cache, highlight,
}: {
  context: AudioContext
  queue: SpokenLine[]
  voice: string
  studentVoice?: string
  signal: AbortSignal
  cache: Map<string, AudioBuffer>
  highlight: (id: string) => void
}) {
  await context.resume()
  signal.throwIfAborted()

  async function load(line: SpokenLine) {
    const voiceId = line.student && studentVoice ? studentVoice : voice
    const key = JSON.stringify([voiceId, line.text])
    const cached = cache.get(key)
    if (cached) return cached
    const response = await fetch(lectureSpeechPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voice: voiceId, text: line.text }),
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
  const [paused, setPaused] = useState(false)
  const [highlight, setHighlight] = useState('')
  const [position, setPosition] = useState('')
  const [audioError, setAudioError] = useState('')
  const current = useRef<SpeechSynthesisUtterance>()
  const neuralPlayback = useRef<AbortController>()
  const audioContext = useRef<AudioContext>()
  const audioCache = useRef(new Map<string, AudioBuffer>())
  const nativeLanguage = language ?? document.documentElement.lang
  const tag = nativeLanguage.toLowerCase()
  const primaryLanguage = tag.split('-')[0]
  const neuralVoices = azureVoices.filter(voice => voice.locale.toLowerCase().startsWith(primaryLanguage + '-'))
  const languageVoices = primaryLanguage === 'fa' ? voices.filter(voice => voice.lang.toLowerCase().split('-')[0] === 'fa') : voices
  const validSelection = languageVoices.some(voice => voice.voiceURI === voiceId) || (neuralEnabled && neuralVoices.some(voice => voice.id === voiceId))
  const selectedVoiceId = validSelection ? voiceId : ((!engine || (primaryLanguage === 'fa' && !languageVoices.length)) && neuralEnabled ? neuralVoices[0]?.id ?? '' : '')
  const missingPersianVoice = primaryLanguage === 'fa' && !languageVoices.length && !(neuralEnabled && neuralVoices.length)
  const previousLanguage = useRef(nativeLanguage)

  useEffect(() => {
    if (previousLanguage.current !== nativeLanguage) {
      stop(true)
      setVoiceId('')
      previousLanguage.current = nativeLanguage
    }
  }, [nativeLanguage])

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
        if (engine.paused) engine.resume()
      }
    }
  }, [engine])

  function showHighlight(id: string) {
    setHighlight(id)
    if (id) setPosition(id)
  }

  function stop(clearPosition = false) {
    neuralPlayback.current?.abort()
    neuralPlayback.current = undefined
    if (current.current) {
      current.current = undefined
      engine?.cancel()
      if (engine?.paused) engine.resume()
    }
    setHighlight('')
    setPlaying(false)
    setPaused(false)
    if (clearPosition) setPosition('')
  }

  function togglePause() {
    if (!playing) return
    if (neuralPlayback.current && audioContext.current) {
      const context = audioContext.current
      void (paused ? context.resume() : context.suspend()).catch(() => {})
    } else if (paused) engine?.resume()
    else engine?.pause()
    setPaused(!paused)
  }

  function read(lines: NarratedLine[]) {
    stop()
    setAudioError('')
    const queue = lines.map(line => ({ id: line.id, text: spokenText(line), student: line.student, seat: line.seat })).filter(line => line.text)
    if (!queue.length) return
    setPosition(queue[0].id)
    const neural = neuralEnabled && neuralVoices.find(voice => voice.id === selectedVoiceId)
    if (neural) {
      const playback = new AbortController()
      neuralPlayback.current = playback
      setPlaying(true)
      void (async () => {
        const context = audioContext.current ??= new AudioContext()
        const studentVoice = neuralVoices.find(voice => voice.id !== neural.id)?.id
        await playNeuralVoice({ context, queue, voice: neural.id, studentVoice, signal: playback.signal, cache: audioCache.current, highlight: showHighlight })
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
    if (primaryLanguage === 'fa' && !voice) {
      setAudioError('No Persian voice is available. Install a Persian system voice or configure Azure Speech, then reload the page.')
      return
    }
    const studentVoices = available.filter(item => item.voiceURI !== voice?.voiceURI
      && item.lang.toLowerCase().split('-')[0] === primaryLanguage)

    function speak(index: number) {
      const line = queue[index]
      if (!line) {
        stop()
        return
      }
      const utterance = new SpeechSynthesisUtterance(line.text)
      utterance.lang = nativeLanguage
      const studentVoice = studentVoices.length ? studentVoices[(line.seat ?? 0) % studentVoices.length] : undefined
      const speaker = line.student ? studentVoice ?? voice : voice
      if (speaker) utterance.voice = speaker
      if (line.student && !studentVoice) utterance.pitch = 1.12
      utterance.onstart = () => {
        if (current.current !== utterance) return
        showHighlight(line.id)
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
    available: !missingPersianVoice && (Boolean(engine) || (neuralEnabled && Boolean(neuralVoices.length))),
    missingPersianVoice,
    browserAvailable: Boolean(engine) && (primaryLanguage !== 'fa' || languageVoices.length > 0), neuralEnabled, neuralVoices, voices: languageVoices, voiceId: selectedVoiceId,
    playing, paused, highlight, position, audioError, read, stop, togglePause,
    selectVoice(id: string) {
      stop()
      setAudioError('')
      setVoiceId(id)
    },
  }
}
