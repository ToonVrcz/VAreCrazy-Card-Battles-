// Partner ultimates (owner 2027-01-02: no two characters share one). A card id maps to one part at full strength or two parts at half strength.
export const ULT_PARTS: Record<string, { kind: 'atk' | 'heal' | 'draw' | 'damage' | 'protect'; strong: string; half: string; n: [number, number] }> = {
  A: { kind: 'damage', strong: 'ศัตรูทุกตัวเสีย HP 20', half: 'ศัตรูทุกตัวเสีย HP 10', n: [20, 10] },
  B: { kind: 'damage', strong: 'ศัตรูที่ ATK สูงสุดเสีย HP 45', half: 'ศัตรูที่ ATK สูงสุดเสีย HP 25', n: [45, 25] },
  C: { kind: 'damage', strong: 'ศัตรูเสีย LP 20', half: 'ศัตรูเสีย LP 10', n: [20, 10] },
  D: { kind: 'heal', strong: 'ฝ่ายเราทุกตัวฟื้น HP 30', half: 'ฝ่ายเราทุกตัวฟื้น HP 15', n: [30, 15] },
  E: { kind: 'heal', strong: 'ฟื้น LP ตัวเอง 25', half: 'ฟื้น LP ตัวเอง 12', n: [25, 12] },
  F: { kind: 'atk', strong: 'ฝ่ายเราทุกตัว ATK +15 ในเทิร์นนี้', half: 'ฝ่ายเราทุกตัว ATK +8 ในเทิร์นนี้', n: [15, 8] },
  G: { kind: 'atk', strong: 'ฝ่ายเราทุกตัว DEF +10 ถึงจบเทิร์นศัตรู', half: 'ฝ่ายเราทุกตัว DEF +5 ถึงจบเทิร์นศัตรู', n: [10, 5] },
  H: { kind: 'atk', strong: 'ศัตรูทุกตัว ATK −15 ถึงจบเทิร์นศัตรู', half: 'ศัตรูทุกตัว ATK −8 ถึงจบเทิร์นศัตรู', n: [15, 8] },
  I: { kind: 'atk', strong: 'ศัตรูทุกตัว DEF −12 ในเทิร์นนี้', half: 'ศัตรูทุกตัว DEF −6 ในเทิร์นนี้', n: [12, 6] },
  J: { kind: 'draw', strong: 'จั่ว 3 ใบ', half: 'จั่ว 1 ใบ', n: [3, 1] },
  K: { kind: 'protect', strong: 'ฝ่ายเราทุกตัว ศัตรูเลือกเป็นเป้าเอฟเฟกต์ไม่ได้ ถึงจบเทิร์นศัตรู', half: 'ตัวที่ HP น้อยสุดของเรา ศัตรูเลือกเป็นเป้าเอฟเฟกต์ไม่ได้ ถึงจบเทิร์นศัตรู', n: [0, 0] },
  L: { kind: 'draw', strong: 'เก็บตัวละคร Lv.15 จากสุสานขึ้นมือ 2 ใบ', half: 'เก็บตัวละคร Lv.15 จากสุสานขึ้นมือ 1 ใบ', n: [2, 1] },
  M: { kind: 'damage', strong: 'ทำลายศัตรูที่ ATK สูงสุด', half: 'ทำลายศัตรูที่ HP น้อยสุด', n: [0, 0] },
  N: { kind: 'protect', strong: 'ทำลายกับดักที่คว่ำอยู่ของศัตรูทั้งหมด', half: 'ทำลายกับดักที่คว่ำอยู่ของศัตรู 1 ใบ', n: [9, 1] },
  O: { kind: 'protect', strong: 'ศัตรูที่ ATK สูงสุด 2 ตัว โจมตีไม่ได้ในเทิร์นถัดไป', half: 'ศัตรูที่ ATK สูงสุด 1 ตัว โจมตีไม่ได้ในเทิร์นถัดไป', n: [2, 1] },
  P: { kind: 'atk', strong: 'ตัวที่ ATK สูงสุดของเรา โจมตีได้อีก 1 ครั้ง และ ATK +10 ในเทิร์นนี้', half: 'ตัวที่ ATK สูงสุดของเรา โจมตีได้อีก 1 ครั้ง', n: [10, 0] },
};
export const ULT_TABLE: Record<string, string> = {
  '1GOKU-015': 'A',   // GUIDETEN
  'BABY-015': 'E',   // BABY
  'BACKJI-015': 'D',   // Backji
  'BADGUY-015': 'H',   // BADGUY
  'BAM-015': 'F',   // BAM
  'BAMMIE-015': 'DE',   // BAMMIE
  'BOBO-015': 'DH',   // BOBO
  'CHAEM-015': 'J',   // CHAEM
  'CUTIE-015': 'N',   // CUTIE
  'DNMAN-015': 'B',   // DNMAN
  'FOLLOW-YOU-015': 'C',   // FOLLOW YOU
  'GOD-WA-015': 'I',   // GOD WA
  'I-M-GRAPE-015': 'AF',   // I'm Grape
  'JAOJAY-015': 'M',   // JAOJAY
  'LALAPING-015': 'L',   // LALAPING
  'LEON-S-KENNEDY-015': 'CL',   // FEAW THE NECRO
  'LINLADA-015': 'P',   // LINLADA
  'LORDNAM-015': 'CH',   // LORDNAM
  'LUCKY-015': 'DM',   // LUCKY
  'MELON-015': 'G',   // MELON
  'MIKI-015': 'BF',   // MIKI
  'MON-015': 'AI',   // MON
  'NONG-TAENGMO-015': 'JN',   // NONG TAENGMO
  'NORMAN-015': 'FP',   // NORMAN
  'OUFILLING-015': 'HL',   // Oufilling
  'PIKACHU-015': 'BP',   // RAT THUNDER
  'PK-015': 'JK',   // PK
  'PKXCY-015': 'FG',   // PKXCY
  'SATOSHI-015': 'EK',   // Satoshi
  'SKYMOON-015': 'JL',   // SkyMoon
  'SMILE-015': 'EM',   // SMILE
  'SOMYES-015': 'O',   // SOMYES
  'TAN-015': 'DG',   // TAN
  'TEE-015': 'AH',   // TEE
  'THAI26-015': 'BG',   // ตดในลิฟ
  'THAI32-015': 'K',   // ท้ายแมม อิตาลี่
  'THOMAS-015': 'AC',   // THOMAS
  'WENDYWENDIE-015': 'IO',   // WENDYWENDIE
  'ZEESKY-015': 'BI',   // ZeeSky
  'POINT-015': 'CN',   // POINT
  'ASUNA-015': 'EL',   // ASUNA
  'SKYRA-015': 'OP',   // Skyra
  'NOTE-015': 'JP',   // Note
  'LEGO-015': 'GK',   // Lego
  'MELODY-015': 'IN',   // Melody
  'NENE-015': 'GO',   // Nene
  'KK-015': 'HN',   // KK
  'CAT-015': 'JM',   // Cat
  'COPTER-015': 'MP',   // Copter
  'ALPHA-MOTHER-015': 'AL',   // Alpha Mother
  'WOLF-CUB-015': 'LN',   // Wolf Cub
  'FOREST-SEEKER-015': 'MN',   // Forest Seeker
  'RELIC-KEEPER-015': 'DK',   // Relic Keeper
  'DISCIPLE-015': 'HI',   // Disciple
  'MOONFANG-015': 'EO',   // Moonfang
  'CLOAKED-COPTER-015': 'BC',   // Cloaked Copter
  'ALPHA-HOUND-015': 'CF',   // Alpha Hound
  'MAP-KEEPER-015': 'JO',   // Map Keeper
  'CRYSTAL-WARDEN-015': 'DL',   // Crystal Warden
  'LANTERN-CHILD-015': 'AP',   // Lantern Child
  'CHOIR-SISTER-015': 'EG',   // Choir Sister
  'PILGRIM-015': 'KN',   // Pilgrim
  'BUBBLE-SPRITE-015': 'EH',   // Bubble Sprite
  'FEAST-KNIGHT-015': 'DO',   // Feast Knight
  'SHADE-BROKER-015': 'AO',   // Shade Broker
  'FORGE-APPRENTICE-015': 'BJ',   // Forge Apprentice
  'MIST-WALKER-015': 'CI',   // Mist Walker
  'LOST-SOUL-015': 'CK',   // Lost Soul
  'LAMP-NURSE-015': 'EF',   // Lamp Nurse
  'PAGE-SPRITE-015': 'IJ',   // Page Sprite
  'EMBER-SQUIRE-015': 'AM',   // Ember Squire
  'HARBOR-BOATMAN-015': 'BD',   // Harbor Boatman
  'MARKET-CAT-015': 'NP',   // Market Cat
  'RAIN-COURIER-015': 'BO',   // Rain Courier
  'VINE-GOLEM-015': 'LM',   // Vine Golem
  'CAVE-CUB-015': 'GH',   // Cave Cub
  'BOOK-GHOST-015': 'CG',   // Book Ghost
  'MIRROR-SCRIBE-015': 'AK',   // Mirror Scribe
};
