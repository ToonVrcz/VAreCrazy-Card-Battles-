// A player's own profile picture (owner 2026-12-24).
import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy, PICTURE } from '../src/server/economy';

const DIR = '/tmp/vcz-picture-storage';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, DIR);
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user, eco = new Economy(svc);
  return { db, svc, admin, eco, a: (await eco.createProfile('A')).key, b: (await eco.createProfile('B')).key };
}
const disk = (path: string) => join(DIR, path.replace(/^\/media\//, ''));

describe('player pictures', () => {
  it('uploading stores the file, becomes the profile picture and stays out of the shared gallery', async () => {
    const w = await world(), r = await w.eco.uploadPicture(w.a, PNG.toString('base64'));
    expect(r.avatar.path).toMatch(/^\/media\/[\w-]+\.png$/); expect(existsSync(disk(r.avatar.path))).toBe(true);
    expect(((await w.eco.me(w.a)) as any).avatar.path).toBe(r.avatar.path);
    expect((await w.eco.avatars()).items.map(i => i.id)).not.toContain(r.avatar.id);
  });
  it('another player cannot choose it', async () => {
    const w = await world(), r = await w.eco.uploadPicture(w.a, PNG.toString('base64'));
    await expect(w.eco.setAvatar(w.b, r.avatar.id)).rejects.toMatchObject({ code: 404 });
    await expect(w.eco.setAvatar(w.a, r.avatar.id)).resolves.toMatchObject({ ok: true });
  });
  it('uploading again replaces the old file and keeps one row per player', async () => {
    const w = await world(), one = await w.eco.uploadPicture(w.a, PNG.toString('base64')), two = await w.eco.uploadPicture(w.a, PNG.toString('base64'));
    expect(two.avatar.id).toBe(one.avatar.id); expect(two.avatar.path).not.toBe(one.avatar.path);
    expect(existsSync(disk(one.avatar.path))).toBe(false);
    expect((await w.db.query<any>(`SELECT count(*)::int n FROM media_assets`)).rows[0].n).toBe(1);
  });
  it('rejects a non-image, an oversized file, a guest without a profile and too many changes in a day', async () => {
    const w = await world();
    await expect(w.eco.uploadPicture(w.a, Buffer.from('<svg onload=alert(1)>').toString('base64'))).rejects.toMatchObject({ code: 400 });
    await expect(w.eco.uploadPicture(w.a, Buffer.concat([PNG, Buffer.alloc(PICTURE.maxBytes)]).toString('base64'))).rejects.toMatchObject({ code: 413 });
    await expect(w.eco.uploadPicture(undefined, PNG.toString('base64'))).rejects.toMatchObject({ code: 401 });
    for (let i = 0; i < PICTURE.perDay; i++) await w.eco.uploadPicture(w.a, PNG.toString('base64'));
    await expect(w.eco.uploadPicture(w.a, PNG.toString('base64'))).rejects.toMatchObject({ code: 429 });
  });
  it('the admin sees who uploaded it and deleting removes the file', async () => {
    const w = await world(), r = await w.eco.uploadPicture(w.a, PNG.toString('base64'));
    const item = (await w.svc.listAvatars(w.admin)).items.find(i => i.id === r.avatar.id)!;
    expect(item).toMatchObject({ source: 'player', owner: 'A' });
    await w.svc.deleteAvatar(w.admin, r.avatar.id);
    expect(existsSync(disk(r.avatar.path))).toBe(false); expect(((await w.eco.me(w.a)) as any).avatar).toBeNull();
  });
});
