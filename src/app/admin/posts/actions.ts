'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/dal';
import {
  addYouTubeVideo,
  assignSectionLocation,
  attachPhoto,
  clearSectionLocation,
  ContentAdminError,
  createPost,
  createSection,
  createSectionFromDetectedLocation,
  moveMedia,
  moveSection,
  publishPost,
  removeMedia,
  removeSection,
  unpublishPost,
  updateMediaDetails,
  updatePost,
  updateSection,
} from '@/lib/content/admin-dal';
import {
  addVideoSchema,
  attachPhotoSchema,
  contentIdSchema,
  createPostSchema,
  customLocationSchema,
  directionSchema,
  locationSelectionSchema,
  mediaDetailsSchema,
  sectionSchema,
  updatePostSchema,
} from '@/lib/content/schemas';
import { slugify } from '@/lib/content/slug';
import { parseYouTubeReference } from '@/lib/content/youtube';
import { schedulePublicationEmails } from '@/lib/email/schedule';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

function resultFromError(error: unknown) {
  if (!(error instanceof ContentAdminError)) {
    return 'failed';
  }

  if (error.code === 'publish-failed') {
    if (error.message.includes('at least one story section')) {
      return 'publish-section-required';
    }

    if (error.message.includes('at least one photo or video')) {
      return 'publish-media-required';
    }

    if (error.message.includes('needs alt text')) {
      return 'publish-alt-required';
    }
  }

  return error.code;
}

function refreshPost(postId: string) {
  revalidatePath('/admin');
  revalidatePath('/admin/posts');
  revalidatePath(`/admin/posts/${postId}`);
  revalidatePath(`/admin/posts/${postId}/preview`);
}

function postRedirect(postId: string, result: string): never {
  refreshPost(postId);
  redirect(`/admin/posts/${postId}?result=${result}`);
}

export async function createPostAction(formData: FormData) {
  const administrator = await requireAdmin();
  const parsed = createPostSchema.safeParse({
    title: formData.get('title'),
    slug: formData.get('slug'),
  });

  if (!parsed.success) {
    redirect('/admin/posts/new?result=invalid-post');
  }

  let postId: string;

  try {
    postId = await createPost({
      actorId: administrator.id,
      title: parsed.data.title,
      requestedSlug: parsed.data.slug,
    });
  } catch (error) {
    redirect(`/admin/posts/new?result=${resultFromError(error)}`);
  }

  refreshPost(postId);
  redirect(`/admin/posts/${postId}?result=draft-created`);
}

export async function updatePostAction(formData: FormData) {
  const administrator = await requireAdmin();
  const parsed = updatePostSchema.safeParse({
    postId: formData.get('postId'),
    title: formData.get('title'),
    slug: slugify(String(formData.get('slug') ?? '')),
    summary: formData.get('summary'),
    tripStart: formData.get('tripStart'),
    tripEnd: formData.get('tripEnd'),
  });

  if (!parsed.success) {
    const postId = contentIdSchema.safeParse(formData.get('postId'));

    if (postId.success) {
      postRedirect(postId.data, 'invalid-post');
    }

    redirect('/admin/posts?result=invalid-post');
  }

  try {
    await updatePost({
      actorId: administrator.id,
      postId: parsed.data.postId,
      title: parsed.data.title,
      slug: parsed.data.slug,
      summary: parsed.data.summary,
      tripStart: parsed.data.tripStart,
      tripEnd: parsed.data.tripEnd,
    });
  } catch (error) {
    postRedirect(parsed.data.postId, resultFromError(error));
  }

  postRedirect(parsed.data.postId, 'post-saved');
}

export async function saveSectionAction(formData: FormData) {
  await requireAdmin();
  const heading = String(formData.get('heading') ?? '');
  const parsed = sectionSchema.safeParse({
    sectionId: formData.get('sectionId'),
    postId: formData.get('postId'),
    heading,
    anchor: slugify(String(formData.get('anchor') ?? '') || heading),
    body: formData.get('body'),
  });

  if (!parsed.success) {
    const postId = contentIdSchema.safeParse(formData.get('postId'));

    if (postId.success) {
      postRedirect(postId.data, 'invalid-section');
    }

    redirect('/admin/posts?result=invalid-section');
  }

  try {
    if (parsed.data.sectionId) {
      await updateSection({
        sectionId: parsed.data.sectionId,
        postId: parsed.data.postId,
        heading: parsed.data.heading,
        anchor: parsed.data.anchor,
        body: parsed.data.body,
      });
    } else {
      await createSection({
        postId: parsed.data.postId,
        heading: parsed.data.heading,
        anchor: parsed.data.anchor,
        body: parsed.data.body,
        placeId: null,
      });
    }
  } catch (error) {
    postRedirect(parsed.data.postId, resultFromError(error));
  }

  postRedirect(
    parsed.data.postId,
    parsed.data.sectionId ? 'section-saved' : 'section-created',
  );
}

export async function assignSectionLocationAction(formData: FormData) {
  const administrator = await requireAdmin();
  const parsed = locationSelectionSchema.safeParse({
    postId: formData.get('postId'),
    sectionId: formData.get('sectionId'),
    providerId: formData.get('providerId'),
    source: formData.get('source'),
    name: formData.get('name'),
    region: formData.get('region'),
    countryCode: formData.get('countryCode'),
    latitude: formData.get('latitude'),
    longitude: formData.get('longitude'),
  });

  if (!parsed.success) {
    const postId = contentIdSchema.safeParse(formData.get('postId'));
    if (postId.success) postRedirect(postId.data, 'invalid-location');
    redirect('/admin/posts?result=invalid-location');
  }

  try {
    await assignSectionLocation({
      actorId: administrator.id,
      postId: parsed.data.postId,
      sectionId: parsed.data.sectionId,
      location: {
        ...parsed.data,
        label: [parsed.data.name, parsed.data.region, parsed.data.countryCode]
          .filter(Boolean)
          .join(', '),
      },
    });
  } catch (error) {
    postRedirect(parsed.data.postId, resultFromError(error));
  }

  postRedirect(parsed.data.postId, 'section-location-saved');
}

export async function saveCustomSectionLocationAction(formData: FormData) {
  const administrator = await requireAdmin();
  const parsed = customLocationSchema.safeParse(
    Object.fromEntries(
      [
        'postId',
        'sectionId',
        'name',
        'region',
        'countryCode',
        'latitude',
        'longitude',
      ].map((key) => [key, formData.get(key)]),
    ),
  );
  if (!parsed.success) {
    const postId = contentIdSchema.safeParse(formData.get('postId'));
    if (postId.success) postRedirect(postId.data, 'invalid-location');
    redirect('/admin/posts?result=invalid-location');
  }
  try {
    await assignSectionLocation({
      actorId: administrator.id,
      postId: parsed.data.postId,
      sectionId: parsed.data.sectionId,
      location: {
        ...parsed.data,
        source: 'manual',
        providerId: `manual:${randomUUID()}`,
        label: [parsed.data.name, parsed.data.region, parsed.data.countryCode]
          .filter(Boolean)
          .join(', '),
      },
    });
  } catch (error) {
    postRedirect(parsed.data.postId, resultFromError(error));
  }
  postRedirect(parsed.data.postId, 'section-location-saved');
}

export async function clearSectionLocationAction(formData: FormData) {
  await requireAdmin();
  const postId = contentIdSchema.safeParse(formData.get('postId'));
  const sectionId = contentIdSchema.safeParse(formData.get('sectionId'));

  if (!postId.success || !sectionId.success) {
    redirect('/admin/posts?result=invalid-location');
  }

  try {
    await clearSectionLocation({
      postId: postId.data,
      sectionId: sectionId.data,
    });
  } catch (error) {
    postRedirect(postId.data, resultFromError(error));
  }

  postRedirect(postId.data, 'section-location-cleared');
}

export async function createDetectedSectionAction(formData: FormData) {
  const administrator = await requireAdmin();
  const postId = contentIdSchema.safeParse(formData.get('postId'));
  const ingestId = contentIdSchema.safeParse(formData.get('ingestId'));

  if (!postId.success || !ingestId.success) {
    redirect('/admin/posts?result=invalid-location');
  }

  try {
    await createSectionFromDetectedLocation({
      actorId: administrator.id,
      postId: postId.data,
      ingestId: ingestId.data,
    });
  } catch (error) {
    postRedirect(postId.data, resultFromError(error));
  }

  postRedirect(postId.data, 'detected-section-created');
}

export async function moveSectionAction(formData: FormData) {
  const administrator = await requireAdmin();
  const postId = contentIdSchema.safeParse(formData.get('postId'));
  const sectionId = contentIdSchema.safeParse(formData.get('sectionId'));
  const direction = directionSchema.safeParse(formData.get('direction'));

  if (!postId.success || !sectionId.success || !direction.success) {
    redirect('/admin/posts?result=invalid-section');
  }

  try {
    await moveSection({
      actorId: administrator.id,
      postId: postId.data,
      sectionId: sectionId.data,
      direction: direction.data,
    });
  } catch (error) {
    postRedirect(postId.data, resultFromError(error));
  }

  postRedirect(postId.data, 'section-moved');
}

export async function removeSectionAction(formData: FormData) {
  await requireAdmin();
  const postId = contentIdSchema.safeParse(formData.get('postId'));
  const sectionId = contentIdSchema.safeParse(formData.get('sectionId'));

  if (!postId.success || !sectionId.success) {
    redirect('/admin/posts?result=invalid-section');
  }

  try {
    await removeSection({ postId: postId.data, sectionId: sectionId.data });
  } catch (error) {
    postRedirect(postId.data, resultFromError(error));
  }

  postRedirect(postId.data, 'section-removed');
}

export async function attachPhotoAction(formData: FormData) {
  const administrator = await requireAdmin();
  const parsed = attachPhotoSchema.safeParse({
    postId: formData.get('postId'),
    sectionId: formData.get('sectionId'),
    ingestId: formData.get('ingestId'),
    caption: formData.get('caption'),
    altText: formData.get('altText'),
  });

  if (!parsed.success) {
    const postId = contentIdSchema.safeParse(formData.get('postId'));

    if (postId.success) {
      postRedirect(postId.data, 'invalid-photo');
    }

    redirect('/admin/posts?result=invalid-photo');
  }

  try {
    await attachPhoto({ actorId: administrator.id, ...parsed.data });
  } catch (error) {
    postRedirect(parsed.data.postId, resultFromError(error));
  }

  postRedirect(parsed.data.postId, 'photo-attached');
}

export async function addVideoAction(formData: FormData) {
  const administrator = await requireAdmin();
  const parsed = addVideoSchema.safeParse({
    postId: formData.get('postId'),
    sectionId: formData.get('sectionId'),
    youtubeUrl: formData.get('youtubeUrl'),
    caption: formData.get('caption'),
    altText: formData.get('altText'),
  });

  if (!parsed.success) {
    const postId = contentIdSchema.safeParse(formData.get('postId'));

    if (postId.success) {
      postRedirect(postId.data, 'invalid-video');
    }

    redirect('/admin/posts?result=invalid-video');
  }

  const reference = parseYouTubeReference(parsed.data.youtubeUrl);

  if (!reference) {
    postRedirect(parsed.data.postId, 'invalid-video');
  }

  try {
    await addYouTubeVideo({
      actorId: administrator.id,
      postId: parsed.data.postId,
      sectionId: parsed.data.sectionId,
      reference,
      caption: parsed.data.caption,
      altText: parsed.data.altText,
    });
  } catch (error) {
    postRedirect(parsed.data.postId, resultFromError(error));
  }

  postRedirect(parsed.data.postId, 'video-added');
}

export async function updateMediaAction(formData: FormData) {
  await requireAdmin();
  const postId = contentIdSchema.safeParse(formData.get('postId'));
  const parsed = mediaDetailsSchema.safeParse({
    mediaId: formData.get('mediaId'),
    caption: formData.get('caption'),
    altText: formData.get('altText'),
  });

  if (!postId.success || !parsed.success) {
    redirect('/admin/posts?result=invalid-media');
  }

  try {
    await updateMediaDetails({ postId: postId.data, ...parsed.data });
  } catch (error) {
    postRedirect(postId.data, resultFromError(error));
  }

  postRedirect(postId.data, 'media-saved');
}

export async function moveMediaAction(formData: FormData) {
  const administrator = await requireAdmin();
  const postId = contentIdSchema.safeParse(formData.get('postId'));
  const mediaId = contentIdSchema.safeParse(formData.get('mediaId'));
  const direction = directionSchema.safeParse(formData.get('direction'));

  if (!postId.success || !mediaId.success || !direction.success) {
    redirect('/admin/posts?result=invalid-media');
  }

  try {
    await moveMedia({
      actorId: administrator.id,
      postId: postId.data,
      mediaId: mediaId.data,
      direction: direction.data,
    });
  } catch (error) {
    postRedirect(postId.data, resultFromError(error));
  }

  postRedirect(postId.data, 'media-moved');
}

export async function removeMediaAction(formData: FormData) {
  await requireAdmin();
  const postId = contentIdSchema.safeParse(formData.get('postId'));
  const mediaId = contentIdSchema.safeParse(formData.get('mediaId'));

  if (!postId.success || !mediaId.success) {
    redirect('/admin/posts?result=invalid-media');
  }

  try {
    await removeMedia({ postId: postId.data, mediaId: mediaId.data });
  } catch (error) {
    postRedirect(postId.data, resultFromError(error));
  }

  postRedirect(postId.data, 'media-removed');
}

export async function publishPostAction(formData: FormData) {
  const administrator = await requireAdmin();
  const postId = contentIdSchema.safeParse(formData.get('postId'));

  if (!postId.success) {
    redirect('/admin/posts?result=invalid-post');
  }

  let firstPublication: boolean;

  try {
    firstPublication = await publishPost({
      actorId: administrator.id,
      postId: postId.data,
    });
  } catch (error) {
    postRedirect(postId.data, resultFromError(error));
  }

  if (firstPublication) {
    schedulePublicationEmails();
  }

  refreshStoryVisibility(postId.data);
  if (formData.get('returnTo') === 'list') {
    redirect(
      `/admin/posts?result=${firstPublication ? 'published-first' : 'published-again'}`,
    );
  }
  postRedirect(
    postId.data,
    firstPublication ? 'published-first' : 'published-again',
  );
}

export async function unpublishPostAction(formData: FormData) {
  const administrator = await requireAdmin();
  const postId = contentIdSchema.safeParse(formData.get('postId'));

  if (!postId.success) {
    redirect('/admin/posts?result=invalid-post');
  }

  try {
    await unpublishPost({
      actorId: administrator.id,
      postId: postId.data,
    });
  } catch (error) {
    postRedirect(postId.data, resultFromError(error));
  }

  postRedirect(postId.data, 'unpublished');
}

function refreshStoryVisibility(postId: string) {
  refreshPost(postId);
  revalidatePath('/');
  revalidatePath('/journal', 'layout');
  revalidatePath('/places', 'layout');
  revalidatePath('/admin/notifications');
}

export async function archivePostAction(formData: FormData) {
  const administrator = await requireAdmin();
  const postId = contentIdSchema.safeParse(formData.get('postId'));
  if (!postId.success) redirect('/admin/posts?result=invalid-post');
  const { error } = await createAdminSupabaseClient().rpc('archive_post', {
    p_actor_id: administrator.id,
    p_post_id: postId.data,
  });
  if (error) postRedirect(postId.data, 'archive-failed');
  refreshStoryVisibility(postId.data);
  redirect('/admin/posts?result=archived');
}

export async function unarchivePostAction(formData: FormData) {
  const administrator = await requireAdmin();
  const postId = contentIdSchema.safeParse(formData.get('postId'));
  if (!postId.success) redirect('/admin/posts?result=invalid-post');
  const { error } = await createAdminSupabaseClient().rpc('unarchive_post', {
    p_actor_id: administrator.id,
    p_post_id: postId.data,
  });
  if (error) postRedirect(postId.data, 'unarchive-failed');
  refreshStoryVisibility(postId.data);
  if (formData.get('returnTo') === 'list')
    redirect('/admin/posts?result=unarchived');
  postRedirect(postId.data, 'unarchived');
}

export async function deletePostAction(formData: FormData) {
  const administrator = await requireAdmin();
  const postId = contentIdSchema.safeParse(formData.get('postId'));
  if (!postId.success || formData.get('confirmDelete') !== 'yes') {
    redirect('/admin/posts?result=invalid-post');
  }
  const { error } = await createAdminSupabaseClient().rpc('delete_post', {
    p_actor_id: administrator.id,
    p_post_id: postId.data,
  });
  if (error) postRedirect(postId.data, 'delete-failed');
  refreshStoryVisibility(postId.data);
  redirect('/admin/posts?result=deleted');
}
