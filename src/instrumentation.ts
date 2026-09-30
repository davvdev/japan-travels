import type { Instrumentation } from 'next';

import { logOperationalEvent } from '@/lib/operations/log';

export const onRequestError: Instrumentation.onRequestError = (
  error,
  _request,
  context,
) => {
  const digest =
    typeof error === 'object' &&
    error !== null &&
    'digest' in error &&
    typeof error.digest === 'string'
      ? error.digest
      : undefined;
  logOperationalEvent('request_error', {
    code: context.routeType,
    digest,
    scope: 'render',
  });
};
