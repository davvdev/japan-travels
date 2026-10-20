import { createClient } from '@supabase/supabase-js';
import type { Database } from '../src/lib/supabase/database.types';
import { expect, type Page } from '@playwright/test';

export async function expandHomePoll(page: Page) {
  const dock = page.locator('.home-polls');
  await expect(dock).toHaveAttribute('data-ready', 'true');
  if (!(await dock.evaluate((element) => (element as HTMLDetailsElement).open)))
    await dock.locator('summary').click();
}

// A synthetic poll now archives the current poll. Restore that exact local
// record afterwards without changing votes, deadlines or new user work.
export async function preserveCurrentPoll() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
    throw new Error('Poll fixtures must use local Supabase.');
  }
  const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: previous, error } = await admin
    .from('polls')
    .select('id, state, opens_at, closes_at')
    .neq('state', 'archived')
    .maybeSingle();
  if (error) throw new Error('Could not preserve the current local poll.');
  return async () => {
    if (!previous) return;
    const { data: current, error } = await admin
      .from('polls')
      .select('id')
      .neq('state', 'archived')
      .maybeSingle();
    if (error) throw new Error('Could not check the current local poll.');
    if (current && current.id !== previous.id) return;
    const { error: restoreError } = await admin
      .from('polls')
      .update({
        state: previous.state,
        opens_at: previous.opens_at,
        closes_at: previous.closes_at,
      })
      .eq('id', previous.id);
    if (restoreError)
      throw new Error('Could not restore the original local poll.');
  };
}
