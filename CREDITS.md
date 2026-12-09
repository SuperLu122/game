# Credits

## Audio

**No audio files are included yet.** The environment this was built in could not reach kenney.nl, opengameart.org, freesound.org, archive.org or sonniss.com (all blocked by its network proxy), and the game deliberately does not synthesize sound. See `assets/raw/README.md` for exactly which files to download.

The pipeline (`tools/process-audio.mjs`) **refuses any audio file whose filename does not appear in the table below** with a source and license, so nothing of unclear origin can ship.

Add one row per file you place in `assets/raw/sfx/` or `assets/raw/music/`:

| File (as in assets/raw) | Used for | Author | Source URL | License | License URL | Retrieved | Edits |
|---|---|---|---|---|---|---|---|
| _(none yet)_ | | | | | | | |

Processing applied to every file by `tools/process-audio.mjs` (no creative edits): mono/stereo conversion, high-pass at 35 Hz, silence trim, short fades, loudness normalisation, peak limiting, and (music only) tail-to-head crossfade for a seamless loop; encoded to Ogg Vorbis.

## Code and art

All code is original. All visuals are drawn procedurally in code. No third-party fonts, images or libraries.
