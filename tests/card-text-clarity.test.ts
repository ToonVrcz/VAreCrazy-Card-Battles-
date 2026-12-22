import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const files=["toon-cards.json","support-cards.json","spell-cards.json","trap-cards.json","signature-cards.json","element-cards.json","signature-cards-b.json","counter-trap.json","draw-cards.json"];
const cards=files.flatMap(file=>JSON.parse(readFileSync(new URL("../db/seed/"+file,import.meta.url),"utf8")));
const byId=new Map(cards.map((c:any)=>[c.character_id,c]));
const card=(id:string)=>byId.get(id) as any;
describe("card text clarity",()=>{
 it("contains the complete, non-duplicated 235-card inventory",()=>{expect(cards).toHaveLength(235);expect(byId.size).toBe(235);});
 it("removes known ambiguous stat, target, and damage wording",()=>{
  const patterns=[/ATK ขึ้นเป็นอย่างน้อย/,/DEF ขึ้นเป็นอย่างน้อย/,/ของมัน/,/ตัวนี้/,/ตัวละครนั้น/,/เลือดน้อยที่สุด/,/บาดเจ็บที่สุด/,/เสีย HP \d+/,/ลดตัวเลขความเสียหาย\/ผล/];
  const texts=cards.flatMap((c:any)=>[c.rules_text||"",...(c.effects||[]).map((e:any)=>e.description||"")]);
  for(const t of texts)for(const p of patterns)expect(t).not.toMatch(p);
 });
 it("describes linked-character requirements by character line, not only Lv.15",()=>{for(const c of cards.filter((x:any)=>x.support?.link)){expect(c.rules_text).toContain("ตัวละครสาย");expect(c.rules_text).not.toContain("Lv.15 ในสนาม");}});
 it("states actual draw, swap, poison, and evolution-cancel outcomes",()=>{expect(card("SPL-001").rules_text).not.toContain("ตัวคูณธาตุ");expect(card("SPL-007").rules_text).toContain("ไม่สามารถโจมตีได้ในเทิร์นนี้");expect(card("SPL-009").rules_text).toContain("ได้รับความเสียหาย 5");expect(card("SPL-034").rules_text).toContain("หากมือเต็ม การ์ดที่จั่วจะถูกส่งลงสุสาน");expect(card("TRP-005").rules_text).toContain("ไม่ต้องสังเวยตัวละคร");});
 it("names the correct target and automatic target selection",()=>{expect(card("TRP-050").rules_text).toContain("ตัวละครฝ่ายเราที่ทำลายเป้าหมายด้วยการโจมตี");expect(card("TRP-046").rules_text).toContain("สัดส่วน HP เหลืออยู่น้อยที่สุด");expect(card("TRP-073").rules_text).toContain("สัดส่วน HP เหลืออยู่น้อยที่สุด");});
 it("makes Evolution and themed Fusion requirements explicit",()=>{expect(card("EVO-001").rules_text).toContain("Lv.15 → Lv.40 ใช้ 1 ตัว");expect(card("EVO-001").rules_text).toContain("Lv.70 → Lv.99 ใช้ 3 ตัว");expect(card("FUS-002").rules_text).toContain("FOLLOW-YOU เป็นตัวหลัก");expect(card("FUS-002").rules_text).toContain("COPTER เป็นตัวรอง");expect(card("FUS-002").rules_text).toContain("ATK +6");});
 it("explains passive HP, capped growth, and discard-to-draw effects",()=>{expect(card("LALAPING-070").effects[1].description).toContain("HP สูงสุด 10 และ HP ปัจจุบัน 10");expect(card("I-M-GRAPE-015").effects[0].description).toContain("สูงสุด +15");expect(card("MON-015").effects[0].description).toContain("ทิ้งการ์ดจากมือ 1 ใบ แล้วจั่ว 1 ใบ");expect(card("TAN-015").effects[0].description).toContain("เด็คหลักก่อน");});
 it("describes revival as a player-selected Lv.15 card, not necessarily the most recently discarded one",()=>{expect(card("SPL-080").rules_text).toContain("เลือกตัวละคร Lv.15 จากสุสานฝ่ายเรา 1 ใบ");expect(card("TRP-070").rules_text).toContain("เลือกตัวละคร Lv.15 จากสุสานฝ่ายเรา 1 ใบ");expect(card("SPL-080").rules_text).toContain("มือเต็ม จะไม่เกิดผล");expect(card("TRP-070").rules_text).toContain("มือเต็ม จะไม่เกิดผล");});
 it("describes both stat floors on the same selected ally",()=>{expect(card("SPL-018").rules_text).toContain("เลือกตัวละครฝ่ายเราใบอื่น 1 ตัว");expect(card("SPL-018").rules_text).toContain("ATK ให้เป็นอย่างน้อย 30");expect(card("SPL-018").rules_text).toContain("DEF ให้เป็นอย่างน้อย 14");});
});