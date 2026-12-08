import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp, migrateDown } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';

async function setup() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const u = (await svc.login('a@x.com', 'password123')).user;
  return { db, svc, u, eco: new Economy(svc) };
}
const match = async (db: PGlite, id: string, w: string | null, l: string | null, paid: boolean) => {
  await db.query(`INSERT INTO pvp_matches(id,room_code,player0_id,player1_id,seat0_profile,seat1_profile,winner_seat,end_reason,turns) VALUES ($1::uuid,'ABCDE',$2,$3,true,true,0,'normal',8)`, [id, w, l]);
  await db.query(`INSERT INTO pvp_match_players(match_id,seat,player_id,has_profile,is_winner,reward_points,reward_vrcoin) VALUES ($1::uuid,0,$2,true,true,$4,0),($1::uuid,1,$3,true,false,$5,0)`, [id, w, l, paid ? 200 : 0, paid ? 200 : 0]);
};

describe('ranking + events', () => {
  it('ranks by counted wins only, hides ids, returns own rank', async () => {
    const { db, eco } = await setup();
    const a = await eco.createProfile('Alpha'), b = await eco.createProfile('Beta'), c = await eco.createProfile('Gamma');
    const id = async (p: any) => (await eco.resolve(p.key))!;
    const [ia, ib, ic] = [await id(a), await id(b), await id(c)];
    await match(db, '00000000-0000-4000-8000-000000000001', ia, ib, true);
    await match(db, '00000000-0000-4000-8000-000000000002', ia, ib, true);
    await match(db, '00000000-0000-4000-8000-000000000003', ib, ia, true);
    await match(db, '00000000-0000-4000-8000-000000000004', ic, ia, false);   // not paid -> does not count
    const r = await eco.ranking(b.key);
    expect(r.items.map((x: any) => [x.name, x.wins, x.matches])).toEqual([['Alpha', 2, 3], ['Beta', 1, 3]]);
    expect(r.me).toMatchObject({ name: 'Beta', rank: 2 });
    expect(JSON.stringify(r)).not.toMatch(/"id"|key|hash/i);
    expect((await eco.ranking(c.key)).me).toBeNull();
    expect((await eco.ranking(undefined)).me).toBeNull();
  });
  it('events: admin CRUD, window + active filtering, rollback', async () => {
    const { db, svc, u, eco } = await setup();
    const past = new Date(Date.now() - 86400e3).toISOString(), future = new Date(Date.now() + 86400e3).toISOString();
    const a = await svc.addEvent(u, { title: 'เปิดตัว', body: 'ข้อความ' });
    const b = await svc.addEvent(u, { title: 'จบแล้ว', ends_at: past });
    await svc.addEvent(u, { title: 'ยังไม่เริ่ม', starts_at: future });
    const off = await svc.addEvent(u, { title: 'ปิดอยู่', active: false });
    expect((await eco.events()).items.map((x: any) => x.title)).toEqual(['เปิดตัว']);
    await svc.updateEvent(u, off.id, { active: true });
    expect((await eco.events()).items.length).toBe(2);
    await expect(svc.addEvent(u, { title: '' })).rejects.toThrow();
    await expect(svc.addEvent(u, { title: 'x', starts_at: future, ends_at: past })).rejects.toThrow();
    await svc.deleteEvent(u, b.id);
    expect((await svc.listEvents(u)).items.length).toBe(3);
    await expect(svc.deleteEvent(u, '00000000-0000-4000-8000-0000000000ff')).rejects.toThrow();
    await migrateDown(db);
    expect((await db.query<any>(`SELECT to_regclass('public.play_events') t`)).rows[0].t).toBeNull();
  });
});

describe('in-game feedback', () => {
  it('stores text reports, validates, limits per profile, admin can mark done / delete', async () => {
    const { svc, u, eco } = await setup();
    const p = await eco.createProfile('Tester');
    await expect(eco.submitFeedback(p.key, { category: 'bug', message: 'สั้น' })).rejects.toThrow();
    await expect(eco.submitFeedback(p.key, { category: 'x', message: 'ข้อความยาวพอแล้ว' })).rejects.toThrow();
    for (let i = 0; i < 5; i++) await eco.submitFeedback(p.key, { category: 'card', message: 'การ์ดทำงานไม่ตรง ' + i, page: 'game' });
    await expect(eco.submitFeedback(p.key, { category: 'bug', message: 'ครั้งที่หกควรโดนจำกัด' })).rejects.toMatchObject({ code: 429 });
    await eco.submitFeedback(undefined, { category: 'idea', message: 'ไม่ล็อกอินก็ส่งได้', page: '<script>' });
    const l = (await svc.listFeedback(u)).items;
    expect(l.length).toBe(6); expect(l.find((x: any) => x.player === 'Tester')).toBeTruthy(); expect(l.every((x: any) => !/[<>]/.test(x.page))).toBe(true);
    await svc.setFeedbackStatus(u, l[0].id, { status: 'done' });
    await expect(svc.setFeedbackStatus(u, l[0].id, { status: 'zzz' })).rejects.toThrow();
    await svc.deleteFeedback(u, l[1].id);
    expect((await svc.listFeedback(u)).items.length).toBe(5);
  });
});

describe('feedback -> Discord hook', () => {
  it('calls the optional hook with the report and survives a failing hook', async () => {
    const { eco } = await setup();
    const p = await eco.createProfile('Hooky'); const got: any[] = [];
    (globalThis as any).__feedbackHook = async (r: any) => { got.push(r) };
    await eco.submitFeedback(p.key, { category: 'bug', message: 'ปุ่มโจมตีไม่ทำงาน', page: 'game' });
    expect(got).toEqual([{ category: 'bug', message: 'ปุ่มโจมตีไม่ทำงาน', page: 'game', player: 'Hooky' }]);
    (globalThis as any).__feedbackHook = async () => { throw new Error('discord down') };
    await expect(eco.submitFeedback(p.key, { category: 'idea', message: 'ข้อเสนอทดสอบ ok' })).resolves.toEqual({ ok: true });
    delete (globalThis as any).__feedbackHook;
  });
});
