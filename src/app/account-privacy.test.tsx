import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/dal', () => ({
  requireAdmin: vi.fn(),
  requireUser: vi.fn(),
}));
vi.mock('@/lib/auth/actions', () => ({
  signOut: vi.fn(),
  setAccountPassword: vi.fn(),
}));
vi.mock('@/lib/email/subscriptions', () => ({ getSubscription: vi.fn() }));
vi.mock('@/lib/email/provider', () => ({
  isPublicationEmailEnabled: () => true,
}));
vi.mock('@/lib/i18n/server', () => ({ getVisitorLocale: async () => 'en' }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: vi.fn(),
}));
vi.mock('@/components/admin-navigation', () => ({
  AdminNavigation: ({ children }: { children?: ReactNode }) => (
    <nav>{children}</nav>
  ),
}));
vi.mock('@/app/(visitor)/settings/actions', () => ({
  updateSubscriptionAction: vi.fn(),
}));
vi.mock('@/app/admin/invitations/actions', () => ({
  inviteVisitor: vi.fn(),
  resendInvitation: vi.fn(),
  revokeInvitation: vi.fn(),
}));
vi.mock('@/app/admin/notifications/actions', () => ({
  processNotificationsAction: vi.fn(),
}));

import { requireAdmin, requireUser } from '@/lib/auth/dal';
import { getSubscription } from '@/lib/email/subscriptions';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import SettingsPage from './(visitor)/settings/page';
import AdminLayout from './admin/layout';
import InvitationsPage from './admin/invitations/page';
import NotificationsPage from './admin/notifications/page';

const owner = {
  id: 'owner-profile',
  email: 'owner@private.example',
  display_name: 'Private owner',
  role: 'admin' as const,
  access_status: 'active' as const,
  created_at: '2026-10-20T00:00:00Z',
  updated_at: '2026-10-20T00:00:00Z',
};

beforeEach(() => {
  vi.mocked(requireAdmin).mockResolvedValue(owner);
  vi.mocked(requireUser).mockResolvedValue(owner);
  vi.mocked(getSubscription).mockResolvedValue({
    enabled: true,
    stories_enabled: true,
    polls_enabled: true,
    subscribed_at: owner.created_at,
    unsubscribed_at: null,
    updated_at: owner.updated_at,
  });
});
afterEach(cleanup);

describe('owner identity on private pages', () => {
  it('keeps administrator navigation and sign-out without revealing the account', async () => {
    const { container } = render(
      await AdminLayout({ children: <main>Stories</main> }),
    );
    expect(screen.queryByText('Administrator')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeVisible();
    expect(container.innerHTML).not.toContain(owner.email);
    expect(container.innerHTML).not.toContain(owner.display_name);
    expect(requireAdmin).toHaveBeenCalled();
  });

  it('keeps administrator email preferences and password controls without embedding the address', async () => {
    const { container } = render(
      await SettingsPage({ searchParams: Promise.resolve({}) }),
    );
    expect(
      screen.getByRole('button', { name: 'Save preferences' }),
    ).toBeVisible();
    expect(container.querySelector('#new-password')).toBeRequired();
    expect(container.innerHTML).not.toContain(owner.email);
  });

  it('keeps visitor settings minimal without displaying the notification address', async () => {
    const visitor = {
      ...owner,
      role: 'visitor' as const,
      email: 'reader@example.test',
    };
    vi.mocked(requireUser).mockResolvedValue(visitor);
    render(await SettingsPage({ searchParams: Promise.resolve({}) }));
    expect(
      screen.queryByText(`Updates are sent to ${visitor.email}.`),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: 'New journal entries' }),
    ).toBeChecked();
  });

  it.each([
    ['invitation', InvitationsPage],
    ['delivery', NotificationsPage],
  ])(
    'masks the owner in %s records while retaining other recipients',
    async (_, Page) => {
      const recipients = [owner.email, 'reader@example.test'];
      const records: Record<string, unknown[]> = {
        invitations: recipients.map((email, index) => ({
          id: `invite-${index}`,
          email,
          status: 'accepted',
          send_count: 1,
        })),
        email_deliveries: recipients.map((recipient_email, index) => ({
          id: `delivery-${index}`,
          recipient_email,
          post_title: 'A new story',
          state: 'sent',
          attempt_count: 1,
        })),
        operations_runs: [],
      };
      vi.mocked(createAdminSupabaseClient).mockReturnValue({
        from: (table: string) => {
          const result = Promise.resolve({ data: records[table], error: null });
          const query = {
            select: () => query,
            order: () => query,
            limit: () => query,
            maybeSingle: async () => ({
              data: records[table][0] ?? null,
              error: null,
            }),
            then: result.then.bind(result),
          };
          return query;
        },
      } as unknown as ReturnType<typeof createAdminSupabaseClient>);
      const { container } = render(
        await Page({ searchParams: Promise.resolve({}) }),
      );
      expect(screen.getByText('Administrator')).toBeVisible();
      expect(screen.getByText('reader@example.test')).toBeVisible();
      expect(container.innerHTML).not.toContain(owner.email);
    },
  );
});
