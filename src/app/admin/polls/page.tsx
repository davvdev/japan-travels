import { AdminPolls } from '@/components/admin-polls';
import { PollBuilder } from '@/components/poll-builder';
import { requireAdmin } from '@/lib/auth/dal';
import { listAdminPolls, listPollBuilderPlaces } from '@/lib/polls/admin-dal';

import { createPollAction } from './actions';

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

export default async function PollsAdminPage({
  searchParams,
}: PollsAdminPageProps) {
  await requireAdmin();
  const [parameters, allPolls, places] = await Promise.all([
    searchParams,
    listAdminPolls(),
    listPollBuilderPlaces(),
  ]);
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
      <header className="admin-page-heading">
        <h1>Destination polls</h1>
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
            <h2 id="create-poll-heading">Where to next?</h2>
          </div>
        </div>
        <PollBuilder action={createPollAction} places={places} />
      </section>

      <AdminPolls polls={allPolls} />
    </main>
  );
}
