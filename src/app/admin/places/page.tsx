import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/dal';

export default async function RetiredPlacesPage() {
  await requireAdmin();
  redirect('/admin/posts');
}
