'use client';

import Link from 'next/link';
import { useState, type ComponentProps } from 'react';

// Editors can contain many photos. Warm only the record the author points at,
// focuses or touches, instead of fetching every editor and preview in a list.
export function AdminContentLink({
  onPointerEnter,
  onFocus,
  onTouchStart,
  ...props
}: ComponentProps<typeof Link>) {
  const [intent, setIntent] = useState(false);
  return (
    <Link
      {...props}
      prefetch={intent}
      onPointerEnter={(event) => {
        setIntent(true);
        onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        setIntent(true);
        onFocus?.(event);
      }}
      onTouchStart={(event) => {
        setIntent(true);
        onTouchStart?.(event);
      }}
    />
  );
}
