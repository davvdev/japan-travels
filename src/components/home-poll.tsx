import Link from 'next/link';
import { castPollVoteAction } from '@/app/(visitor)/polls/actions';
import { pollResultPercentage } from '@/lib/polls/rules';
import type { VisitorPoll } from '@/lib/polls/types';

export function HomePoll({ poll }: { poll: VisitorPoll }) {
  return (
    <article className="home-poll poll-card" id={`poll-${poll.id}`}>
      <p className="eyebrow">Next destination / Your say</p>
      <h2>{poll.question}</h2>
      {poll.description ? (
        <p className="home-poll__description">{poll.description}</p>
      ) : null}
      {poll.closesAt ? (
        <p className="poll-deadline">
          Closes{' '}
          {new Intl.DateTimeFormat('en-CA', {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'UTC',
          }).format(new Date(poll.closesAt))}{' '}
          UTC
        </p>
      ) : null}
      <form className="poll-vote-form" action={castPollVoteAction}>
        <input type="hidden" name="pollId" value={poll.id} />
        <fieldset>
          <legend className="sr-only">Choose one destination</legend>
          <div className="poll-options">
            {poll.options.map((option) => (
              <div
                className={`poll-option ${option.id === poll.selectedOptionId ? 'poll-option--selected' : ''}`}
                key={option.id}
              >
                <label>
                  <input
                    type="radio"
                    name="optionId"
                    value={option.id}
                    defaultChecked={option.id === poll.selectedOptionId}
                    required
                  />
                  <span className="poll-option__label">
                    <strong>{option.label}</strong>
                    {option.id === poll.selectedOptionId ? (
                      <small>Your choice</small>
                    ) : null}
                  </span>
                  {poll.resultsVisible ? (
                    <span className="poll-option__count">
                      {option.voteCount ?? 0}{' '}
                      {(option.voteCount ?? 0) === 1 ? 'vote' : 'votes'} ·{' '}
                      {pollResultPercentage(
                        option.voteCount ?? 0,
                        poll.totalVotes ?? 0,
                      )}
                      %
                    </span>
                  ) : null}
                </label>
                {option.place ? (
                  <Link
                    className="poll-option__place"
                    href={`/places/${option.place.slug}`}
                  >
                    Explore {option.place.name} →
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        </fieldset>
        <div className="poll-vote-form__footer">
          <p>
            {poll.resultsVisible
              ? `${poll.totalVotes} total votes so far.`
              : 'Vote to see the results.'}
          </p>
          <button className="primary-button" type="submit">
            {poll.selectedOptionId ? 'Change my vote' : 'Cast my vote'}
          </button>
        </div>
      </form>
    </article>
  );
}
