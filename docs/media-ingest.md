# Story photo uploads

Uploads live directly in `/admin/posts/[id]`. Create or open a story, choose
photos, upload them privately, then confirm their section/location and attach
them without leaving the editor. The standalone `/admin/media` page and
navigation entry have been removed; the secured `/api/admin/media/...` endpoints
remain the processing backend. Existing unattached photos are preserved and can
be attached from any story editor. Processing issues, retry and deletion are
available in the same screen.

## Supported input

| Input     | Handling                                                    |
| --------- | ----------------------------------------------------------- |
| JPEG      | EXIF capture time/GPS extraction, orientation normalization |
| PNG       | Decode and optimize; metadata is read when present          |
| WebP      | Decode and optimize; metadata is read when present          |
| AVIF      | Decode through Sharp/libvips                                |
| HEIC/HEIF | Primary still image decoded through `libheif-js`            |
| Video     | Not accepted here; version 1 uses unlisted YouTube embeds   |

Each file is limited to 30 MiB and 80 million decoded pixels. HEIC live-photo
video components and multi-image sequences are not retained; this workflow is
for the primary still image. A real-device test batch should include portrait
and landscape iPhone HEIC/JPEG, Android JPEG, screenshots, PNG, images with no
metadata, and images whose location services were disabled.

## Processing and privacy boundary

1. The browser asks an authenticated administrator route for a single-use
   signed upload authorization.
2. The browser sends the file directly to the private `media-originals`
   bucket. The full file does not pass through a Next.js request body.
3. The Node processor downloads the original with the server-only Supabase
   secret, validates its size and decoded format, and extracts capture time and
   GPS when present.
4. It produces a maximum 2400 px display WebP and maximum 560 px thumbnail.
   Sharp's default metadata-stripping behavior is supplemented by an explicit
   EXIF/GPS verification before and after private storage upload.
5. An offline catalog proposes the nearest supported Japanese city within 80
   km. No precise coordinate is sent to an external geocoder during local
   development. The administrator can correct the city, region, and country,
   including places outside Japan.
6. Only after both stored derivatives are downloaded and verified does the job
   enter cleanup. The temporary original is then removed and the job becomes
   `ready`.

The private `media_ingests` record temporarily retains exact coordinates for
administrator review. Visitors cannot query that table or either storage
bucket. Attachment creates a durable photo asset pointing at the
sanitized derivatives, records the story section assignment, and clears the
temporary exact coordinates atomically. Removing that photo from an unpublished
story returns it to the editor's available photos without restoring the discarded GPS.
The review interface reports whether GPS was found separately from whether the
current catalog could match a city, without displaying the coordinates.

## Failure behavior

- Upload failure removes its authorization record and any partial original.
- Processing failure preserves the original so the administrator can retry.
- Partial derivatives are removed before a failed job is recorded.
- Cleanup failure leaves verified derivatives and the original in a
  `cleanup_pending` state; retry performs cleanup without reprocessing.
- Removing an unattached intake item deletes its temporary original, both
  derivatives, and its database record. An attached item must first be removed
  from its unpublished story so the site cannot leave a broken photo record.

## Dependency note

Sharp supplies the normal image pipeline and prebuilt libvips binary. HEIC
decoding is isolated behind `libheif-js`, whose package is LGPL-3.0 licensed.
This should be reviewed again before a hosted production deployment, especially
if the HEIC implementation or packaging approach changes.
