import 'server-only';

import { createAdminSupabaseClient } from '@/lib/supabase/admin';

import { effectivePollState } from './rules';
import type { AdminPoll, PollOption, PollPlace } from './types';

export type PollBuilderPlace = PollPlace & {
  countryCode: string;
  region: string | null;
};

export async function listPollBuilderPlaces(): Promise<PollBuilderPlace[]> {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin
    .from('places')
    .select('id, name, slug, country_code, region')
    .eq('active', true)
    .order('country_code')
    .order('name');

  if (error) {
    throw new Error('Poll places could not be loaded.');
  }

  return data.map((place) => ({
    id: place.id,
    name: place.name,
    slug: place.slug,
    countryCode: place.country_code,
    region: place.region,
  }));
}

export async function listAdminPolls(): Promise<AdminPoll[]> {
  const admin = createAdminSupabaseClient();
  const { data: polls, error: pollsError } = await admin
    .from('polls')
    .select(
      'id, question, description, state, opens_at, closes_at, created_at, poll_options(id, label, position, places(id, name, slug)), poll_votes(option_id)',
    )
    .order('created_at', { ascending: false })
    .order('id', { ascending: false });

  if (pollsError) {
    throw new Error('Polls could not be loaded.');
  }

  if (polls.length === 0) {
    return [];
  }

  const now = new Date();

  return polls.map((poll) => {
    const voteCounts = new Map<string, number>();
    for (const vote of poll.poll_votes) {
      voteCounts.set(vote.option_id, (voteCounts.get(vote.option_id) ?? 0) + 1);
    }
    const options: PollOption[] = poll.poll_options
      .toSorted((left, right) => left.position - right.position)
      .map((option) => ({
        id: option.id,
        label: option.label,
        place: option.places,
        position: option.position,
        voteCount: voteCounts.get(option.id) ?? 0,
      }));

    return {
      id: poll.id,
      question: poll.question,
      description: poll.description,
      state: effectivePollState(poll.state, poll.closes_at, now),
      storedState: poll.state,
      opensAt: poll.opens_at,
      closesAt: poll.closes_at,
      createdAt: poll.created_at,
      totalVotes: options.reduce(
        (total, option) => total + (option.voteCount ?? 0),
        0,
      ),
      options,
    };
  });
}
