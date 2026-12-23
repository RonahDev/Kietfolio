CREATE TABLE "external_reading_progress" (
    "user_id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "external_story_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "external_reading_progress_pkey" PRIMARY KEY ("user_id", "provider", "external_story_id")
);

CREATE INDEX "external_reading_progress_user_id_updated_at_idx"
    ON "external_reading_progress"("user_id", "updated_at" DESC);

ALTER TABLE "external_reading_progress"
    ADD CONSTRAINT "external_reading_progress_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
