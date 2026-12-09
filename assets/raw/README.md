# Audio sources and wish list

**Status:** all 25 sound slots are filled (Wyzowl SFX Kit, CC0) and `battle` music is in (cynicmusic, CC0): see `/CREDITS.md`. **Still wanted:** a `calm` loop (below). Everything after this note is the original brief; use it to swap any sound you dislike: drop a replacement in, add its `CREDITS.md` row, and re-run the commands.

Put downloaded originals here (any of wav / flac / ogg / mp3), **keep the original filename or rename per the pattern**, and add a row for each in `/CREDITS.md` (author, URL, license). Then:

```bash
node tools/process-audio.mjs     # trims, fades, normalises, makes loops, writes assets/audio + js/audiodata.js
node tools/verify-audio.mjs      # LUFS, peaks, clipping, edges, loops, spectrograms, polyphony stress
NODE_PATH=$(npm root -g) node tools/test-audio-engine.js   # in-browser engine test (needs Playwright)
```

Requirements: `ffmpeg` and Node 18+. Names **must** match the sound slot (`click.wav`, or several variants `hit_1.wav`, `hit_2.wav`...). Variants make repeated sounds feel less mechanical, so 2 to 4 variants for `hit`, `die`, `ember`, `frost`, `spark`, `coin`, `boom` are worth getting. A missing slot is simply silent (nothing breaks).

**Licenses:** CC0 / public domain preferred. CC-BY is acceptable if you add attribution in `CREDITS.md`. Nothing with NonCommercial, NoDerivatives, or an unclear license. I wrote the "look in" suggestions from memory: confirm the license printed on each pack's page.

## SFX (`assets/raw/sfx/<slot>[_N].<ext>`)

Style target: warm, soft, slightly magical and wooden/glassy. No harsh digital or sci-fi bleeps. Keep the whole set one family (e.g. all from the same 1 to 2 packs).

| Slot | Plays when | Wanted character | Look in |
|---|---|---|---|
| `click` | any button click | soft wooden tick/tap, <0.15 s | Kenney *Interface Sounds* (click/tick/select) |
| `hover` | pointer moves over a button | very quiet, tiny tick | Kenney *Interface Sounds* (tick) |
| `back` | back / close / cancel | slightly lower, softer click | Kenney *Interface Sounds* (back/close) |
| `denied` | not enough gold, can't build | short dull "nope" thud | Kenney *Interface Sounds* (error) |
| `place` | build a lantern | wood/stone set-down + small chime | Kenney *Impact Sounds* / *RPG Audio* |
| `upgrade` | upgrade a lantern | short rising magical chime/sparkle (<1 s) | Kenney *Interface Sounds* (confirmation), Freesound CC0 "magic chime" |
| `sell` | sell a lantern | coin handful + soft thud | Kenney *RPG Audio* (coins) |
| `coin` | kills drop gold | one small coin clink, many variants | Kenney *RPG Audio* (coins) |
| `ember` | Ember Lantern fires | soft fire whoosh/flick, ~0.2 s | Freesound CC0 "fire whoosh/ignite" |
| `frost` | Frost Chime fires | glassy chime/ice tink | Freesound CC0 "glass chime/ice" |
| `beam` | Prism Spire fires | airy shimmer/zap, ~0.4 s | Kenney *Sci-fi Sounds* (soft laser) |
| `mortar` | Bloom Mortar launches | soft thump/pop | Kenney *Impact Sounds* |
| `boom` | mortar lands, big kills | muffled burst/thud, short | Kenney *Impact Sounds* / *Sci-fi Sounds* (explosion, soft) |
| `spark` | Spark Coil zaps | crisp electric crackle, short | Freesound CC0 "electric zap/crackle" |
| `hit` | a shot hits an enemy | tiny soft impact (needs 3 to 4 variants, plays a lot) | Kenney *Impact Sounds* (generic, light) |
| `die` | enemy destroyed | soft pop/poof (3 to 4 variants, plays a lot) | Kenney *Impact Sounds* / Freesound CC0 "pop" |
| `leak` | enemy reaches the Lantern | low dull thud/gong, hurt feeling | Kenney *Impact Sounds* (bell/heavy) |
| `wave` | wave starts | low horn/gong hit, ~1 s | Freesound CC0 "horn / gong" |
| `clear` | wave cleared | short warm 3 to 4 note jingle | Kenney *Music Jingles* |
| `boss` | Gloom Titan arrives | deep rumble/drum hit, ~1.5 s | Freesound CC0 "deep drum / rumble" |
| `dawn` | Dawnburst | big airy swell/shimmer burst, ~1.2 s | Freesound CC0 "magic burst / swell" |
| `boon` | Blessing chosen | bright chime flourish, ~1 s | Kenney *Music Jingles* / Freesound CC0 |
| `win` | victory | triumphant short jingle (2 to 4 s) | Kenney *Music Jingles* / OpenGameArt CC0 |
| `lose` | defeat | somber falling jingle (2 to 4 s) | Kenney *Music Jingles* / OpenGameArt CC0 |
| `freeze` | frost mastery freezes a foe | icy crack/tink | Freesound CC0 "ice crack" |

Freesound requires a free account to download; filter by license "Creative Commons 0".

## Music (`assets/raw/music/<name>.<ext>`)

Needed: **2 loops**, each ideally **60 to 150 s**, instrumental, **no heavy percussion or vocals**, same instrument family so they feel like one score. Longer is better (it repeats less). The pipeline makes them loop seamlessly, so you do not need pre-looped files; a loop that ends on a clear musical phrase is best.

| Name | Plays | Character |
|---|---|---|
| `calm.<ext>` | title screen, menus, between waves | soft, warm, ambient fantasy / music-box / harp / pad, slow |
| `battle.<ext>` | while a wave is running | same palette but more motion (soft pulse, light percussion), moderate tempo, not aggressive |

Optional extras: `calm2.<ext>`, `battle2.<ext>` etc. (each map picks one by index, so more variety).
Look in: OpenGameArt.org music, license filter **CC0** (search "ambient fantasy loop", "calm fantasy", "dungeon ambient"), Kenney does not publish long loops. Avoid anything "free to use" without an explicit license.
