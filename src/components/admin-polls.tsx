'use client';

import { AdminArchiveToggle, useShowArchives } from './admin-archives';
import { ConfirmDeleteForm } from './confirm-delete-form';
import {
  archivePollAction,
  closePollAction,
  deletePollAction,
  unarchivePollAction,
} from '@/app/admin/polls/actions';
import { pollResultPercentage } from '@/lib/polls/rules';
import { formatPollDeadline } from '@/lib/polls/time';
import type { AdminPoll } from '@/lib/polls/types';

function formatDate(value: string | null) {
  return value ? formatPollDeadline(value) : 'No automatic close';
}
export function AdminPolls({ polls: allPolls }: { polls: AdminPoll[] }) {
  const showArchives = useShowArchives();
  const latestPollId = allPolls[0]?.id;
  const polls = allPolls.filter(
    (poll) => showArchives || poll.storedState !== 'archived',
  );
  return (
    <section className="poll-admin-list" aria-labelledby="poll-ledger-heading">
      <div className="section-heading section-heading--small">
        <div>
          <h2 id="poll-ledger-heading">
            {showArchives ? 'Current and past polls' : 'Current polls'}
          </h2>
        </div>
        <div className="archive-visibility">
          <p>
            {polls.length} {polls.length === 1 ? 'poll' : 'polls'}
          </p>
          <AdminArchiveToggle />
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
                      {option.place ? <small>{option.place.name}</small> : null}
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
  );
}
