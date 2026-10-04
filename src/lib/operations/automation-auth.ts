import { createHash, timingSafeEqual } from 'node:crypto';

export const OPERATIONS_PATH = '/api/operations/run';

export function authorizeOperationsRequest(request: Request) {
  const secret = process.env.OPERATIONS_TOKEN;
  if (!secret || secret.length < 32) return false;
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production')
    return false;
  try {
    const url = new URL(request.url);
    const expected = new URL(process.env.NEXT_PUBLIC_APP_URL ?? '');
    if (url.origin !== expected.origin || url.pathname !== OPERATIONS_PATH)
      return false;
    if (
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
      url.protocol !== 'https:'
    )
      return false;
    const header = request.headers.get('authorization') ?? '';
    if (header.length > 1024) return false;
    const hash = (value: string) => createHash('sha256').update(value).digest();
    return timingSafeEqual(hash(header), hash(`Bearer ${secret}`));
  } catch {
    return false;
  }
}
