import 'server-only';
import { cookies } from 'next/headers';
import { isVisitorLocale } from './messages';

export async function getVisitorLocale() {
  const value = (await cookies()).get('visitor-locale')?.value;
  return isVisitorLocale(value) ? value : 'en';
}
