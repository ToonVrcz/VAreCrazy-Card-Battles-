import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
async function setup() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db); svc.put = async () => {};
  await svc.createUser('a@local', 'admin12345', 'super_admin');
  await svc.createUser('v@local', 'viewer1234', 'viewer');
  return { svc, eco: new Economy(svc), u: (await svc.login('a@local', 'admin12345')).user, v: (await svc.login('v@local', 'viewer1234')).user };
}
describe('site images', () => {
  it('set / list / public / clear, links validated, viewer cannot write', async () => {
    const { svc, eco, u, v } = await setup();
    const m = await svc.uploadMedia(u, 'e.png', 'image/png', PNG);
    expect((await svc.listSiteImages(u)).items.every((x: any) => !x.set)).toBe(true);
    expect((await eco.siteImages()).items).toEqual({});
    await svc.setSiteImage(u, 'event_1', { media_id: m.id, title: 'Hello', subtitle: 'Sub', link: 'shop' });
    await svc.setSiteImage(u, 'event_2', { media_id: m.id, link: 'https://example.com/x' });
    const pub = (await eco.siteImages()).items as any;
    expect(pub.event_1).toEqual({ path: '/' + m.storage_path, title: 'Hello', subtitle: 'Sub', link: 'shop' });
    expect(pub.event_2.link).toBe('https://example.com/x');
    await svc.setSiteImage(u, 'event_2', { title: 'T', link: '', active: false });          // keep media, hide
    expect((await eco.siteImages()).items).not.toHaveProperty('event_2');
    await expect(svc.setSiteImage(u, 'event_1', { link: 'javascript:alert(1)' })).rejects.toThrow();
    await expect(svc.setSiteImage(u, 'event_1', { link: 'data:text/html,x' })).rejects.toThrow();
    await expect(svc.setSiteImage(u, 'nope', { media_id: m.id })).rejects.toThrow();
    await expect(svc.setSiteImage(u, 'event_3', {})).rejects.toThrow();                      // no media yet
    await expect(svc.setSiteImage(v, 'event_3', { media_id: m.id })).rejects.toThrow();
    await svc.deleteSiteImage(u, 'event_1');
    expect((await svc.listSiteImages(u)).items.find((x: any) => x.slot === 'event_1').set).toBe(false);
  });
});
