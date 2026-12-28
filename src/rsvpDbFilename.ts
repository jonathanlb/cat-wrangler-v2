export function getRsvpDbFilename(override?: string): string {
  return override ?? (process.env['RSVPS_SQLITE'] || 'data/rsvps.sqlite');
}
