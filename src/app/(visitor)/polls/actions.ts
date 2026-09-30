'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireUser } from '@/lib/auth/dal';
import { castPollVoteSchema } from '@/lib/polls/schemas';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function castPollVoteAction(formData: FormData) {
  await requireUser();
  const parsed = castPollVoteSchema.safeParse({
    pollId: formData.get('pollId'),
    optionId: formData.get('optionId'),
  });

  if (!parsed.success) {
    redirect('/?pollResult=invalid');
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc('cast_poll_vote', {
    p_poll_id: parsed.data.pollId,
    p_option_id: parsed.data.optionId,
  });

  if (error) {
    redirect(
      error.code === 'P0429'
        ? '/?pollResult=limited'
        : '/?pollResult=unavailable',
    );
  }

  revalidatePath('/');
  redirect(`/?pollResult=voted#poll-${parsed.data.pollId}`);
}
