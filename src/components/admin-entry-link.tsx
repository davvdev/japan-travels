import Link from 'next/link';

export function AdminEntryLink() {
  return (
    <Link href="/admin/posts" prefetch={true}>
      Admin
    </Link>
  );
}
