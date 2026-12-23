import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../config/prisma'
import { verifyToken } from '../middlewares/auth.middleware'
import type { AuthenticatedRequest } from '../types'

export const readingRouter = Router()
readingRouter.use(verifyToken)

const progressInput = z.object({
  chapterId: z.string().uuid().nullable().optional(),
  position: z.number().int().min(0).max(10_000_000),
})
const externalProvider = z.enum(['catalog', 'anilist'])
const externalStoryKey = z.string().regex(/^[A-Za-z0-9._-]{1,180}$/)
const externalProgressInput = z.object({
  position: z.number().int().min(0).max(10_000_000),
})

readingRouter.get('/progress', async (req: AuthenticatedRequest, res, next) => {
  try {
    const [items, externalItems] = await Promise.all([
      prisma.readingProgress.findMany({
      where: { userId: req.user!.uid, story: { status: 'published', deletedAt: null } }, orderBy: { updatedAt: 'desc' },
      include: { story: true, chapter: { where: { status: 'published' } } },
      }),
      prisma.externalReadingProgress.findMany({
        where: { userId: req.user!.uid },
        orderBy: { updatedAt: 'desc' },
      }),
    ])
    const data = [
      ...items.map((item) => ({ provider: 'catalog' as const, storyKey: item.story.slug, position: item.position, updatedAt: item.updatedAt })),
      ...externalItems.map((item) => ({ provider: item.provider as 'catalog' | 'anilist', storyKey: item.externalStoryId, position: item.position, updatedAt: item.updatedAt })),
    ].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    res.json({ success: true, data })
  } catch (error) { next(error) }
})

readingRouter.put('/external/:provider/:storyKey/progress', async (req: AuthenticatedRequest, res, next) => {
  try {
    const provider = externalProvider.parse(req.params.provider)
    const storyKey = externalStoryKey.parse(req.params.storyKey)
    const input = externalProgressInput.parse(req.body)
    const progress = await prisma.externalReadingProgress.upsert({
      where: {
        userId_provider_externalStoryId: {
          userId: req.user!.uid,
          provider,
          externalStoryId: storyKey,
        },
      },
      create: { userId: req.user!.uid, provider, externalStoryId: storyKey, position: input.position },
      update: { position: input.position },
    })
    res.json({ success: true, data: { provider, storyKey: progress.externalStoryId, position: progress.position, updatedAt: progress.updatedAt } })
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ success: false, error: 'Validation failed', issues: error.issues })
    next(error)
  }
})

readingRouter.delete('/external/:provider/:storyKey/progress', async (req: AuthenticatedRequest, res, next) => {
  try {
    const provider = externalProvider.parse(req.params.provider)
    const storyKey = externalStoryKey.parse(req.params.storyKey)
    await prisma.externalReadingProgress.deleteMany({
      where: { userId: req.user!.uid, provider, externalStoryId: storyKey },
    })
    res.status(204).end()
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ success: false, error: 'Validation failed', issues: error.issues })
    next(error)
  }
})

readingRouter.put('/stories/:storyId/progress', async (req: AuthenticatedRequest, res, next) => {
  try {
    const input = progressInput.parse(req.body)
    const story = await prisma.story.findFirst({ where: { OR: [{ id: req.params.storyId }, { slug: req.params.storyId }], status: 'published', deletedAt: null }, select: { id: true } })
    if (!story) return res.status(404).json({ success: false, error: 'Story not found' })

    if (input.chapterId) {
      const chapter = await prisma.storyChapter.findFirst({
        where: { id: input.chapterId, storyId: story.id, status: 'published' }, select: { id: true },
      })
      if (!chapter) return res.status(404).json({ success: false, error: 'Published chapter not found in this story' })
    }

    const progress = await prisma.readingProgress.upsert({
      where: { userId_storyId: { userId: req.user!.uid, storyId: story.id } },
      create: { userId: req.user!.uid, storyId: story.id, chapterId: input.chapterId ?? null, position: input.position },
      update: { chapterId: input.chapterId ?? null, position: input.position },
      include: { chapter: true },
    })
    res.json({ success: true, data: progress })
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ success: false, error: 'Validation failed', issues: error.issues })
    next(error)
  }
})

readingRouter.delete('/stories/:storyId/progress', async (req: AuthenticatedRequest, res, next) => {
  try {
    const story = await prisma.story.findFirst({ where: { OR: [{ id: req.params.storyId }, { slug: req.params.storyId }], deletedAt: null }, select: { id: true } })
    if (story) await prisma.readingProgress.deleteMany({ where: { userId: req.user!.uid, storyId: story.id } })
    res.status(204).end()
  } catch (error) { next(error) }
})
