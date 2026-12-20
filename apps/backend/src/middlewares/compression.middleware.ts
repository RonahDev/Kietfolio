import { Request, Response, NextFunction } from 'express'
import zlib from 'node:zlib'

function acceptedEncoding(header: string, encoding: string): boolean {
  let wildcardQuality: number | undefined
  for (const entry of header.split(',')) {
    const [name, ...params] = entry.trim().toLowerCase().split(';')
    const quality = params.find((param) => param.trim().startsWith('q='))
    const value = quality ? Number(quality.trim().slice(2)) : 1
    if (name === encoding) return value > 0
    if (name === '*') wildcardQuality = value
  }
  return (wildcardQuality ?? 0) > 0
}

/** Compress eligible text responses without blocking the Node event loop. */
export function compressionMiddleware(req: Request, res: Response, next: NextFunction): void {
  const acceptEncoding = req.headers['accept-encoding'] || ''
  const encoding = acceptedEncoding(acceptEncoding, 'gzip')
    ? 'gzip'
    : acceptedEncoding(acceptEncoding, 'deflate')
      ? 'deflate'
      : null

  if (!encoding || req.method === 'HEAD') return next()

  const originalSend = res.send.bind(res)
  res.send = function (body: unknown): Response {
    if (
      res.headersSent ||
      res.statusCode === 204 ||
      res.statusCode === 304 ||
      res.getHeader('Content-Encoding') ||
      res.getHeader('Content-Range')
    ) {
      return originalSend(body)
    }

    let buffer: Buffer | null = null
    if (Buffer.isBuffer(body)) {
      buffer = body
    } else if (typeof body === 'string') {
      buffer = Buffer.from(body, 'utf8')
    } else if (body !== null && typeof body === 'object') {
      buffer = Buffer.from(JSON.stringify(body), 'utf8')
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
    }

    if (!buffer || buffer.length < 512) return originalSend(body)

    const contentType = String(res.getHeader('Content-Type') || '')
    if (!/^(text\/|application\/(json|javascript|xml|.+\+json))/.test(contentType)) {
      return originalSend(body)
    }

    res.vary('Accept-Encoding')
    const compress = encoding === 'gzip' ? zlib.gzip : zlib.deflate
    compress(buffer, { level: zlib.constants.Z_DEFAULT_COMPRESSION }, (error, compressed) => {
      if (error) {
        originalSend(body)
        return
      }
      res.setHeader('Content-Encoding', encoding)
      res.removeHeader('Content-Length')
      originalSend(compressed)
    })

    return res
  }

  next()
}
