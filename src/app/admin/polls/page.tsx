import Link from 'next/link';

import { PollBuilder } from '@/components/poll-builder';
import { requireAdmin } from '@/lib/auth/dal';
import { listAdminPolls, listPollBuilderPlaces } from '@/lib/polls/admin-dal';
import { pollResultPercentage } from '@/lib/polls/rules';

import {
  archivePollAction,
  closePollAction,
  createPollAction,
} from './actions';

type PollsAdminPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const resultMessages: Record<string, string> = {
  archived: 'The closed poll was moved into the archive.',
  'archive-failed': 'The poll must be closed before it can be archived.',
  closed: 'Voting is now closed and cannot be reopened.',
  'close-failed': 'That poll is no longer open.',
  created: 'The destination poll is open.',
  'create-failed': 'The poll could not be created. Please try again.',
  invalid: 'Check the question, closing time, and 2–8 unique choices.',
};

function formatDate(value: string | null) {
  if (!value) return 'No automatic close';
  return new Intl.DateTimeFormat('en-CA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export default async function PollsAdminPage({
  searchParams,
}: PollsAdminPageProps) {
  await requireAdmin();
  const [parameters, polls, places] = await Promise.all([
    searchParams,
    listAdminPolls(),
    listPollBuilderPlaces(),
  ]);
  const result =
    typeof parameters.result === 'string' ? parameters.result : null;
  const successfulResult = ['archived', 'closed', 'created'].includes(
    result ?? '',
  );

  return (
    <main className="admin-shell poll-admin">
      <header className="admin-header admin-header--compact">
        <div>
          <p className="eyebrow">Phase 6 / destination vote</p>
          <h1>Poll desk</h1>
          <p>Create the shortlist. Friends make one changeable choice.</p>
        </div>
        <nav aria-label="Administrator navigation">
          <Link href="/admin">Journal desk</Link>
          <Link href="/polls">Visitor view</Link>
        </nav>
      </header>

      {result ? (
        <p
          className={`notice ${successfulResult ? 'notice--success' : 'notice--error'}`}
          role="status"
        >
          {resultMessages[result] ?? 'The poll desk was updated.'}
        </p>
      ) : null}

      <section
        className="poll-create-panel"
        aria-labelledby="create-poll-heading"
      >
        <div className="section-heading section-heading--small">
          <div>
            <p className="eyebrow">Open a question</p>
            <h2 id="create-poll-heading">Where to next?</h2>
          </div>
          <p>Voting begins as soon as the poll is created.</p>
        </div>
        <PollBuilder action={createPollAction} places={places} />
      </section>

      <section
        className="poll-admin-list"
        aria-labelledby="poll-ledger-heading"
      >
        <div className="section-heading section-heading--small">
          <div>
            <p className="eyebrow">Vote ledger</p>
            <h2 id="poll-ledger-heading">Current and past polls</h2>
          </div>
          <p>{polls.length} total poll records</p>
        </div>

        {polls.length === 0 ? (
          <p className="empty-state">
            No destination polls have been opened yet.
          </p>
        ) : (
          <div className="poll-admin-grid">
            {polls.map((poll, index) => (
              <article className="poll-admin-card" key={poll.id}>
                <header>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <p className="record-label">
                      {poll.state === 'open' ? 'Voting open' : poll.state}
                    </p>
                    <h3>{poll.question}</h3>
                  </div>
                  <span className={`status-tag status-tag--${poll.state}`}>
                    {poll.state}
                  </span>
                </header>

                {poll.description ? <p>{poll.description}</p> : null}
                <p className="poll-deadline">
                  {poll.state === 'open' ? 'Closes' : 'Closed'} /{' '}
                  {formatDate(poll.closesAt)}
                </p>

                <ol className="poll-admin-results">
                  {poll.options.map((option) => {
                    const count = option.voteCount ?? 0;
                    const percentage = pollResultPercentage(
                      count,
                      poll.totalVotes ?? 0,
                    );

                    return (
                      <li key={option.id}>
                        <div>
                          <strong>{option.label}</strong>
                          <span>
                            {count} {count === 1 ? 'vote' : 'votes'} ·{' '}
                            {percentage}%
                          </span>
                        </div>
                        <span className="poll-result-track" aria-hidden="true">
                          <i style={{ width: `${percentage}%` }} />
                        </span>
                        {option.place ? (
                          <Link href={`/places/${option.place.slug}`}>
                            View {option.place.name}
                          </Link>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>

                <footer>
                  <strong>{poll.totalVotes} total votes</strong>
                  {poll.storedState === 'open' ? (
                    <form action={closePollAction}>
                      <input name="pollId" type="hidden" value={poll.id} />
                      <button className="danger-button" type="submit">
                        Close voting
                      </button>
                    </form>
                  ) : poll.storedState === 'closed' ? (
                    <form action={archivePollAction}>
                      <input name="pollId" type="hidden" value={poll.id} />
                      <button className="secondary-button" type="submit">
                        Archive poll
                      </button>
                    </form>
                  ) : null}
                </footer>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
