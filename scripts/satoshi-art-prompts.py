#!/usr/bin/env python3
"""Prompts for the SATOSHI story pictures (Figma file 1o1VEwNR7rDL9ti9xPGMNH, generate_image, default model, 9 credits each).
Usage: python3 scripts/satoshi-art-prompts.py [id ...]   prints the full prompt of each picture that is still missing in assets/story/satoshi/."""
import os, sys
C = dict(
 SATOSHI="SATOSHI: a kind young male doctor, short black hair, round glasses, white shirt with rolled sleeves, dark brown vest and tie, dark navy cloak, carrying a worn old brown leather book whose pages glow gold",
 BAM="BAM: a tough young swordswoman, long wavy dark brown hair, brown eyes, sharp eyebrows, black plate armor with dark red trim, a glowing red-gold flaming sword at her side",
 POINT="POINT: a sleepy-eyed young woman, messy long dark purple-black hair with gold X hairpins, purple headphones around her neck, oversized black and purple hooded robe with gold lines, violet sound waves floating around her",
 OUFILLING="OUFILLING: a pale thin young man with messy dark brown hair and a tired half smile, dark circles under his eyes, black robe with skull clasps and purple lining, small cute purple ghosts floating around him",
 ZEESKY="ZEESKY: a cheerful small young woman with short light blue hair, white sailor-style cap, white and navy cloak, a mage staff, glowing blue cubes crackling with lightning",
 LUCKY="LUCKY: a confident young woman with long straight black hair, light blue bucket hat with colorful flowers, white and blue cropped jacket, leather belts, short daggers, ribbons of water swirling around her",
 CHAEM="CHAEM: a shrewd young merchant woman, black hair in a loose bun, white pin-striped shirt with rolled sleeves, brown leather suspenders, holding a gold coin",
 JAOJAY="JAOJAY: a serious young male thief, short black hair under a dark gray hood, gray tunic, fingerless gloves, two curved daggers",
 CUTIE="CUTIE: an elegant witch with long wavy auburn hair, dark green and purple long-sleeved high-collared robe, wooden staff wrapped in glowing green vines",
 NORMAN="NORMAN: a huge brown bear knight standing upright, bronze armor, red scarf, broad sword",
 KK="KK: a drowsy young male alchemist, messy black hair, purple goggles on his head, white and purple coat with buckles, potion bottles",
 LALAPING="LALAPING: a cheerful priestess with long wavy pink hair and a white flower hair ornament, white and gold robe, golden staff with a pink crystal")
STYLE = " Detailed high quality anime fantasy illustration, clean lineart, cinematic lighting, rich colors, wide scene with faces fully inside the frame. Everyone fully and modestly dressed. No text, no letters, no logo, no border."
W, T, S = (1536, 864), (864, 1536), (1024, 1024)
P = {  # id: (size, people, scene)
 'portraits-1': (S, 'BAM POINT OUFILLING ZEESKY', 'A clean 2x2 grid of four separate head-and-shoulders character portraits, equal square cells, each character alone, centered, facing the viewer, full head visible, soft dark blue gradient background in every cell. Top left BAM, top right POINT, bottom left OUFILLING, bottom right ZEESKY.'),
 'portraits-2': (S, 'LUCKY CHAEM JAOJAY CUTIE', 'A clean 2x2 grid of four separate head-and-shoulders character portraits, equal square cells, each character alone, centered, facing the viewer, full head visible, soft dark blue gradient background in every cell. Top left LUCKY, top right CHAEM, bottom left JAOJAY, bottom right CUTIE.'),
 'portraits-3': (S, 'NORMAN KK', 'Two separate head-and-shoulders character portraits side by side in two equal halves, each alone, centered, full head visible, soft dark blue gradient background. Left NORMAN, right KK.'),
 'op-01': (W, '', 'A small wooden doctor house alone on a grassy hill at the edge of a sleeping fantasy town, deep night, one warm lantern burning by the door, stars and thin clouds.'),
 'op-02': (W, 'SATOSHI', 'Inside a cozy wooden clinic at night with shelves of herbs and bottles, SATOSHI opens the old leather book, golden light and tiny symbols rise from the pages and light his gentle face.'),
 'op-03': (W, 'SATOSHI POINT', 'The clinic door swings open to the dark night. POINT lunges in and grabs at the glowing book, violet sound waves bursting around her. SATOSHI holds on to the book in surprise.'),
 'op-04': (W, 'SATOSHI BAM', 'Five glowing golden pages fly out of the clinic window into the night wind. SATOSHI reaches after them holding the torn book. BAM leans in the doorway with crossed arms, annoyed.'),
 'op-05': (W, 'ZEESKY SATOSHI BAM', 'Early morning on a stone town wall. ZEESKY sits on the edge and points to the horizon where five thin golden trails of wind split in five directions. SATOSHI and BAM look on.'),
 'lucky-01': (W, 'LUCKY', 'A lively river harbor at sunset, wooden boats and lanterns, a small crowd cheering around LUCKY as she flips a shining coin high into the air.'),
 'lucky-02': (W, 'LUCKY', 'LUCKY smiles confidently on a wooden pier at dusk, holding one glowing golden page between two fingers, ribbons of water spiraling around her, ready to fight.'),
 'lucky-03': (W, 'SATOSHI LUCKY BAM', 'On the pier under lanterns, SATOSHI checks the pulse on LUCKY wrist with a calm smile while she looks worried. BAM behind them holds one glowing golden page.'),
 'chaem-01': (W, 'CHAEM', 'A magical night market street with paper lanterns, CHAEM behind a wooden stall crowded with potion bottles, scrolls and curios, customers passing by.'),
 'chaem-02': (W, 'CHAEM', 'CHAEM leans over her stall and shows off one glowing golden page on a velvet cushion, a coin in her other hand, a playful bargaining smile, warm lantern light.'),
 'chaem-03': (W, 'CHAEM SATOSHI BAM', 'At the market stall CHAEM reluctantly hands a glowing golden page to SATOSHI, looking away with a pout. BAM stares at SATOSHI in disbelief.'),
 'jaojay-01': (W, 'JAOJAY', 'Rain pours over the tiled rooftops of a fantasy town at night, the hooded silhouette of JAOJAY leaps between two roofs, blue moonlight, splashing water.'),
 'jaojay-02': (W, 'JAOJAY', 'JAOJAY crouches on a wet rooftop with two curved daggers ready, one glowing golden page tucked in his belt, rain and streams of water curling around him.'),
 'jaojay-03': (W, 'SATOSHI JAOJAY', 'Under the eaves of a house while it rains, SATOSHI wraps a clean white bandage around the forearm of JAOJAY, who sits on a crate with his hood down, a little embarrassed.'),
 'cutie-01': (W, '', 'A tall white stone tower at dusk completely wrapped in huge glowing green vines and leaves, green light leaking from its windows, fireflies.'),
 'cutie-02': (W, 'CUTIE', 'Inside a round tower room covered in glowing vines, CUTIE casts a spell with her staff, one golden page floating in the middle of a spiral of green vines, proud smile.'),
 'cutie-03': (W, 'SATOSHI BAM CUTIE', 'Comedy scene in a room where the walls, floor and furniture are all glowing green. BAM scratches her arm with an irritated face, SATOSHI calmly opens a golden page, CUTIE shrugs.'),
 'norman-01': (W, '', 'A cave mouth in a deep old forest at night with warm golden light spilling out, several resting villagers asleep on leaf beds under blankets inside, peaceful.'),
 'norman-02': (W, 'NORMAN', 'NORMAN stands guard blocking the cave entrance, his sword planted in the ground, firelight behind him, stern and protective.'),
 'norman-03': (W, 'SATOSHI NORMAN', 'Inside the warm cave SATOSHI sits beside a peacefully sleeping villager under a blanket, and NORMAN bows his head and offers him one glowing golden page on his big paw.'),
 'road-02': (W, 'KK SATOSHI BAM', 'A messy alchemy workshop, KK dips a wrinkled golden page into a large glass flask of softly glowing lilac liquid. SATOSHI watches with interest, BAM takes a cautious step back.'),
 'c2-01': (W, 'LALAPING SATOSHI BAM', 'In a white crystal temple LALAPING raises her staff, pink and gold light joins five golden pages back into the open floating book. SATOSHI and BAM watch in wonder.'),
 'c2-02': (W, 'SATOSHI BAM', 'A fantasy town street under a pale gray sky, tired townspeople sit resting against walls with sleepy faces, thin golden threads of light drift up out of them toward the horizon. SATOSHI kneels beside an old man, BAM looks at the sky.'),
 'c2-03': (W, 'POINT BAM SATOSHI', 'A ruined dusty library with broken shelves and moonlight. POINT sits on the floor hugging her headphones, guilty. BAM stands in front of her, SATOSHI behind with the book.'),
 'c2-04': (W, 'POINT SATOSHI BAM', 'An old misty graveyard at night. POINT points at a hidden stone stairway going down under the ground with faint purple light coming up. SATOSHI and BAM look down.'),
 'c2-05': (W, 'OUFILLING', 'A huge underground hall, OUFILLING sits on a throne built of old books, a copied dark purple book open on his lap, many thin golden threads of light flow into him, small cute purple ghosts around.'),
 'c2-06': (W, 'SATOSHI BAM', 'SATOSHI and BAM stand back to back inside one magic circle, his golden light and her red flames merge into a single blazing ring around them, purple darkness beyond, determined faces.'),
 'c2-07': (W, 'SATOSHI OUFILLING', 'In the calm hall SATOSHI kneels and gently takes the wrist of OUFILLING to feel his pulse. OUFILLING looks up surprised. Small purple ghosts peek curiously, golden threads of light flow back outward.'),
 'c2-08': (W, 'OUFILLING BAM SATOSHI', 'Sunny morning at the small doctor house on the hill. OUFILLING sleeps peacefully in a bed by the open window with tiny ghosts napping on the blanket, BAM sits guarding at the open door, SATOSHI brings tea, a lantern still lit.'),
 'cover-wide': (W, 'SATOSHI BAM POINT OUFILLING', 'Epic key art: SATOSHI in the center holds the open glowing book, golden pages whirl around him, BAM beside him with her flaming sword, POINT and OUFILLING large and shadowy in the purple night sky behind, the lantern house on a hill far away. Empty sky at the top left.'),
 'cover-tall': (T, 'SATOSHI BAM OUFILLING', 'Vertical epic key art: SATOSHI in the middle holds the open glowing book, BAM behind him with her flaming sword, OUFILLING large and shadowy in the purple night sky above, golden pages whirling up, the lantern house on a hill at the bottom.'),
 'map-wide': (W, '', "Bird's-eye illustrated fantasy world map without any labels: a river harbor at the upper left, a tall tower wrapped in green vines at the upper right, a lantern night market in the center, a rainy town of tiled roofs at the lower left, a deep forest with a glowing cave at the lower right, winding paths, night mist, gold and navy colors."),
 'map-tall': (T, '', "Vertical bird's-eye illustrated fantasy world map without any labels: a river harbor at the upper left, a tall tower wrapped in green vines at the upper right, a lantern night market in the center, a rainy town of tiled roofs at the lower left, a deep forest with a glowing cave at the lower right, winding paths, night mist, gold and navy colors."),
 'items': (S, '', 'Five separate glowing magic book pages in a row of three above and two below, far apart, each a torn parchment page with one simple golden symbol: a heartbeat line, a swirl of wind, a bandage cross, a green leaf with a drop, two holding hands. Plain solid black background.'),
}
def prompt(k):
    size, who, scene = P[k]
    return ('Characters: ' + '. '.join(C[w] for w in who.split()) + '. Scene: ' if who else '') + scene + STYLE
if __name__ == '__main__':
    have = {f.split('.')[0] for f in os.listdir('assets/story/satoshi')} if os.path.isdir('assets/story/satoshi') else set()
    for k in sys.argv[1:] or [k for k in P if k not in have]: print(f'## {k} {P[k][0][0]}x{P[k][0][1]}\n{prompt(k)}\n')
    print(len(P), 'pictures in total; road-01 reuses assets/story/lalaping/c2-10.webp', file=sys.stderr)
