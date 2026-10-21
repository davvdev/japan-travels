'use client';

import { useVisitorLocale } from './visitor-locale';
import { castPollVoteAction } from '@/app/(visitor)/polls/actions';
import Link from 'next/link';
import { pollResultPercentage } from '@/lib/polls/rules';
import type { VisitorPoll } from '@/lib/polls/types';
import { formatPollDeadline } from '@/lib/polls/time';
import { translate, type VisitorLocale } from '@/lib/i18n/messages';

export function HomePoll({
  poll,
  locale: initialLocale = 'en',
}: {
  poll: VisitorPoll;
  locale?: VisitorLocale;
}) {
  const locale = useVisitorLocale(initialLocale);
  const open = poll.state === 'open';
  return (
    <article className="home-poll poll-card" id={`poll-${poll.id}`}>
      <header className="home-poll__header">
        <p className="eyebrow">{translate(locale, 'nextDestination')}</p>
        {!open ? (
          <p className="poll-deadline">{translate(locale, 'votingClosed')}</p>
        ) : poll.closesAt ? (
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
        <fieldset disabled={!open}>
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
                    {option.place.name} <span aria-hidden="true">↗</span>
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        </fieldset>
        <div className="poll-vote-form__footer">
          <p>
            {poll.resultsVisible
              ? translate(locale, 'totalVotes', {
                  count: poll.totalVotes ?? 0,
                })
              : translate(locale, open ? 'voteResults' : 'votingClosed')}
          </p>
          {open ? (
            <button className="primary-button" type="submit">
              {translate(
                locale,
                poll.selectedOptionId ? 'changeVote' : 'castVote',
              )}
            </button>
          ) : null}
        </div>
      </form>
    </article>
  );
}
