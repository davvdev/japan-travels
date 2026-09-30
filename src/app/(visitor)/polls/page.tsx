import Link from 'next/link';

import { requireUser } from '@/lib/auth/dal';
import { pollResultPercentage } from '@/lib/polls/rules';
import type { VisitorPoll } from '@/lib/polls/types';
import { listVisitorPolls } from '@/lib/polls/visitor-dal';

import { castPollVoteAction } from './actions';

type PollsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const resultMessages: Record<string, string> = {
  invalid: 'Choose one destination before submitting your vote.',
  unavailable: 'That poll has closed or is no longer available.',
  voted: 'Your choice is recorded. You can change it while voting is open.',
};

function formatDate(value: string | null) {
  if (!value) return 'Open until David closes it';
  return new Intl.DateTimeFormat('en-CA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function PollCard({ poll, index }: { poll: VisitorPoll; index: number }) {
  const isOpen = poll.state === 'open';

  return (
    <article className="poll-card" id={`poll-${poll.id}`}>
      <header className="poll-card__header">
        <span>{String(index + 1).padStart(2, '0')}</span>
        <div>
          <p className="record-label">
            {isOpen ? 'Your next destination' : 'Voting complete'}
          </p>
          <h2>{poll.question}</h2>
        </div>
        <span className={`status-tag status-tag--${poll.state}`}>
          {poll.state}
        </span>
      </header>

      {poll.description ? (
        <p className="poll-card__description">{poll.description}</p>
      ) : null}
      <p className="poll-deadline">
        {isOpen ? 'Voting closes' : 'Closed'} / {formatDate(poll.closesAt)}
      </p>

      <form className="poll-vote-form" action={castPollVoteAction}>
        <input name="pollId" type="hidden" value={poll.id} />
        <fieldset disabled={!isOpen}>
          <legend className="sr-only">Choose one destination</legend>
          <div className="poll-options">
            {poll.options.map((option, optionIndex) => {
              const isSelected = option.id === poll.selectedOptionId;
              const voteCount = option.voteCount ?? 0;
              const percentage = pollResultPercentage(
                voteCount,
                poll.totalVotes ?? 0,
              );

              return (
                <div
                  className={`poll-option ${isSelected ? 'poll-option--selected' : ''}`}
                  key={option.id}
                >
                  <label>
                    <input
                      type="radio"
                      name="optionId"
                      value={option.id}
                      defaultChecked={isSelected}
                      required
                    />
                    <span className="poll-option__number">
                      {String(optionIndex + 1).padStart(2, '0')}
                    </span>
                    <span className="poll-option__label">
                      <strong>{option.label}</strong>
                      {isSelected ? <small>Your choice</small> : null}
                    </span>
                    {poll.resultsVisible ? (
                      <span className="poll-option__count">
                        {voteCount} {voteCount === 1 ? 'vote' : 'votes'} ·{' '}
                        {percentage}%
                      </span>
                    ) : null}
                  </label>
                  {poll.resultsVisible ? (
                    <span className="poll-result-track" aria-hidden="true">
                      <i style={{ width: `${percentage}%` }} />
                    </span>
                  ) : null}
                  {option.place ? (
                    <Link href={`/places/${option.place.slug}`}>
                      Open the {option.place.name} record
                    </Link>
                  ) : null}
                </div>
              );
            })}
          </div>
        </fieldset>

        {isOpen ? (
          <div className="poll-vote-form__footer">
            <p>
              {poll.resultsVisible
                ? `${poll.totalVotes} total votes so far.`
                : 'Cast a vote to reveal the running total.'}
            </p>
            <button className="primary-button" type="submit">
              {poll.selectedOptionId ? 'Change my vote' : 'Cast my vote'}
            </button>
          </div>
        ) : (
          <p className="poll-vote-form__closed">
            {poll.resultsVisible
              ? `${poll.totalVotes} total votes. Your recorded choice is marked above.`
              : 'Voting has ended. Results remain private to participants.'}
          </p>
        )}
      </form>
    </article>
  );
}

export default async function PollsPage({ searchParams }: PollsPageProps) {
  const profile = await requireUser();
  const [parameters, polls] = await Promise.all([
    searchParams,
    listVisitorPolls(profile),
  ]);
  const result =
    typeof parameters.result === 'string' ? parameters.result : null;
  const openPolls = polls.filter(({ state }) => state === 'open');
  const pastPolls = polls.filter(({ state }) => state !== 'open');

  return (
    <div className="polls-page">
      <header className="page-intro polls-page__intro">
        <span
          className="display-kanji page-intro__kanji"
          lang="ja"
          aria-hidden="true"
        >
          投票
        </span>
        <div>
          <p className="eyebrow">Destination polls / Your say</p>
          <h1>Help choose what comes next.</h1>
        </div>
        <p>
          One choice per poll. Change your mind while voting is open, then see
          how the shortlist is moving.
        </p>
      </header>

      {result ? (
        <p
          className={`notice ${result === 'voted' ? 'notice--success' : 'notice--error'}`}
          role="status"
        >
          {resultMessages[result] ?? 'The poll was updated.'}
        </p>
      ) : null}

      <section className="polls-section" aria-labelledby="open-polls-heading">
        <div className="section-heading section-heading--small">
          <div>
            <p className="eyebrow">Now voting</p>
            <h2 id="open-polls-heading">Open questions</h2>
          </div>
          <p>{openPolls.length} open</p>
        </div>
        {openPolls.length === 0 ? (
          <p className="empty-state">
            No destination vote is open right now. The next shortlist will
            appear here.
          </p>
        ) : (
          <div className="poll-list">
            {openPolls.map((poll, index) => (
              <PollCard poll={poll} index={index} key={poll.id} />
            ))}
          </div>
        )}
      </section>

      {pastPolls.length > 0 ? (
        <section
          className="polls-section polls-section--archive"
          aria-labelledby="past-polls-heading"
        >
          <div className="section-heading section-heading--small">
            <div>
              <p className="eyebrow">Archive</p>
              <h2 id="past-polls-heading">Past decisions</h2>
            </div>
            <p>{pastPolls.length} closed</p>
          </div>
          <div className="poll-list">
            {pastPolls.map((poll, index) => (
              <PollCard poll={poll} index={index} key={poll.id} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
