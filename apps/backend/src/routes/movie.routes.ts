import { Router, Request, Response } from 'express'
import { z } from 'zod'
import { prisma } from '../config/prisma'
import { cacheResponse } from '../resilience/inMemoryCache'
import { mutationLimiter, publicReadLimiter } from '../middlewares/rateLimiter.middleware'
import { verifyToken } from '../middlewares/auth.middleware'
import { MovieIngestionService } from '../services/movieIngestion.service'
import type { AuthenticatedRequest } from '../types'

export const movieRouter = Router()

const movieReferenceFields = z.object({
  movieId: z.string().uuid().optional(),
  slug: z.string().trim().min(1).max(180).optional(),
  tmdbId: z.number().int().positive().optional(),
})
const movieReferenceSchema = movieReferenceFields.refine((value) => Boolean(value.movieId || value.slug || value.tmdbId), {
  message: 'A movieId, slug, or tmdbId is required',
})

const watchProgressSchema = movieReferenceFields.extend({
  progressSeconds: z.number().int().min(0).max(86_400),
  durationSeconds: z.number().int().positive().max(86_400),
  episodeIndex: z.number().int().min(0).max(10_000).nullable().optional(),
}).refine((value) => Boolean(value.movieId || value.slug || value.tmdbId), {
  message: 'A movieId, slug, or tmdbId is required',
}).refine((value) => value.progressSeconds <= value.durationSeconds, {
    message: 'Progress cannot exceed the movie duration',
    path: ['progressSeconds'],
  })

async function findPublishedMovie(reference: z.infer<typeof movieReferenceSchema>) {
  const where = { status: 'published', deletedAt: null }
  if (reference.slug) {
    return prisma.movie.findFirst({ where: { ...where, slug: reference.slug } })
  }
  if (reference.movieId) {
    return prisma.movie.findFirst({ where: { ...where, id: reference.movieId } })
  }
  return prisma.movie.findFirst({ where: { ...where, tmdbId: reference.tmdbId } })
}

const toPersonalMovie = (movie: {
  id: string
  slug: string
  tmdbId: number | null
  titleVi: string
  titleOrigin: string | null
  posterUrl: string
  backdropUrl: string
}) => ({
  id: movie.id,
  slug: movie.slug,
  tmdbId: movie.tmdbId,
  title: movie.titleVi,
  titleOrigin: movie.titleOrigin,
  posterUrl: movie.posterUrl,
  backdropUrl: movie.backdropUrl,
})

// Apply high-concurrency public read rate limiting (15,000 req/15m)
movieRouter.use(publicReadLimiter)

/** Personal movie data is always scoped to the authenticated account. */
movieRouter.get('/me/watchlist', verifyToken, async (req: AuthenticatedRequest, res, next) => {
  try {
    const items = await prisma.watchlist.findMany({
      where: { userId: req.user!.uid, movie: { status: 'published', deletedAt: null } },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { movie: { select: { id: true, slug: true, tmdbId: true, titleVi: true, titleOrigin: true, posterUrl: true, backdropUrl: true } } },
    })
    res.json({ success: true, data: items.map((item) => ({ ...toPersonalMovie(item.movie), createdAt: item.createdAt })) })
  } catch (error) { next(error) }
})

movieRouter.put('/me/watchlist', verifyToken, mutationLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const reference = movieReferenceSchema.parse(req.body)
    const movie = await findPublishedMovie(reference)
    if (!movie) return res.status(404).json({ success: false, error: 'Published movie not found' })

    const item = await prisma.watchlist.upsert({
      where: { userId_movieId: { userId: req.user!.uid, movieId: movie.id } },
      create: { userId: req.user!.uid, movieId: movie.id },
      update: {},
      include: { movie: { select: { id: true, slug: true, tmdbId: true, titleVi: true, titleOrigin: true, posterUrl: true, backdropUrl: true } } },
    })
    res.status(200).json({ success: true, data: { ...toPersonalMovie(item.movie), createdAt: item.createdAt } })
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ success: false, error: 'Validation failed', issues: error.issues })
    next(error)
  }
})

movieRouter.delete('/me/watchlist', verifyToken, mutationLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const reference = movieReferenceSchema.parse(req.body)
    const movie = await findPublishedMovie(reference)
    if (!movie) return res.status(404).json({ success: false, error: 'Published movie not found' })
    await prisma.watchlist.deleteMany({ where: { userId: req.user!.uid, movieId: movie.id } })
    res.status(204).end()
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ success: false, error: 'Validation failed', issues: error.issues })
    next(error)
  }
})

movieRouter.get('/me/progress', verifyToken, async (req: AuthenticatedRequest, res, next) => {
  try {
    const items = await prisma.watchHistory.findMany({
      where: { userId: req.user!.uid, movie: { status: 'published', deletedAt: null } },
      orderBy: { lastWatchedAt: 'desc' },
      take: 100,
      include: { movie: { select: { id: true, slug: true, tmdbId: true, titleVi: true, titleOrigin: true, posterUrl: true, backdropUrl: true } } },
    })
    res.json({ success: true, data: items.map((item) => ({
      ...toPersonalMovie(item.movie),
      progressSeconds: item.progressSeconds,
      durationSeconds: item.durationSeconds,
      episodeIndex: item.episodeIndex,
      percentage: item.percentage,
      completed: item.completed,
      lastWatchedAt: item.lastWatchedAt,
    })) })
  } catch (error) { next(error) }
})

movieRouter.put('/me/progress', verifyToken, mutationLimiter, async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = watchProgressSchema.parse(req.body)
    const movie = await findPublishedMovie(input)
    if (!movie) return res.status(404).json({ success: false, error: 'Published movie not found' })

    const percentage = Math.min(100, Math.floor((input.progressSeconds / input.durationSeconds) * 100))
    const progress = await prisma.watchHistory.upsert({
      where: { userId_movieId: { userId: req.user!.uid, movieId: movie.id } },
      create: {
        userId: req.user!.uid,
        movieId: movie.id,
        progressSeconds: input.progressSeconds,
        durationSeconds: input.durationSeconds,
        episodeIndex: input.episodeIndex ?? null,
        percentage,
        completed: percentage >= 95,
        lastWatchedAt: new Date(),
      },
      update: {
        progressSeconds: input.progressSeconds,
        durationSeconds: input.durationSeconds,
        episodeIndex: input.episodeIndex ?? null,
        percentage,
        completed: percentage >= 95,
        lastWatchedAt: new Date(),
      },
    })
    res.json({ success: true, data: { movie: toPersonalMovie(movie), progressSeconds: progress.progressSeconds, durationSeconds: progress.durationSeconds, episodeIndex: progress.episodeIndex, percentage: progress.percentage, completed: progress.completed, lastWatchedAt: progress.lastWatchedAt } })
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ success: false, error: 'Validation failed', issues: error.issues })
    next(error)
  }
})

/**
 * GET /api/movies
 * High-performance public movie catalog with L1 LRU Cache & ETag 304 support
 */
movieRouter.get('/', cacheResponse(60, 'movies'), async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10) || 1)
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '20', 10) || 20))
  const skip = (page - 1) * limit

  const rawSearch = (req.query.search as string)?.trim() || ''
  const search = rawSearch.substring(0, 100).replace(/[\0\x08\x09\x1a\n\r"'\\]/g, '')
  const genre = (req.query.genre as string)?.trim() || ''
  const type = (req.query.type as string)?.trim() || ''
  const isTheatrical = req.query.isTheatrical === 'true'

  try {
    const where: any = {
      deletedAt: null,
      status: 'published',
    }

    if (search) {
      where.OR = [
        { titleVi: { contains: search, mode: 'insensitive' } },
        { titleOrigin: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (type && type !== 'all') where.type = type
    if (isTheatrical) where.isTheatrical = true
    if (genre && genre !== 'all') {
      where.genres = {
        some: {
          genre: {
            slug: genre,
          },
        },
      }
    }

    const [movies, total] = await Promise.all([
      prisma.movie.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isFeatured: 'desc' }, { releaseYear: 'desc' }, { createdAt: 'desc' }],
        include: {
          genres: { include: { genre: true } },
          categories: { include: { category: true } },
        },
      }),
      prisma.movie.count({ where }),
    ])

    res.status(200).json({
      success: true,
      data: {
        movies: movies.map((m) => ({
          ...m,
          viewCount: Number(m.viewCount),
          genres: m.genres.map((g) => g.genre),
          categories: m.categories.map((c) => c.category),
        })),
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
    })
  } catch {
    // Graceful fallback to in-memory catalog when PostgreSQL is offline
    const fallbackMovies = MovieIngestionService.getInMemoryCatalog().filter((m) => {
      if (m.status !== 'published') return false
      if (type && type !== 'all' && m.type !== type) return false
      if (isTheatrical && !m.isTheatrical) return false
      if (genre && genre !== 'all' && !m.genreIds.includes(genre)) return false
      if (search) {
        const q = search.toLowerCase()
        const match =
          m.titleVi.toLowerCase().includes(q) ||
          (m.titleOrigin || '').toLowerCase().includes(q) ||
          m.slug.toLowerCase().includes(q)
        if (!match) return false
      }
      return true
    })

    const sliced = fallbackMovies.slice(skip, skip + limit).map((m) => ({
      ...m,
      id: m.slug,
      viewCount: 0,
      genres: (m.genreIds || []).map((g) => ({ id: g, slug: g })),
      categories: (m.categoryIds || []).map((c) => ({ id: c, slug: c })),
    }))

    res.status(200).json({
      success: true,
      data: {
        movies: sliced,
        pagination: {
          total: fallbackMovies.length,
          page,
          limit,
          totalPages: Math.ceil(fallbackMovies.length / limit),
        },
      },
    })
  }
})

/**
 * GET /api/movies/banners
 * Active cinematic banners for hero slider with 120s L1 Cache
 */
movieRouter.get('/banners', cacheResponse(120, 'banners'), async (_req: Request, res: Response) => {
  try {
    const banners = await prisma.banner.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: 'asc' },
    })
    res.status(200).json({ success: true, data: banners })
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

/**
 * GET /api/movies/:slug
 * Single movie details with episode list
 */
movieRouter.get('/:slug', cacheResponse(60, 'movies'), async (req: Request, res: Response) => {
  try {
    const { slug } = req.params

    const movie = await prisma.movie.findUnique({
      where: { slug },
      include: {
        genres: { include: { genre: true } },
        categories: { include: { category: true } },
        episodes: {
          // Preserve metadata rows for reconciliation while keeping unplayable,
          // provider-removed episode shells out of the public player response.
          where: { sources: { some: {} } },
          include: { sources: true },
          orderBy: { episodeNumber: 'asc' },
        },
      },
    })

    if (!movie || movie.deletedAt || movie.status !== 'published') {
      res.status(404).json({ success: false, error: 'Phim không tồn tại hoặc đã ngừng chiếu' })
      return
    }

    res.status(200).json({
      success: true,
      data: {
        ...movie,
        viewCount: Number(movie.viewCount),
        genres: movie.genres.map((g) => g.genre),
        categories: movie.categories.map((c) => c.category),
      },
    })
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})
