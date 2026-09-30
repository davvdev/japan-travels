import type { PollState } from './rules';

export type PollPlace = {
  id: string;
  name: string;
  slug: string;
};

export type PollOption = {
  id: string;
  label: string;
  place: PollPlace | null;
  position: number;
  voteCount: number | null;
};

export type VisitorPoll = {
  id: string;
  question: string;
  description: string;
  state: PollState;
  storedState: PollState;
  opensAt: string;
  closesAt: string | null;
  createdAt: string;
  selectedOptionId: string | null;
  resultsVisible: boolean;
  totalVotes: number | null;
  options: PollOption[];
};

export type AdminPoll = Omit<
  VisitorPoll,
  'selectedOptionId' | 'resultsVisible' | 'storedState'
> & {
  storedState: PollState;
};
