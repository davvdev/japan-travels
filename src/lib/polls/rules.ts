export type PollState = 'open' | 'closed' | 'archived';

export function effectivePollState(
  state: PollState,
  closesAt: string | null,
  now = new Date(),
): PollState {
  if (state !== 'open' || !closesAt) {
    return state;
  }

  return new Date(closesAt).getTime() <= now.getTime() ? 'closed' : 'open';
}

export function pollResultPercentage(voteCount: number, totalVotes: number) {
  if (totalVotes <= 0) {
    return 0;
  }

  return Math.round((voteCount / totalVotes) * 100);
}
