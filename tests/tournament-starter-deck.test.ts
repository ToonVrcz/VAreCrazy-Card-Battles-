import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// A player who never saved a deck must still be able to ready up: fall back to the starter deck, like rooms do.
describe('tournament ready/check-in deck', () => {
  const html = readFileSync('public/play.html', 'utf8');
  const fn = html.slice(html.indexOf('function tourneyAction('), html.indexOf('async function tourneyView('));
  it('uses the starter deck when no saved deck is active', () => {
    expect(fn).toContain('deck:deckIdsOrStarter()');
    expect(fn).not.toContain('throw new Error');
  });
  it('says which deck will be used', () => {
    expect(fn).toContain("'เด็คมือใหม่ (สำเร็จรูป)'");
  });
});

describe('tournament game-over screen', () => {
  const html = readFileSync('public/play.html', 'utf8');
  it('remembers the room belongs to a tournament, also after a refresh', () => {
    expect(html).toContain("deckName:'ทัวร์นาเมนต์',tn:TNID||tnGet(TNK)");
    expect(html).toContain('spec:!!ON.spec,tn:ON.tn');
    expect(html).toContain('spec:r.spectator===true,tn:s.tn');
  });
  it('offers no rematch and returns to the tournament', () => {
    expect(html).toContain('if(!w||!ON||ON.spec||ON.tn)return');
    expect(html).toContain("if(ON&&!SP&&!ON.tn)OA('/'+ON.code+'/rematch'");
    expect(html).toContain("'กลับไปทัวร์นาเมนต์':'กลับหน้าหลัก'");
    expect(html).toContain('เกมทัวร์นาเมนต์ ไม่มี Point จากแมตช์');
  });
});
