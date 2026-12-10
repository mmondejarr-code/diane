# Diane: Midjourney prompt pack (v3)

All art should look like one hand made it: the notebook of a witch who is also a scientist. Think fine-line engraving, alchemical diagrams, flat woodcut color, warm and a little strange, never spooky.

## The rules every prompt follows

1. **No text in the images.** Midjourney garbles letters and numbers. Card names, Roman numerals, dates and labels are added by the app in Diane's typefaces. Every prompt includes `--no text` for this reason.
2. **One style reference for everything: your own images.** Don't use the whole phone mockup as the reference, or Midjourney copies the phone and its frame too. Upload the cut-out cards instead (`herb1.png` to `herb4.png`) and, for the sky prompts, the cut-out banner (`banner.png`). In Midjourney, drag them into the prompt bar and mark them as **style reference**, or paste their links in place of `[SREF]`; several links go one after another (`--sref URL1 URL2`). `--sw` sets how strongly the reference is followed (0 to 1000); the prompts use 500. Raise it to 700 if results still drift.
3. **Low stylize and no chaos for sets.** `--s 50` keeps Midjourney's own taste out of the way, `--chaos 0` keeps a set consistent, and a fixed `--seed 2026` helps the moon phases and cards match.
4. **Leave room for the interface.** Each screen prompt says where the image must stay quiet, because text or buttons sit there.
5. **No artist names.** The prompts describe the qualities of surrealist alchemical painting. The Tarot de Marseille is centuries old and public domain, so it is named.

### The shared style phrase
Every prompt ends with this phrase. It is written out in full each time so you can copy any prompt on its own.

> fine-line copperplate engraving with dense cross-hatching, warm black-brown ink, hand-colored in deep vermilion, burnt orange and ochre with touches of faded sky blue, aged bone-colored paper, alchemical notebook illustration, antique hand-colored natural history plate, soft watercolor washes over the engraving, stained and foxed paper, rich and detailed

### The shared parameters
```
--style raw --s 50 --chaos 0 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, gradient, neon, purple
```

### Palette (for checking and color-correcting results)
| Name | Hex | Use |
|---|---|---|
| Paper (albedo) | #F2E9D8 | backgrounds |
| Ink (nigredo) | #2A1F18 | lines, text |
| Vermilion (rubedo) | #B0301C | record button, key accents |
| Ochre | #C08A2B | rings, small accents |
| Faded sky blue | #6F8FA6 | rare accents |
| Night ink | #120D0A | dream mode |

Midjourney does not follow hex codes reliably, so the prompts use color names. Use the hex values to color-correct results afterwards.

## Version 1 shot list (what the build needs)

Everything below is needed before the build starts. The rest of the pack (tarot, dream symbols, alchemical stages) is for later versions.

| # | Asset | Where it appears | Count | Aspect | Prompt |
|---|---|---|---|---|---|
| 1 | Home sky banner | top of Today, one per time of day | 3 | 7:3 | 2 |
| 2 | Dream night sky | full screen behind Dream mode | 1 | 9:19 | 2 |
| 3 | Welcome splash | sign-in screen, the first thing anyone sees | 1 | 9:19 | 9 |
| 4 | Birth-chart plate | onboarding, behind the birth-data form | 1 | 1:1 | 10 |
| 5 | Herbarium specimens | one plant per pattern card | 10 | 3:4 | 11 |
| 6 | Moon phases | entry timeline, sky stamp on each entry | 8 | 1:1 | 3 |
| 7 | Empty-state vignettes | screens with nothing in them yet | 4 | 4:3 | 12 |
| 8 | Ornament sheet | dividers and corners | 1 | 3:2 | 13 |
| 9 | Paper textures | backgrounds, day and night | 2 | tile | 7 |
| 10 | App icon | iPhone home screen | 1 | 1:1 | 8 |

About 32 images. Section numbers refer to this file.

**What Midjourney does not make.** The obsidian mirror, its breathing ember, every number, label, date and the real birth chart are drawn by the app in code. The chart must be astronomically exact, which art cannot be. The birth-chart plate is only the decoration around it.

**The pattern states come from one image.** A pattern that holds shows its plant in full color, a hunch shows it in pencil gray, and a pattern that made no difference shows it faded. The app does this with filters, so each plant is made once.

### How to deliver
- **Upscale** every keeper (Upscale Subtle) and download it as PNG. The app needs at least 1170 px across for full-width art (three times the iPhone's 390 points).
- **Keep the paper background.** Midjourney cannot make transparent images. The app lays the art on the same paper color and blends it (multiply), so the paper disappears. Ornaments and vignettes rely on this, so their paper must stay plain.
- **Name the files** as in the table: `home-dawn.png`, `home-day.png`, `home-night.png`, `dream-sky.png`, `welcome.png`, `chart-plate.png`, `herb-rosemary.png` and so on, `moon-1-new.png` to `moon-8-waning-crescent.png`, `empty-entries.png`, `ornaments.png`, `paper-day.png`, `paper-night.png`, `icon.png`.
- **Send them** here, or put them in one Google Drive folder and share its name.

## 1. Style anchor (skip it: use your botanical cards instead)

Only use this if you have no reference you like. Its first run came out thin and cartoonish, because without a reference Midjourney fills the gaps with its own taste. Run it a few times and pick the one that feels most like Diane. Its URL becomes `[SREF]` everywhere else. This prompt has no `--sref`.

```
a single page from an alchemist's notebook: an engraved crescent moon at the top left, a small astrolabe at the bottom right, a few stars joined by dotted lines, lots of empty paper in the middle, fine-line copperplate engraving with dense cross-hatching, warm black-brown ink, hand-colored in deep vermilion, burnt orange and ochre with touches of faded sky blue, aged bone-colored paper, alchemical notebook illustration, antique hand-colored natural history plate, soft watercolor washes over the engraving, stained and foxed paper, rich and detailed --ar 3:4 --style raw --s 50 --no text, letters, numbers, watermark, signature, phone, device, 3d render, glossy, gradient, neon, purple
```

## 2. Screen art (the slots on the canvas)

**Home: the sky banner (3, one permutation).** The band at the top of Today, shown at 390 by 168 points, so 7:3. It changes with the time of day. This follows the banner you liked: engraved sky, clouds and waves. The moon tab sits at the top right, so that corner stays plain.
```
a wide engraved seascape under the {pale dawn sky with the last stars fading and a thin line of ochre light on the horizon, bright midday sky with rolling engraved clouds and a small sun, deep night sky with dense stars and a thin crescent moon}, stylized curling waves along the bottom edge, billowing engraved clouds on the left, the top right corner left as quiet plain sky, fine-line copperplate engraving with dense cross-hatching, warm black-brown ink, hand-colored in deep vermilion, burnt orange and ochre with touches of faded sky blue, aged bone-colored paper, alchemical notebook illustration, antique hand-colored natural history plate, soft watercolor washes over the engraving, stained and foxed paper, rich and detailed --ar 7:3 --style raw --s 50 --chaos 0 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, gradient, neon, purple
```

**Dream mode: night sky.** Full screen and very dark. The headline sits in the upper middle and the big button in the lower middle, so both areas stay nearly empty.
```
a very dark night sky in warm near-black brown, tiny faint engraved stars scattered near the edges, a pale engraved crescent moon small at the top center, a soft dim ember-red glow low in the center, the middle of the image nearly empty and dark, delicate fine-line engraving in pale bone-colored ink on near-black paper, quiet and dreamlike --ar 9:19 --style raw --s 50 --chaos 0 --sref [SREF] --sw 200 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, neon, purple, bright colors
```

**Patterns: specimen plate.** A small round image beside the title, shown about 60 pixels wide, so it must read at small size.
```
a single full moon seen as a scientific specimen, centered and filling most of the image, its craters drawn as a calm sleeping face, a thin vermilion ring around it, plain paper around the ring, fine-line copperplate engraving with dense cross-hatching, warm black-brown ink, small flat areas of vermilion red and ochre yellow, aged bone-colored paper, alchemical notebook illustration, simple and bold enough to read when tiny --ar 1:1 --style raw --s 50 --chaos 0 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, frame, phone, device, 3d render, glossy, gradient, neon, purple
```

## 3. Moon phases (8, one batch)

Diane's users start in Mexico, in the northern hemisphere, where a waxing moon is lit on the right. The braces make this one permutation prompt: it runs eight jobs (see "Running prompts as a batch" below).

```
a {new moon as a dark disc with only a faint outline, waxing crescent lit on the right side, first quarter with the right half lit, waxing gibbous mostly lit with a dark sliver on the left, full moon fully lit, waning gibbous mostly lit with a dark sliver on the right, last quarter with the left half lit, waning crescent lit on the left side} centered on plain paper, the moon filling two thirds of the image, the shadow side drawn with dense cross-hatching, one thin ochre ring around it, astronomical illustration, fine-line copperplate engraving, warm black-brown ink, aged bone-colored paper, gentle and precise --ar 1:1 --style raw --s 50 --chaos 0 --seed 2026 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, gradient, neon, purple
```

## 4. Tarot de Marseille, Major Arcana (22, three batches)

Each card follows the traditional Marseille composition, redrawn in Diane's style. The card name and Roman numeral are added by the app, so the top and bottom strips of each card stay plain.

Batch A runs 8 cards, B runs 7 and C runs 7, so each fits the 10-job limit of the Standard plan.

**Batch A**
```
a tarot card illustration in the Tarot de Marseille tradition showing {a bearded wanderer in a jester cap and patched clothes walking to the right with a staff and a bundle on a stick while a small dog tugs at his leg, a young juggler in a wide-brimmed hat standing behind a small three-legged table of cups and dice and coins while holding a wand, a seated woman in a tall papal crown with an open book on her lap and a veil hanging behind her, a crowned woman seated facing forward holding a scepter and a shield with an eagle, a crowned emperor seated in profile with crossed legs and a scepter and an eagle shield at his feet, a pope in a triple crown seated between two pillars blessing two small kneeling figures, a young man standing between two women while a small winged cupid aims a bow from a sun above, a crowned young prince in armor standing in a canopied chariot pulled by two horses facing forward} with plain empty strips at the top and bottom of the card, flat woodcut colors in vermilion red, ochre yellow and faded sky blue, warm black-brown outlines, aged bone-colored paper, fine-line engraving texture, gentle surrealism, mystical and warm --ar 9:16 --style raw --s 50 --chaos 0 --seed 2026 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, phone, device, 3d render, glossy, gradient, neon, purple
```

**Batch B**
```
a tarot card illustration in the Tarot de Marseille tradition showing {a crowned woman seated facing forward holding an upright sword and balanced scales, an old bearded man in a hooded cloak walking with a staff and holding up a lantern, a wooden wheel on a crank with one small creature rising and one falling and a crowned sphinx seated on top, a calm woman in a wide-brimmed hat gently opening a lion's jaws with her bare hands, a serene man hanging upside down by one foot from a beam between two trimmed trees with his free leg crossed behind the other and his hands behind his back, a skeleton with a scythe mowing a dark field where small green plants sprout, a winged woman in a long robe pouring a stream of water from one vessel into another} with plain empty strips at the top and bottom of the card, flat woodcut colors in vermilion red, ochre yellow and faded sky blue, warm black-brown outlines, aged bone-colored paper, fine-line engraving texture, gentle surrealism, mystical and warm --ar 9:16 --style raw --s 50 --chaos 0 --seed 2026 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, phone, device, 3d render, glossy, gradient, neon, purple
```

**Batch C**
```
a tarot card illustration in the Tarot de Marseille tradition showing {a winged horned figure standing on a pedestal holding a torch with two small horned figures tied to the pedestal by a loose rope, a tall tower whose crown-shaped top is knocked off by a plume of light while two small figures fall softly and colored balls of light rain down, a kneeling woman in a light draped robe pouring water from two jugs into a stream under one large star and seven small stars with a small bird in a tree, a moon with a calm profile face shedding droplets above two towers with two dogs howling and a crayfish climbing out of a pool, a large sun with a face shedding droplets above two children embracing in front of a low wall, an angel blowing a trumpet from the clouds while three small figures rise from an open tomb, a dancing figure in a light draped sash inside an oval wreath holding a wand with an angel and an eagle and a lion and an ox in the four corners} with plain empty strips at the top and bottom of the card, flat woodcut colors in vermilion red, ochre yellow and faded sky blue, warm black-brown outlines, aged bone-colored paper, fine-line engraving texture, gentle surrealism, mystical and warm --ar 9:16 --style raw --s 50 --chaos 0 --seed 2026 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, phone, device, 3d render, glossy, gradient, neon, purple
```

Order of results:
- **A:** Le Mat (The Fool, unnumbered), I Le Bateleur, II La Papesse, III L'Impératrice, IV L'Empereur, V Le Pape, VI L'Amoureux, VII Le Chariot.
- **B:** VIII La Justice, IX L'Hermite, X La Roue de Fortune, XI La Force, XII Le Pendu, XIII (no name), XIV Tempérance.
- **C:** XV Le Diable, XVI La Maison Dieu, XVII L'Étoile, XVIII La Lune, XIX Le Soleil, XX Le Jugement, XXI Le Monde.

## 5. Dream symbols (12, two batches)

Small spot illustrations for pattern cards and lunar letters, shown at about 30 to 60 pixels. One object, centered, with plenty of plain paper around it.

**Batch 1**
```
a single {small house with one door standing ajar and a warm light inside, row of three gentle water waves, old iron key with an ornate bow, tall wooden door with a round top, spiral staircase seen from the side, coiled snake with its head raised} centered on plain paper with wide empty margins, one small vermilion detail, fine-line copperplate engraving with cross-hatching, warm black-brown ink, aged bone-colored paper, alchemical notebook sketch, simple enough to read when tiny --ar 1:1 --style raw --s 50 --chaos 0 --seed 2026 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, gradient, neon, purple
```

**Batch 2**
```
a single {small bird in flight with open wings, set of human teeth drawn as a scientific specimen, round hand mirror reflecting a crescent moon, small wooden boat with one oar, cluster of three tall pine trees, glass lantern with a small flame} centered on plain paper with wide empty margins, one small vermilion detail, fine-line copperplate engraving with cross-hatching, warm black-brown ink, aged bone-colored paper, alchemical notebook sketch, simple enough to read when tiny --ar 1:1 --style raw --s 50 --chaos 0 --seed 2026 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, gradient, neon, purple
```

## 6. Alchemical stages (3, one batch)

For the lunar-cycle letters. Each shows a glass flask with a small scene inside.

```
a round glass alchemist's flask on plain paper with a small scene inside it: {a black crow standing on dark earth with the whole scene shaded in dense black cross-hatching, a white dove rising in pale light with the scene drawn in light delicate lines, a vermilion rose in full bloom with a small phoenix above it in vermilion and ochre}, fine-line copperplate engraving, warm black-brown ink, aged bone-colored paper, alchemical illustration, centered with plain margins --ar 3:4 --style raw --s 50 --chaos 0 --seed 2026 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, gradient, neon, purple
```

Order: *nigredo* (the blackening), *albedo* (the whitening), *rubedo* (the reddening).

## 7. Textures (2, tileable)

`--tile` makes the image repeat seamlessly, so the app can use it as a background of any size. These prompts use no style reference.

```
{aged bone-colored paper texture with faint ink specks and light brown foxing spots, warm near-black paper texture with faint dust and fine grain}, even and flat, no objects, no shadows --tile --style raw --s 0 --no text, letters, numbers, watermark, objects, frame, border
```

## 8. App icon

An iPhone icon must read at very small sizes, have no transparency and no text. The app adds the rounded corners.

```
app icon: a vermilion crescent moon inside a thin engraved astrolabe ring with tick marks, one small ochre dot at the top of the ring, centered on a flat bone-colored background, bold simple shapes that read when tiny, fine-line engraving detail only on the ring, flat --ar 1:1 --style raw --s 50 --chaos 0 --sref [SREF] --sw 200 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, gradient, neon, purple, shadow
```

## 9. Welcome splash

The sign-in screen. The buttons sit in the bottom third, so it stays dark and plain there. It should feel like arriving somewhere alive, the way you described the dark ember screen.
```
a tall night scene: a full moon low over a calm engraved sea, its reflection a long path of vermilion and ochre light on the water, a few engraved clouds, an open notebook resting on a rock in the foreground at the bottom left, the bottom third of the image dark and nearly empty, delicate fine-line engraving in pale bone-colored ink on warm near-black paper, hand-colored in deep vermilion and ochre with soft watercolor washes, antique natural history plate, quiet and inviting --ar 9:19 --style raw --s 50 --chaos 0 --sref [SREF] --sw 250 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, neon, purple, person, face
```

## 10. Birth-chart plate

Onboarding, behind the birth-data form. Decoration only: the real chart is drawn by the app. The center must stay empty because the form sits there.
```
an ornate engraved astrolabe ring seen from the front, twelve plain empty segments around the rim with no symbols, small engraved stars and planets in the outer border, a thin vermilion inner ring, the whole center of the circle left as plain empty paper, fine-line copperplate engraving with dense cross-hatching, warm black-brown ink, hand-colored in deep vermilion, burnt orange and ochre with touches of faded sky blue, aged bone-colored paper, alchemical notebook illustration, antique hand-colored natural history plate, soft watercolor washes over the engraving, stained and foxed paper, rich and detailed --ar 1:1 --style raw --s 50 --chaos 0 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, gradient, neon, purple, symbols, zodiac glyphs
```

## 11. Herbarium (10, one permutation)

One pressed plant per pattern card, like your botanical cards. Each plant stands on its own with plain paper around it. Several are witch's herbs or Mexican medicine plants, which fits Diane. The Standard plan allows 10 jobs per permutation, which is exactly this batch.
```
a single pressed botanical specimen of {marigold with bright orange flowers, rue with small yellow flowers, rosemary in bloom, lavender, yarrow with white flower heads, mugwort with silver leaves, chamomile, white sage, damiana with small yellow flowers, passionflower}, the whole plant with roots centered on plain paper, a small strip of paper tape across the stem, herbarium plate, fine-line copperplate engraving with dense cross-hatching, warm black-brown ink, hand-colored in deep vermilion, burnt orange and ochre with touches of faded sky blue, aged bone-colored paper, alchemical notebook illustration, antique hand-colored natural history plate, soft watercolor washes over the engraving, stained and foxed paper, rich and detailed --ar 3:4 --style raw --s 50 --chaos 0 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, gradient, neon, purple
```
Results come back in this order: marigold (cempasúchil), rue, rosemary, lavender, yarrow, mugwort, chamomile, sage, damiana, passionflower.

## 12. Empty-state vignettes (4, one permutation)

Small drawings for screens with nothing in them yet. The app puts Diane's line under each, so they carry the joke and the drawing stays simple. Plenty of plain paper around each.
```
a small vignette centered on plain paper: {an open blank notebook with a quill resting on it and a single candle, a spider quietly weaving a web between the legs of an empty chair, a sleeping cat curled on a closed book under a crescent moon, an hourglass half run with a few seeds sprouting beside it}, lots of empty paper around the drawing, fine-line copperplate engraving with dense cross-hatching, warm black-brown ink, hand-colored in deep vermilion, burnt orange and ochre with touches of faded sky blue, aged bone-colored paper, alchemical notebook illustration, antique hand-colored natural history plate, soft watercolor washes over the engraving, stained and foxed paper, rich and detailed --ar 4:3 --style raw --s 50 --chaos 0 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, gradient, neon, purple
```
Uses: no entries yet; no dreams yet; Diane resting (offline or an error); patterns still growing (she needs a few weeks of entries).

## 13. Ornament sheet

Dividers and corners, all on one sheet so they match. They are cut out afterwards.
```
a sheet of separate small engraved ornaments laid out in a grid with wide plain paper between them: a long thin horizontal divider with a tiny crescent at its center, a corner flourish of vines and stars, a small five-pointed star, a small sprig of leaves, a tiny eye inside a sun, a short wavy divider, fine-line copperplate engraving with dense cross-hatching, warm black-brown ink, hand-colored in deep vermilion, burnt orange and ochre with touches of faded sky blue, aged bone-colored paper, alchemical notebook illustration, antique hand-colored natural history plate, soft watercolor washes over the engraving, stained and foxed paper, rich and detailed --ar 3:2 --style raw --s 50 --chaos 0 --sref [SREF] --sw 500 --no text, letters, numbers, watermark, signature, frame, border, phone, device, 3d render, glossy, gradient, neon, purple
```

## Running prompts as a batch

Midjourney calls these **permutation prompts**. Options inside curly braces `{a, b, c}` each become a separate job, so one prompt can make a whole set.
- Permutations only run in **Fast mode** and use your monthly fast GPU time.
- The Standard plan allows up to **10 jobs** per permutation prompt; Pro and Mega allow up to **40**. That is why the tarot is split into three batches.
- A comma inside braces separates options. The options in this pack are written without inner commas so they split correctly.
- Limits change, so check Midjourney's permutations page before a big run.

## Bringing the art in

Send the finished images here or share a Google Drive folder, named as in the shot list. They go into the app's assets, and the canvas screens are updated with them.
