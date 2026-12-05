-- PollSentry — 3 Private Supabase Storage Buckets (photos, videos, voice)
-- Voters never get direct unauthenticated bucket links; playback/viewing goes through signed URLs or the app.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'photos',
    'photos',
    false,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
  ),
  (
    'videos',
    'videos',
    false,
    52428800,
    array['video/mp4', 'video/webm', 'video/quicktime']
  ),
  (
    'voice',
    'voice',
    false,
    15728640,
    array['audio/webm', 'audio/wav', 'audio/x-wav', 'audio/mpeg', 'audio/ogg', 'audio/mp4', 'video/webm']
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Restrict direct object reads/writes to authenticated users (service_role / signed URLs for playback)
create policy "Authenticated upload to photos bucket"
on storage.objects for insert to authenticated
with check (bucket_id = 'photos');

create policy "Authenticated upload to videos bucket"
on storage.objects for insert to authenticated
with check (bucket_id = 'videos');

create policy "Authenticated upload to voice bucket"
on storage.objects for insert to authenticated
with check (bucket_id = 'voice');
