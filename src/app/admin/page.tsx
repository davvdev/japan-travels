import Link from 'next/link';

import { signOut } from '@/lib/auth/actions';
import { requireAdmin } from '@/lib/auth/dal';

export default async function AdminPage() {
  const administrator = await requireAdmin();

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="eyebrow">Sole administrator</p>
          <h1>Journal desk</h1>
          <p>Signed in as {administrator.email}</p>
        </div>
        <nav aria-label="Administrator navigation">
          <Link href="/">View journal</Link>
          <form action={signOut}>
            <button className="text-button" type="submit">
              Sign out
            </button>
          </form>
        </nav>
      </header>

      <section className="admin-grid" aria-label="Administrator tools">
        <Link className="admin-card" href="/admin/posts">
          <span>Phase 3</span>
          <h2>Stories</h2>
          <p>Create place-based sections, preview drafts, and publish once.</p>
        </Link>
        <Link className="admin-card" href="/admin/places">
          <span>Geography</span>
          <h2>Places</h2>
          <p>Curate the city-level destinations used by stories and the map.</p>
        </Link>
        <Link className="admin-card" href="/admin/invitations">
          <span>Access</span>
          <h2>Invitations</h2>
          <p>Invite, resend access to, or revoke individual visitors.</p>
        </Link>
        <Link className="admin-card" href="/admin/media">
          <span>Phase 2</span>
          <h2>Photo intake</h2>
          <p>
            Upload private test batches, extract place hints, and make safe
            display copies.
          </p>
        </Link>
        <article className="admin-card admin-card--muted">
          <span>Coming later</span>
          <h2>Destination polls</h2>
          <p>Polls follow the journal and place browsing experience.</p>
        </article>
      </section>
    </main>
  );
}
