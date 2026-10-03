import { PollBuilder } from '@/components/poll-builder';
import Link from 'next/link';
import { ConfirmDeleteForm } from '@/components/confirm-delete-form';
import { requireAdmin } from '@/lib/auth/dal';
import { listAdminPolls, listPollBuilderPlaces } from '@/lib/polls/admin-dal';
import { pollResultPercentage } from '@/lib/polls/rules';
import { formatPollDeadline } from '@/lib/polls/time';

import {
  archivePollAction,
  closePollAction,
  createPollAction,
  deletePollAction,
  unarchivePollAction,
} from './actions';

type PollsAdminPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const resultMessages: Record<string, string> = {
  deleted: 'The poll and its votes were permanently deleted.',
  'delete-failed': 'Only an archived poll can be deleted.',
  archived: 'The poll was moved into the archive.',
  'archive-failed': 'Only the current latest poll can be archived.',
  unarchived: 'The poll is open again. The previous current poll was archived.',
  'unarchive-failed': 'Only the latest archived poll can be restored.',
  closed: 'Voting is now closed.',
  'close-failed': 'That poll is no longer open.',
  created: 'The destination poll is open.',
  'create-failed': 'The poll could not be created. Please try again.',
  invalid: 'Check the question, closing time, and 2–8 unique choices.',
};

function formatDate(value: string | null) {
  if (!value) return 'No automatic close';
  return formatPollDeadline(value);
}

export default async function PollsAdminPage({
  searchParams,
}: PollsAdminPageProps) {
  await requireAdmin();
  const [parameters, allPolls, places] = await Promise.all([
    searchParams,
    listAdminPolls(),
    listPollBuilderPlaces(),
  ]);
  const showArchives = parameters.archives === '1';
  const latestPollId = allPolls[0]?.id;
  const polls = allPolls.filter(
    (poll) => showArchives || poll.storedState !== 'archived',
  );
  const result =
    typeof parameters.result === 'string' ? parameters.result : null;
  const successfulResult = [
    'archived',
    'closed',
    'created',
    'unarchived',
    'deleted',
  ].includes(result ?? '');

  return (
    <main className="admin-shell poll-admin">
      <h1 className="sr-only">Destination polls</h1>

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
            <p className="eyebrow">Destination poll</p>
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
            <h2 id="poll-ledger-heading">
              {showArchives ? 'Current and past polls' : 'Current polls'}
            </h2>
          </div>
          <div className="archive-visibility">
            <p>
              {polls.length} {showArchives ? 'total' : 'current'} poll records
            </p>
            <Link
              className="secondary-button button-link"
              href={showArchives ? '/admin/polls' : '/admin/polls?archives=1'}
            >
              {showArchives ? 'Hide archives' : 'Show archives'}
            </Link>
          </div>
        </div>

        {polls.length === 0 ? (
          <p className="empty-state">
            {allPolls.length
              ? 'No current poll. Show archives to see archived polls.'
              : 'No destination polls have been opened yet.'}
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
                          <small>{option.place.name}</small>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>

                <footer>
                  <strong>{poll.totalVotes} total votes</strong>
                  {poll.id === latestPollId && poll.storedState === 'open' ? (
                    <div className="inline-actions">
                      <form action={closePollAction}>
                        <input name="pollId" type="hidden" value={poll.id} />
                        <button className="danger-button" type="submit">
                          Close voting
                        </button>
                      </form>
                      <form action={archivePollAction}>
                        <input name="pollId" type="hidden" value={poll.id} />
                        <button className="secondary-button" type="submit">
                          Archive poll
                        </button>
                      </form>
                    </div>
                  ) : poll.id === latestPollId &&
                    poll.storedState === 'closed' ? (
                    <form action={archivePollAction}>
                      <input name="pollId" type="hidden" value={poll.id} />
                      <button className="secondary-button" type="submit">
                        Archive poll
                      </button>
                    </form>
                  ) : poll.storedState === 'archived' ? (
                    <div className="inline-actions">
                      {poll.id === latestPollId ? (
                        <form action={unarchivePollAction}>
                          <input name="pollId" type="hidden" value={poll.id} />
                          <button className="secondary-button" type="submit">
                            Unarchive poll
                          </button>
                        </form>
                      ) : null}
                      <ConfirmDeleteForm
                        action={deletePollAction}
                        field="pollId"
                        id={poll.id}
                        label="Delete poll"
                        message={`Permanently delete "${poll.question}" and all its votes? This cannot be undone.`}
                      />
                    </div>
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
