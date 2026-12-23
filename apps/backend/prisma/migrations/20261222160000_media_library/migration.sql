CREATE TABLE "music_tracks" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_track_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "artist_name" TEXT NOT NULL,
    "album_name" TEXT,
    "artwork_url" TEXT,
    "duration_ms" INTEGER,
    "playback_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "music_tracks_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "music_playlists" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "music_playlists_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "music_playlist_tracks" (
    "playlist_id" TEXT NOT NULL,
    "track_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "music_playlist_tracks_pkey" PRIMARY KEY ("playlist_id", "track_id")
);
CREATE TABLE "stories" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "synopsis" TEXT,
    "cover_url" TEXT,
    "author_name" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "stories_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "story_chapters" (
    "id" TEXT NOT NULL,
    "story_id" TEXT NOT NULL,
    "chapter_number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "page_urls" JSONB,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "story_chapters_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "reading_progress" (
    "user_id" TEXT NOT NULL,
    "story_id" TEXT NOT NULL,
    "chapter_id" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "reading_progress_pkey" PRIMARY KEY ("user_id", "story_id")
);
CREATE UNIQUE INDEX "music_tracks_provider_provider_track_id_key" ON "music_tracks"("provider", "provider_track_id");
CREATE INDEX "music_tracks_title_idx" ON "music_tracks"("title");
CREATE INDEX "music_playlists_owner_id_updated_at_idx" ON "music_playlists"("owner_id", "updated_at" DESC);
CREATE INDEX "music_playlists_is_public_updated_at_idx" ON "music_playlists"("is_public", "updated_at" DESC);
CREATE UNIQUE INDEX "music_playlist_tracks_playlist_id_position_key" ON "music_playlist_tracks"("playlist_id", "position");
CREATE INDEX "music_playlist_tracks_track_id_idx" ON "music_playlist_tracks"("track_id");
CREATE UNIQUE INDEX "stories_slug_key" ON "stories"("slug");
CREATE INDEX "stories_status_published_at_idx" ON "stories"("status", "published_at" DESC);
CREATE UNIQUE INDEX "story_chapters_story_id_chapter_number_key" ON "story_chapters"("story_id", "chapter_number");
CREATE UNIQUE INDEX "story_chapters_story_id_id_key" ON "story_chapters"("story_id", "id");
CREATE INDEX "story_chapters_story_id_status_chapter_number_idx" ON "story_chapters"("story_id", "status", "chapter_number" DESC);
CREATE INDEX "reading_progress_story_id_updated_at_idx" ON "reading_progress"("story_id", "updated_at" DESC);
ALTER TABLE "music_playlists" ADD CONSTRAINT "music_playlists_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "music_playlist_tracks" ADD CONSTRAINT "music_playlist_tracks_playlist_id_fkey" FOREIGN KEY ("playlist_id") REFERENCES "music_playlists"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "music_playlist_tracks" ADD CONSTRAINT "music_playlist_tracks_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "music_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "story_chapters" ADD CONSTRAINT "story_chapters_story_id_fkey" FOREIGN KEY ("story_id") REFERENCES "stories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reading_progress" ADD CONSTRAINT "reading_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reading_progress" ADD CONSTRAINT "reading_progress_story_id_fkey" FOREIGN KEY ("story_id") REFERENCES "stories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reading_progress" ADD CONSTRAINT "reading_progress_story_id_chapter_id_fkey" FOREIGN KEY ("story_id", "chapter_id") REFERENCES "story_chapters"("story_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
