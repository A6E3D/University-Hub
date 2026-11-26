// Owner: Muhammad Abeed Hassan. Club image uploads to Supabase Storage.
//
// Decisions (full list: docs/club-page-decisions.md):
// - The browser uploads straight to the `club-media` bucket with the user's own
//   Supabase session, then saves the public URL through our API. Files never
//   go through FastAPI, so no new backend dependency and no service key.
// - Who may upload is enforced by the bucket's Postgres policies
//   (backend/sql/2026-11-24-abeed-club-media-storage.sql): only executives of
//   that club can write into clubs/<id>/. The checks below are only for
//   friendly messages before a pointless upload.
// - Files get a random name, never the user's own file name: no clashes,
//   nothing personal leaks into the URL, and a new upload is a new URL, so
//   browsers never show a cached old picture.
import { supabase } from '@/lib/supabase'

const BUCKET = 'club-media'
/** Photos allowed per club gallery. Must match CLUB_MEDIA_LIMIT in
 * backend/src/backend/models/club.py. Shared by the gallery and the live-event
 * "Add photos" shortcut. */
export const PHOTO_LIMIT = 30
/** Must match the bucket's file_size_limit in the SQL file. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
/** Must match the bucket's allowed_mime_types. */
const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}
/** For the file picker's `accept`, so the dialog only offers images we take. */
export const ACCEPTED_IMAGE_TYPES = Object.keys(TYPES).join(',')

export type ImageFolder = 'logo' | 'cover' | 'gallery'

/** A message to show if the file can't be uploaded, otherwise null. */
export function checkImageFile(file: File): string | null {
  if (!(file.type in TYPES)) return `${file.name} isn't a JPG, PNG, WebP or GIF image.`
  if (file.size > MAX_IMAGE_BYTES) return `${file.name} is over 5 MB. Try a smaller image.`
  return null
}

/** Uploads one image and returns its public https URL. */
export async function uploadClubImage(clubId: number, folder: ImageFolder, file: File): Promise<string> {
  const problem = checkImageFile(file)
  if (problem) throw new Error(problem)
  const path = `clubs/${clubId}/${folder}/${crypto.randomUUID()}.${TYPES[file.type]}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type,
    // Random names never collide, so never overwrite by accident.
    upsert: false,
    // Safe to cache for a year: a changed picture always gets a new URL.
    cacheControl: '31536000',
  })
  if (error) {
    // The most likely cause in development: the storage SQL file wasn't run
    // in this developer's own Supabase project yet.
    throw new Error(
      error.message.includes('not found')
        ? 'Photo storage isn’t set up yet. Run backend/sql/2026-11-24-abeed-club-media-storage.sql in Supabase.'
        : `Upload failed: ${error.message}`,
    )
  }
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

/** Deletes a file we uploaded, after its record is gone (photo deleted, logo
 * replaced). Best effort: URLs outside the bucket (seeded demo photos) are
 * ignored, and a failure only leaves an unused file behind, so it never
 * blocks the user. */
export async function removeClubImage(url: string | null | undefined): Promise<void> {
  if (!url) return
  const prefix = supabase.storage.from(BUCKET).getPublicUrl('').data.publicUrl
  if (!url.startsWith(prefix)) return
  const path = decodeURIComponent(url.slice(prefix.length).replace(/^\/+/, ''))
  await supabase.storage.from(BUCKET).remove([path]).catch(() => undefined)
}
