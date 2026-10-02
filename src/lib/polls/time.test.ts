import { describe, expect, it } from 'vitest';
import { formatPollDeadline, montrealDateTimeToUtc } from './time';

describe('Montreal poll time', () => {
  it('shows the Eastern winter and summer time rather than the server timezone', () => {
    expect(formatPollDeadline('2027-01-15T23:30:00Z')).toBe(
      'Jan 15, 6:30 PM EST',
    );
    expect(formatPollDeadline('2027-07-15T22:30:00Z')).toBe(
      'Jul 15, 6:30 PM EDT',
    );
  });
  it('interprets deadlines in Montreal even when the device is elsewhere', () => {
    expect(montrealDateTimeToUtc('2027-01-15T18:30')).toBe(
      '2027-01-15T23:30:00.000Z',
    );
    expect(montrealDateTimeToUtc('2027-07-15T18:30')).toBe(
      '2027-07-15T22:30:00.000Z',
    );
  });
  it('rejects invalid wall times and handles the daylight-saving changes', () => {
    expect(montrealDateTimeToUtc('invalid')).toBeNull();
    expect(montrealDateTimeToUtc('2027-02-30T18:30')).toBeNull();
    expect(montrealDateTimeToUtc('2027-03-14T02:30')).toBeNull();
    expect(montrealDateTimeToUtc('2027-11-07T01:30')).toBe(
      '2027-11-07T05:30:00.000Z',
    );
  });
});
