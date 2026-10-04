import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ limit: vi.fn(), ilike: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ ilike: mocks.ilike }) }) }),
  }),
}));
import { searchLocations } from './search-locations.server';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('MAPBOX_SECRET_TOKEN', '');
  vi.stubEnv('NEXT_PUBLIC_MAPBOX_TOKEN', '');
  mocks.ilike.mockReturnValue({ limit: mocks.limit });
  mocks.limit.mockResolvedValue({ data: [], error: null });
});
afterEach(() => vi.unstubAllEnvs());

describe('free story location search', () => {
  it('finds previously saved custom worldwide places without a geocoding account', async () => {
    mocks.limit.mockResolvedValue({
      data: [
        {
          id: 'saved-city',
          name: 'Île-Bizard',
          region: 'Québec',
          country_code: 'CA',
          representative_latitude: 45.5,
          representative_longitude: -73.9,
        },
      ],
      error: null,
    });
    const response = await searchLocations('Île');
    expect(response.worldwideSearchEnabled).toBe(false);
    expect(response.results[0]).toMatchObject({
      name: 'Île-Bizard',
      source: 'manual',
      latitude: 45.5,
      countryCode: 'CA',
    });
    expect(response.message).toBeNull();
  });
  it('keeps the Japan catalog and offers manual placement for missing cities', async () => {
    expect((await searchLocations('Nara')).results[0].name).toBe('Nara');
    expect((await searchLocations('Unknown fixture')).message).toContain(
      'Add a custom place',
    );
  });
  it('does not interpret SQL wildcard characters as an unrestricted search', async () => {
    await searchLocations('a%b_c');
    expect(mocks.ilike).toHaveBeenCalledWith('name', '%a\\%b\\_c%');
  });
});
