import { createHash } from 'node:crypto';

/** Who is calling, for flood limits only (hashed, never stored raw).
 *  `peer` = the address Cloudflare saw (`cf-connecting-ip`): a caller cannot forge it. For traffic through our website it is one of a few Vercel servers.
 *  `client` = first `x-forwarded-for` entry (set by Vercel to the player's address) combined with `peer`, so a caller who forges the header
 *  while calling Supabase directly only ever affects keys under their own peer address.
 *  Both are empty when the platform sent neither (local dev, tests): then only the global limits apply. */
export interface Caller { client: string; peer: string }
const h = (s: string) => createHash('sha256').update('vcz-ip:' + s).digest('hex');
export function callerOf(headers: Record<string, string | undefined>): Caller {
  const peer = String(headers['cf-connecting-ip'] ?? '').trim();   // not x-real-ip: a caller may be able to set it
  if (!peer) return { client: '', peer: '' };
  const first = String(headers['x-forwarded-for'] ?? '').split(',')[0].trim();
  return { client: h((first || peer) + '|' + peer), peer: h('peer|' + peer) };
}
