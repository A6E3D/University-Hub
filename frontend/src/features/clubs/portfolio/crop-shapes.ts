// Owner: Muhammad Abeed Hassan. Crop shapes for ImageCropper (Abeed,
// 2026-11-26). Kept apart from the component because React's fast refresh
// needs component files to export only components.

export type CropShape = { label: string; aspect: number | 'original' }

/** Gallery photos can be any shape; profile pictures, logos and covers are fixed. */
export const GALLERY_SHAPES: CropShape[] = [
  { label: 'Original', aspect: 'original' },
  { label: 'Square', aspect: 1 },
  { label: 'Portrait 4:5', aspect: 4 / 5 },
  { label: 'Wide 16:9', aspect: 16 / 9 },
]

/** Covers are shown wide (about 2:1 on phones to 4:1 on big screens); 3:1
 * keeps the middle of the crop visible on all of them. */
export const COVER_ASPECT = 3
