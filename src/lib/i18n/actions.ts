'use server';
import { cookies } from 'next/headers';
import { requireUser } from '@/lib/auth/dal';
import { isVisitorLocale } from './messages';

export async function setVisitorLocale(formData: FormData) {
  await requireUser();
  const locale = formData.get('locale');
  if (!isVisitorLocale(locale)) return;
  (await cookies()).set('visitor-locale', locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    httpOnly: true,
    sameSite: 'lax',
    secure:
      process.env.NODE_ENV === 'production' &&
      process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://') === true,
  });
}
