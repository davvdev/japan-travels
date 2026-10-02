import Link from 'next/link';
import { castPollVoteAction } from '@/app/(visitor)/polls/actions';
import { pollResultPercentage } from '@/lib/polls/rules';
import type { VisitorPoll } from '@/lib/polls/types';
import { formatPollDeadline } from '@/lib/polls/time';
import { translate, type VisitorLocale } from '@/lib/i18n/messages';

export function HomePoll({
  poll,
  locale = 'en',
}: {
  poll: VisitorPoll;
  locale?: VisitorLocale;
}) {
  return (
    <article className="home-poll poll-card" id={`poll-${poll.id}`}>
      <header className="home-poll__header">
        <p className="eyebrow">{translate(locale, 'nextDestination')}</p>
        {poll.closesAt ? (
          <p className="poll-deadline">
            {translate(locale, 'closes', {
              date: formatPollDeadline(poll.closesAt, locale),
            })}
          </p>
        ) : null}
      </header>
      <h2>{poll.question}</h2>
      {poll.description ? (
        <p className="home-poll__description">{poll.description}</p>
      ) : null}
      <form className="poll-vote-form" action={castPollVoteAction}>
        <input type="hidden" name="pollId" value={poll.id} />
        <fieldset>
          <legend className="sr-only">
            {translate(locale, 'chooseDestination')}
          </legend>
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
                      <small>{translate(locale, 'yourChoice')}</small>
                    ) : null}
                  </span>
                  {poll.resultsVisible ? (
                    <span className="poll-option__count">
                      {option.voteCount ?? 0}{' '}
                      {translate(
                        locale,
                        (option.voteCount ?? 0) === 1 ? 'voteOne' : 'voteMany',
                      )}{' '}
                      ·{' '}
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
                    {translate(locale, 'explore', { place: option.place.name })}
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        </fieldset>
        <div className="poll-vote-form__footer">
          <p>
            {poll.resultsVisible
              ? translate(locale, 'totalVotes', { count: poll.totalVotes ?? 0 })
              : translate(locale, 'voteResults')}
          </p>
          <button className="primary-button" type="submit">
            {translate(
              locale,
              poll.selectedOptionId ? 'changeVote' : 'castVote',
            )}
          </button>
        </div>
      </form>
    </article>
  );
}
