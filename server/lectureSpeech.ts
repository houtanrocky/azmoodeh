import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin, ViteDevServer } from 'vite'
import { azureVoices, lectureSpeechPath } from '../src/lectureVoices'

const localHost = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i
const loopbackAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

function escapeXml(text: string) {
  return text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]!)
}

export function lectureSpeech({ key, region }: { key?: string; region?: string }): Plugin {
  const configured = Boolean(key && region && /^[a-z0-9]+$/.test(region))

  async function respond(req: IncomingMessage, res: ServerResponse) {
    const send = (status: number, data: object) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(data))
    }
    res.setHeader('Cache-Control', 'no-store')
    const host = req.headers.host ?? ''
    if (!localHost.test(host) || !loopbackAddresses.has(req.socket.remoteAddress ?? '')) return send(403, {})
    if (req.method === 'GET') return send(200, { available: configured })
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST')
      return send(405, {})
    }
    if (req.headers.origin !== `http://${host}` && req.headers.origin !== `https://${host}`) return send(403, {})
    if (!configured) return send(503, {})
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415, {})

    let body = ''
    let tooLarge = false
    try {
      req.setEncoding('utf8')
      for await (const chunk of req) {
        if (tooLarge) continue
        body += chunk
        if (Buffer.byteLength(body) > 16_384) tooLarge = true
      }
    } catch { return send(400, {}) }
    if (tooLarge) return send(413, {})

    let fields: { voice?: unknown; text?: unknown } | null
    try { fields = JSON.parse(body) }
    catch { return send(400, {}) }
    const voice = azureVoices.find(item => item.id === fields?.voice)
    const text = typeof fields?.text === 'string' ? fields.text.trim() : ''
    if (!voice || !text || text.length > 1_500 || /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(text)) return send(400, {})

    const controller = new AbortController()
    const abort = () => controller.abort()
    res.once('close', abort)
    try {
      const audio = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': key!,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
          'User-Agent': 'Stillroom',
        },
        body: `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${voice.locale}"><voice name="${voice.id}">${escapeXml(text)}</voice></speak>`,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]),
        redirect: 'error',
      })
      if (!audio.ok) {
        await audio.body?.cancel()
        return send(audio.status === 429 ? 429 : 502, {})
      }
      const buffer = Buffer.from(await audio.arrayBuffer())
      res.writeHead(200, { 'Content-Type': 'audio/mpeg' })
      res.end(buffer)
    } catch {
      if (!res.destroyed) send(502, {})
    } finally {
      res.off('close', abort)
    }
  }

  const install = (server: Pick<ViteDevServer, 'middlewares'>) => {
    server.middlewares.use(lectureSpeechPath, (req, res, next) => {
      if (req.url !== '' && req.url !== '/') return next()
      void respond(req, res)
    })
  }
  return { name: 'stillroom-lecture-speech', configureServer: install, configurePreviewServer: install }
}
