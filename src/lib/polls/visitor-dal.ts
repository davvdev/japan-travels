import 'server-only';

import type { ActiveProfile } from '@/lib/auth/dal';
import { createServerSupabaseClient } from '@/lib/supabase/server';

import { effectivePollState } from './rules';
import type { PollOption, PollPlace, VisitorPoll } from './types';

export async function listCurrentVisitorPolls(
  profile: ActiveProfile,
): Promise<VisitorPoll[]> {
  const supabase = await createServerSupabaseClient();
  const { data: polls, error: pollsError } = await supabase
    .from('polls')
    .select('id, question, description, state, opens_at, closes_at, created_at')
    .neq('state', 'archived')
    .lte('opens_at', new Date().toISOString())
    .order('created_at', { ascending: false });

  if (pollsError) {
    throw new Error('Polls could not be loaded.');
  }

  if (polls.length === 0) {
    return [];
  }

  const pollIds = polls.map(({ id }) => id);
  const [optionsResult, votesResult] = await Promise.all([
    supabase
      .from('poll_options')
      .select('id, poll_id, label, place_id, position')
      .in('poll_id', pollIds)
      .order('position'),
    supabase
      .from('poll_votes')
      .select('poll_id, option_id')
      .eq('user_id', profile.id)
      .in('poll_id', pollIds),
  ]);

  if (optionsResult.error || votesResult.error) {
    throw new Error('Poll choices could not be loaded.');
  }

  const placeIds = [
    ...new Set(
      optionsResult.data
        .map(({ place_id }) => place_id)
        .filter((placeId): placeId is string => Boolean(placeId)),
    ),
  ];
  const placesById = new Map<string, PollPlace>();

  if (placeIds.length > 0) {
    const [placesResult, sectionsResult] = await Promise.all([
      supabase.from('places').select('id, name, slug').in('id', placeIds),
      supabase
        .from('post_sections')
        .select('place_id, posts!inner(state)')
        .in('place_id', placeIds)
        .eq('posts.state', 'published'),
    ]);

    if (placesResult.error || sectionsResult.error) {
      throw new Error('Linked poll places could not be loaded.');
    }

    const publishedIds = new Set(
      sectionsResult.data.map(({ place_id }) => place_id),
    );
    for (const place of placesResult.data) {
      if (publishedIds.has(place.id)) placesById.set(place.id, place);
    }
  }

  const selectedByPoll = new Map(
    votesResult.data.map((vote) => [vote.poll_id, vote.option_id]),
  );
  const resultPollIds = polls
    .filter(
      (poll) =>
        profile.role === 'admin' ||
        selectedByPoll.has(poll.id) ||
        effectivePollState(poll.state, poll.closes_at, new Date()) === 'closed',
    )
    .map(({ id }) => id);
  const resultsByPoll = new Map<string, Map<string, number>>();

  await Promise.all(
    resultPollIds.map(async (pollId) => {
      const { data, error } = await supabase.rpc('get_poll_results', {
        p_poll_id: pollId,
      });

      if (error) {
        throw new Error('Poll results could not be loaded.');
      }

      resultsByPoll.set(
        pollId,
        new Map(data.map((result) => [result.option_id, result.vote_count])),
      );
    }),
  );

  const now = new Date();

  return polls.map((poll) => {
    const resultCounts = resultsByPoll.get(poll.id);
    const options: PollOption[] = optionsResult.data
      .filter(({ poll_id }) => poll_id === poll.id)
      .map((option) => ({
        id: option.id,
        label: option.label,
        place: option.place_id
          ? (placesById.get(option.place_id) ?? null)
          : null,
        position: option.position,
        voteCount: resultCounts?.get(option.id) ?? null,
      }));
    const totalVotes = resultCounts
      ? [...resultCounts.values()].reduce((total, count) => total + count, 0)
      : null;

    return {
      id: poll.id,
      question: poll.question,
      description: poll.description,
      state: effectivePollState(poll.state, poll.closes_at, now),
      storedState: poll.state,
      opensAt: poll.opens_at,
      closesAt: poll.closes_at,
      createdAt: poll.created_at,
      selectedOptionId: selectedByPoll.get(poll.id) ?? null,
      resultsVisible: Boolean(resultCounts),
      totalVotes,
      options,
    };
  });
}
