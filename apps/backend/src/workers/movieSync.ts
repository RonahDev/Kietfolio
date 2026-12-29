import { prisma } from '../config/prisma'
import { runScheduledMovieSync } from '../services/scheduledMovieSync.service'

if (process.env.KIETFOLIO_PROCESS_ROLE !== 'movie-sync' || !process.env.DATABASE_URL) {
  throw new Error('Movie worker requires its process role and DATABASE_URL.')
}

// Exit before the nine-minute lease expires, including a stalled provider/DB.
const deadline = setTimeout(() => {
  console.error('Movie sync exceeded its seven-minute execution budget.')
  process.exit(1)
}, 7 * 60 * 1000)

runScheduledMovieSync(process.env.MOVIE_SYNC_SLUG?.trim() || undefined)
  .then((result) => console.log(JSON.stringify(result)))
  .catch(() => {
    console.error('Movie sync failed. Check provider availability and database connectivity.')
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
    clearTimeout(deadline)
  })
