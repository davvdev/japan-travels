import Link from 'next/link';

import { createPostAction } from '@/app/admin/posts/actions';
import { requireAdmin } from '@/lib/auth/dal';

type NewPostPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const resultMessages: Record<string, string> = {
  failed: 'The draft could not be created. Try again.',
  'invalid-post': 'Enter a title of 160 characters or fewer.',
  'invalid-slug': 'Add a custom English URL when the title cannot form one.',
  'slug-unavailable': 'That URL is already heavily used. Choose another.',
};

export default async function NewPostPage({ searchParams }: NewPostPageProps) {
  await requireAdmin();
  const parameters = await searchParams;
  const result =
    typeof parameters.result === 'string' ? parameters.result : null;

  return (
    <main className="admin-shell content-admin-shell">
      <header className="admin-header admin-header--compact">
        <div>
          <p className="eyebrow">New story</p>
          <h1>Start quietly.</h1>
          <p>Create the shell now, then build its places and photographs.</p>
        </div>
        <nav aria-label="Administrator navigation">
          <Link href="/admin/posts">All stories</Link>
          <Link href="/admin">Admin home</Link>
        </nav>
      </header>

      {result ? (
        <p className="notice notice--error" role="alert">
          {resultMessages[result] ?? resultMessages.failed}
        </p>
      ) : null}

      <section className="editor-panel editor-panel--narrow">
        <div>
          <p className="eyebrow">Draft details</p>
          <h2>A working title is enough.</h2>
          <p>
            The URL is generated from the title unless you provide one. Nothing
            is visible to visitors until you publish.
          </p>
        </div>
        <form className="editor-form" action={createPostAction}>
          <label>
            Story title
            <input name="title" required maxLength={160} autoFocus />
          </label>
          <label>
            Custom URL <small>optional</small>
            <div className="input-prefix">
              <span>/journal/</span>
              <input
                name="slug"
                maxLength={180}
                placeholder="kyoto-uji-and-nara"
              />
            </div>
          </label>
          <button className="primary-button" type="submit">
            Create draft
          </button>
        </form>
      </section>
    </main>
  );
}
