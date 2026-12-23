import { Router, type Response, type NextFunction } from 'express'
import { z } from 'zod'
import { prisma } from '../config/prisma'
import { verifyToken } from '../middlewares/auth.middleware'
import type { AuthenticatedRequest } from '../types'

export const musicRouter = Router()
musicRouter.use(verifyToken)

const playlistInput = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional().nullable(),
  isPublic: z.boolean().optional(),
})
const trackInput = z.object({
  provider: z.string().trim().min(1).max(40),
  providerTrackId: z.string().trim().min(1).max(180),
  title: z.string().trim().min(1).max(300),
  artistName: z.string().trim().min(1).max(300),
  albumName: z.string().trim().max(300).optional().nullable(),
  artworkUrl: z.string().url().max(2048).optional().nullable(),
  durationMs: z.number().int().positive().max(86_400_000).optional().nullable(),
})
const sendError = (res: Response, next: NextFunction, error: unknown) => {
  if (error instanceof z.ZodError) {
    res.status(400).json({ success: false, error: 'Validation failed', issues: error.issues })
    return
  }
  next(error)
}

musicRouter.get('/playlists', async (req: AuthenticatedRequest, res, next) => {
  try {
    const playlists = await prisma.musicPlaylist.findMany({
      where: { ownerId: req.user!.uid }, orderBy: { updatedAt: 'desc' },
      include: { tracks: { orderBy: { position: 'asc' }, include: { track: true } } },
    })
    res.json({ success: true, data: playlists })
  } catch (error) { next(error) }
})

musicRouter.post('/playlists', async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = playlistInput.parse(req.body)
    const playlist = await prisma.musicPlaylist.create({ data: { ...input, ownerId: req.user!.uid } })
    res.status(201).json({ success: true, data: playlist })
  } catch (error) { sendError(res, next, error) }
})

musicRouter.patch('/playlists/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = playlistInput.partial().parse(req.body)
    const result = await prisma.musicPlaylist.updateMany({ where: { id: req.params.id, ownerId: req.user!.uid }, data: input })
    if (!result.count) return res.status(404).json({ success: false, error: 'Playlist not found' })
    const playlist = await prisma.musicPlaylist.findUnique({ where: { id: req.params.id }, include: { tracks: { orderBy: { position: 'asc' }, include: { track: true } } } })
    res.json({ success: true, data: playlist })
  } catch (error) { sendError(res, next, error) }
})

musicRouter.delete('/playlists/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const result = await prisma.musicPlaylist.deleteMany({ where: { id: req.params.id, ownerId: req.user!.uid } })
    if (!result.count) return res.status(404).json({ success: false, error: 'Playlist not found' })
    res.status(204).end()
  } catch (error) { next(error) }
})

musicRouter.post('/playlists/:id/tracks', async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = trackInput.parse(req.body)
    const playlist = await prisma.musicPlaylist.findFirst({ where: { id: req.params.id, ownerId: req.user!.uid } })
    if (!playlist) return res.status(404).json({ success: false, error: 'Playlist not found' })
    const entry = await prisma.$transaction(async (tx) => {
      const track = await tx.musicTrack.upsert({
        where: { provider_providerTrackId: { provider: input.provider, providerTrackId: input.providerTrackId } },
        create: input,
        update: { title: input.title, artistName: input.artistName, albumName: input.albumName, artworkUrl: input.artworkUrl, durationMs: input.durationMs },
      })
      const last = await tx.musicPlaylistTrack.aggregate({ where: { playlistId: playlist.id }, _max: { position: true } })
      return tx.musicPlaylistTrack.upsert({
        where: { playlistId_trackId: { playlistId: playlist.id, trackId: track.id } },
        create: { playlistId: playlist.id, trackId: track.id, position: (last._max.position ?? -1) + 1 },
        update: {},
        include: { track: true },
      })
    })
    res.status(201).json({ success: true, data: entry })
  } catch (error) { sendError(res, next, error) }
})

musicRouter.delete('/playlists/:id/tracks/:trackId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const playlist = await prisma.musicPlaylist.findFirst({ where: { id: req.params.id, ownerId: req.user!.uid } })
    if (!playlist) return res.status(404).json({ success: false, error: 'Playlist not found' })
    await prisma.musicPlaylistTrack.deleteMany({ where: { playlistId: playlist.id, track: { providerTrackId: req.params.trackId } } })
    res.status(204).end()
  } catch (error) { next(error) }
})

musicRouter.put('/playlists/:id/tracks/order', async (req: AuthenticatedRequest, res, next) => {
  try {
    const { trackIds } = z.object({ trackIds: z.array(z.string().min(1).max(180)).max(250) }).parse(req.body)
    if (new Set(trackIds).size !== trackIds.length) return res.status(400).json({ success: false, error: 'Duplicate track ids are not allowed' })
    const playlist = await prisma.musicPlaylist.findFirst({ where: { id: req.params.id, ownerId: req.user!.uid } })
    if (!playlist) return res.status(404).json({ success: false, error: 'Playlist not found' })
    await prisma.$transaction(async (tx) => {
      const entries = await tx.musicPlaylistTrack.findMany({ where: { playlistId: playlist.id, track: { providerTrackId: { in: trackIds } } }, select: { trackId: true, track: { select: { providerTrackId: true } } } })
      if (entries.length !== trackIds.length) throw new Error('TRACK_SET_MISMATCH')
      const trackIdsByProviderId = new Map(entries.map((entry) => [entry.track.providerTrackId, entry.trackId]))
      await tx.musicPlaylistTrack.deleteMany({ where: { playlistId: playlist.id } })
      if (trackIds.length) await tx.musicPlaylistTrack.createMany({ data: trackIds.map((providerTrackId, position) => ({ playlistId: playlist.id, trackId: trackIdsByProviderId.get(providerTrackId)!, position })) })
    })
    res.json({ success: true })
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ success: false, error: 'Validation failed', issues: error.issues })
    if (error instanceof Error && error.message === 'TRACK_SET_MISMATCH') return res.status(400).json({ success: false, error: 'Track order must contain every playlist track exactly once' })
    next(error)
  }
})
