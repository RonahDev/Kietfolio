-- Add resume metadata without changing or removing existing watch history.
ALTER TABLE "watch_history"
  ADD COLUMN "duration_seconds" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "episode_index" INTEGER;

CREATE INDEX "watch_history_user_id_last_watched_at_idx"
  ON "watch_history"("user_id", "last_watched_at" DESC);
