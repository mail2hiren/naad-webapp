let seq = 0;

/**
 * A channel name no other listener is using. Supabase returns the existing
 * channel when a name is reused, and adding a listener to a channel that is
 * already subscribed throws, so two parts of one screen watching the same
 * table (e.g. the chart's summary and its Orders tab both watching
 * follow-ups) must each get their own channel.
 */
export function channelName(base: string): string {
  seq += 1;
  return `${base}-${seq}-${Math.random().toString(36).slice(2, 7)}`;
}
