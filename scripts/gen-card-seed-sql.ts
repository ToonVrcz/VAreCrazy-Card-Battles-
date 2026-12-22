import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const dir=resolve(process.cwd(),"db/seed");
const packs: { json: string; sql: string; inDraw?: boolean }[] = [{json:"signature-cards.json",sql:"signature-cards.sql"},{json:"element-cards.json",sql:"element-cards.sql"},{json:"signature-cards-b.json",sql:"signature-cards-b.sql"},{json:"counter-trap.json",sql:"counter-trap.sql"},{json:"draw-cards.json",sql:"draw-cards.sql",inDraw:true}];
const q=(v:unknown)=>"E'"+String(v??"").replace(/\\/g,"\\\\").replace(/'/g,"''").replace(/\r/g,"\\r").replace(/\n/g,"\\n")+"'";
for(const pack of packs){
 const cards=JSON.parse(readFileSync(resolve(dir,pack.json),"utf8"));
 const lines=["-- Auto-generated from db/seed/"+pack.json+". Do not edit by hand.","-- Regenerate with: npx tsx scripts/gen-card-seed-sql.ts",""];
 for(const c of cards){
  const img=c.image_path||("assets/cards/"+c.character_id+".jpg");
  lines.push("INSERT INTO media_assets(storage_path,mime_type) VALUES ("+q(img)+",'image/jpeg') ON CONFLICT (storage_path) DO NOTHING;");
  const cols=["character_id","name","card_type","rules_text","shop_price_points","status","support","media_id"];
  const vals=[q(c.character_id),q(c.name),q(c.card_type),q(c.rules_text||""),c.shop_price_points==null?"NULL":String(c.shop_price_points),q(c.status||"draft"),c.support==null?"NULL":q(JSON.stringify(c.support))+"::jsonb","(SELECT id FROM media_assets WHERE storage_path = "+q(img)+")"];
  if(pack.inDraw){cols.push("in_draw");vals.push(c.in_draw?"true":"false");}
  lines.push("INSERT INTO cards ("+cols.join(", ")+") VALUES ("+vals.join(", ")+") ON CONFLICT (character_id) DO NOTHING;","");
 }
 writeFileSync(resolve(dir,pack.sql),lines.join("\n").trimEnd()+"\n");
 process.stdout.write(pack.json+": "+cards.length+" cards -> "+pack.sql+"\n");
}