import { HomeContent } from '@/components/home-content';
import { signOut } from '@/lib/auth/actions';
import { requireUser } from '@/lib/auth/dal';
import { getHomeJournalData } from '@/lib/content/visitor-dal';

export default async function HomePage() {
  const profile = await requireUser();
  const journal = await getHomeJournalData();

  return (
    <HomeContent
      email={profile.email}
      role={profile.role}
      latestStory={journal.latestStory}
      places={journal.places}
      signOutAction={signOut}
    />
  );
}
