import { getRsvpDbFilename } from '../src/rsvpDbFilename';

describe('getRsvpDbFilename', () => {
  const original = process.env['RSVPS_SQLITE'];

  afterEach(() => {
    if (original === undefined) {
      delete process.env['RSVPS_SQLITE'];
    } else {
      process.env['RSVPS_SQLITE'] = original;
    }
  });

  test('uses the default when RSVPS_SQLITE is unset', () => {
    delete process.env['RSVPS_SQLITE'];
    expect(getRsvpDbFilename()).toBe('data/rsvps.sqlite');
  });

  test('uses the default when RSVPS_SQLITE is empty', () => {
    process.env['RSVPS_SQLITE'] = '';
    expect(getRsvpDbFilename()).toBe('data/rsvps.sqlite');
  });

  test('reads RSVPS_SQLITE at call time, after dotenv can load it', () => {
    process.env['RSVPS_SQLITE'] = 'custom.sqlite';
    expect(getRsvpDbFilename()).toBe('custom.sqlite');
  });

  test('prefers the command line path over RSVPS_SQLITE', () => {
    process.env['RSVPS_SQLITE'] = 'custom.sqlite';
    expect(getRsvpDbFilename('other.sqlite')).toBe('other.sqlite');
  });

  test('preserves an explicitly supplied empty argument', () => {
    process.env['RSVPS_SQLITE'] = 'custom.sqlite';
    expect(getRsvpDbFilename('')).toBe('');
  });
});
