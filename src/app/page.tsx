import { HomeContent } from '@/components/home-content';
import { signOut } from '@/lib/auth/actions';
import { requireUser } from '@/lib/auth/dal';

export default async function HomePage() {
  const profile = await requireUser();

  return (
    <HomeContent
      email={profile.email}
      role={profile.role}
      signOutAction={signOut}
    />
  );
}
