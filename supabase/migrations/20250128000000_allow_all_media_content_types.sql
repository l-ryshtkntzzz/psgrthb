ALTER TABLE public.media_page_content
  ALTER COLUMN type SET DEFAULT 'music-video',
  DROP CONSTRAINT IF EXISTS media_page_content_type_check;

ALTER TABLE public.media_page_content
  ADD CONSTRAINT media_page_content_type_check
  CHECK (type IN ('music-video', 'audio-music', 'movie', 'tv-show', 'podcast', 'blog', 'image', 'document', 'contest'));
