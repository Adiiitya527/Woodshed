# Woodshed

A browser-based guitar practice room. Load a tab, play it back with the current note highlighted, slow it down and loop the hard bits. Everything runs in the browser: no backend, no accounts.

Done so far: stage 1, the **tab player**; stage 2, a **fretboard and piano** that show the notes being played; stage 3, **backing drums and drum pads**; stage 4, **microphone feedback** that marks each note you play as hit, wrong or missed; and stage 5, a **weak-bar drill** that loops the bars you play worst and speeds them up as you get them clean. Ideas for later are in the [TODO](#todo-later-stages).

## Running it

Needs Node.js 22 or newer. In PowerShell:

```powershell
npm install
npm run dev
```

Open http://localhost:5173. The bundled sample loads automatically.

| Command           | What it does                                    |
| ----------------- | ----------------------------------------------- |
| `npm run dev`     | Dev server with hot reload                      |
| `npm run check`   | Type-check + lint + unit tests (run this often) |
| `npm run test`    | Unit tests only (`npm run test:watch` to watch) |
| `npm run lint`    | ESLint                                          |
| `npm run format`  | Prettier                                        |
| `npm run build`   | Production build into `dist/`                   |
| `npm run preview` | Serve the production build                      |

## Deployment (GitHub Pages)

Live at **https://adiiitya527.github.io/Woodshed/** once Pages is turned on (below).

`.github/workflows/deploy.yml` runs on every push to `main`. It installs dependencies, runs `npm run check` (so a failing test blocks the deploy), builds with `BASE_PATH=/Woodshed/`, and publishes `dist/` to GitHub Pages. You can also start it by hand from the repo's **Actions** tab ("Run workflow").

One-time setup: on GitHub, open the repo's **Settings → Pages**, and under **Build and deployment → Source** choose **GitHub Actions**.

- **The base path** comes from the `BASE_PATH` environment variable in `vite.config.ts` (default `/`), so `npm run dev` and plain local builds are unaffected. If the repo is renamed, the workflow picks up the new name by itself.
- **To try the Pages build locally** (PowerShell): `$env:BASE_PATH='/Woodshed/'; npm run build; npx vite preview`, then open http://localhost:4173/Woodshed/. Close that terminal afterwards (or run `Remove-Item Env:BASE_PATH`) so later builds go back to `/`.
- **HTTPS:** Pages serves over HTTPS, which the microphone needs. Browsers only allow the mic on HTTPS or localhost.
- **Licences:** the deployed site includes the SONiVOX SoundFont (Apache 2.0) and the Bravura font (OFL), with their licence files. See [Licences](#licences-of-bundled-assets).
- **Checked before the first deploy:** the production build served at `/Woodshed/` in headless Chrome. The sample loaded, sounds loaded (Play enabled), playback, seek, fretboard, pads, tuner and the Listen/drill flow all worked, with no errors.

## What works

- **Loading:** open a file with **Open file…** or drag it anywhere onto the page. Supports Guitar Pro (`.gp`, `.gp3`, `.gp4`, `.gp5`, `.gpx`), MusicXML (`.xml`, `.musicxml`, `.mxl`), Capella (`.capx`) and alphaTex (`.atex`). Files that can't be parsed show an error and the current score stays loaded. For alphaTex files the error includes the line number.
- **Rendering:** tab plus standard notation. Untick **Standard notation** for tab only.
- **Playback:** play/pause (or **Space**), stop, and a seek slider. The current bar and note are highlighted and a cursor moves with the music.
- **Speed:** 25%–150% in 5% steps, plus 50/75/100% buttons. Pitch stays the same.
- **Loop:** type bars into **Loop bars … to …** and press **Set loop** (empty fields use the current bar). Or press **Pick bars** and click two bars in the tab. **Loop on** pauses the loop without forgetting it, and **Clear** removes it.
- **Auto-scroll:** the view follows the cursor; untick to turn it off.
- **Tracks:** each track has show/hide in the notation, mute (M), solo (S) and volume.
- **Metronome** and **Count-in** (one bar of clicks before playback starts).
- **Fretboard and piano** (panel under the tab): choose **Fretboard**, **Piano** or **Hide**, and pick a track. The notes sounding now are filled in; the next beat's notes are shown as dashed outlines on the fretboard or a light tint on the piano, so you can see where your hand goes next. Tied notes are dimmer and dead notes show as ✕. When paused or stopped, the panel shows the notes at the cursor, so you can drag the seek slider through a passage and read the fingering. Options: **Note names** on the markers, and **Left-handed** (mirrored fretboard). The fretboard uses the track's own tuning and capo (bass, 7-string, drop tunings). Drum tracks aren't listed.
- **Backing drums:** pick a groove under **Backing drums** (Rock 8ths, Half-time, Four on the floor, Shuffle, Ballad 16ths) and a "Drums (generated)" track is added to the song. It follows the song's bars: time signature changes, pickup bars, and a crash on bar 1 and at every section marker. Bars that aren't 4/4 get a simple pattern (kick on beat 1, snare on the off beats, hi-hat on every eighth; compound meters like 6/8 in groups of three). It plays through alphaTab with the rest of the song, so it stays in time at any speed and inside loops. It has its own mixer row (mute, solo, volume, show its notation). **Off** removes it. The choice is kept when you load another file.
- **Drum pads:** the **Drums** tab in the bottom panel has eight pads (kick, snare, hi-hat, open hat, clap, high tom, low tom, crash). Click or tap them, or use the keys **A S D F** and **J K L ;** while the tab is open. The sounds are synthesised in code (no samples), so they sound like a drum machine. Under the pads is the output latency the browser reports.
- **Mic feedback (Listen):** press **Mic on** in the **Listen** bar, pick the **Track** you're playing, and play along. Each single note you play is marked on the tab: green ring = hit, red ring = wrong note (the note heard is shown above it), dashed grey ring = missed. The bar shows the running score ("42 / 50 hit (84%)"), and **Clear** wipes it. Works at any speed and inside loops; each loop pass is scored again. Chords aren't scored (hover the score to see how many were left out). Audio stays in the browser; nothing is recorded or sent.
- **Latency:** the delay between the song and your playing reaching the app (speakers, mic, detection). Default 80 ms. After a dozen or so notes, if you're consistently early or late, a **Use … ms** button appears with a measured value: press it.
- **Tuner** (bottom panel): note name, cents sharp or flat, Hz and an input level meter. Uses the same mic. Handy to check the mic hears you before using Listen.
- **Bar strip** (under the Listen bar, once something is scored): one cell per bar, coloured by your hit rate over that bar's last 3 complete passes. Green is 90% or more, yellow 70–89%, red below 70%, grey not scored yet. Hover for the numbers; click a cell to loop that bar.
- **Drill weak bars:** loops your weakest bar (plus a weak neighbour, up to 2 bars) at 70% speed and starts playing (turning the mic on if needed).
  - Each loop pass is scored. 2 clean passes in a row (90%+) raise the speed by 10%. A pass under 50% lowers it by 10%, down to 40%.
  - 2 clean passes at 100% mark the bars done (✓ in the strip), and the drill moves on to the next weak bars.
  - When none are left: "All bars at target 🎉", playback pauses, and your previous loop and speed come back. **Stop drill** restores them at any time.
  - The status line shows the bars, speed, last pass and clean count.

## Manual test checklist

Audio and rendering are checked by hand. Automated tests cover the logic that doesn't need a browser. With `npm run dev` running, in Chrome or Edge:

1. The sample "Woodshed Etude No. 1" appears with a Guitar track. Wait for **Play** to become enabled (a "Loading sounds…" percentage shows until then).
2. Press **Play**: you hear guitar and bass, the cursor moves and the bar counter advances. **Pause** holds the position and **Stop** returns to 0:00.
3. Drag the seek slider to the middle: playback resumes from there.
4. Click **50%**: the music is half as fast at the same pitch, and the total time doubles (0:26 becomes 0:53).
5. Loop bars **5 to 6** and play: it repeats the "Riff" bars, which are shaded. Untick **Loop on** and it plays past bar 6. **Clear** removes the shading.
6. **Pick bars**, then click bar 2 and bar 3: the loop fields show 2 and 3.
7. Make the window short, play, and check the view scrolls down with the cursor. Untick **Auto-scroll** and it stops following.
8. Tick **Show** for Bass to show its tab. Press **M** on Guitar: only bass is audible. Press **S** on Guitar: only guitar is audible. Move a volume slider: the change is heard within about half a second.
9. Tick **Metronome**: a click plays on each beat. Tick **Count-in**, then Stop and Play: one bar of clicks plays first.
10. Untick **Standard notation**: tab only. Tick it again.
11. Drop one of your own `.gp`/`.gp5`/MusicXML files on the page: it loads and plays. Drop a non-tab file (e.g. a `.txt`): a red error bar appears and the previous score stays.
12. **Fretboard:** before playing, the open A string (first note) is marked. Play: the marker follows the notes you hear, with a dashed outline on the next note. Watch whether the marker changes **with** the sound or noticeably before or after it, and tell me if it's off.
13. Stop, then drag the seek slider to the outro (about 0:22): the fretboard shows an Am chord shape (x02210) and dashed outlines for the F chord after it.
14. Tick **Left-handed**: the nut moves to the right. Switch **Track** to Bass: 4 strings, tuning E1 A1 D2 G2.
15. Click **Piano**: the same notes light up on the keys (Am = A2 E3 A3 C4 E4). **Hide** collapses the panel.
16. **Backing drums:** choose **Rock 8ths** and press Play. A drum track appears in the mixer and you hear kick, snare and hi-hat with a crash on bar 1 and bar 5 ("Riff"). Check the drums are in time with the guitar, also at **50%** speed and inside a loop.
17. Try each groove by ear: **Half-time** has the snare on beat 3 only, **Shuffle** swings, **Ballad 16ths** has sixteenth hi-hats. Switching groove stops playback but keeps the position.
18. Mute the drum track, then switch groove: the new drums stay muted. Choose **Off**: the track goes away. Load another file with a groove selected: it gets drums too.
19. **Drum pads:** click **Drums** in the bottom panel and tap each pad: every pad sounds different and lights up. Press **A S D F J K L ;**: same sounds. The note under the pads shows a latency in ms after the first hit.
20. Play the song and drum along on the pads: tell me whether the pads feel instant or laggy, and whether they're too loud or quiet against the song.
21. **Tuner:** click **Tuner** in the bottom panel, then **Mic off** and allow the mic. Play each open string: E2 A2 D3 G3 B3 E4, with the needle near the middle when in tune. The level bar moves when you play.
22. **Listen (use headphones):** press **Mic on** in the Listen bar, Track = Guitar, set **50%** speed, and play the etude's first 4 bars along with the song. Notes you play turn green; play a wrong note on purpose (red, with the note name) and skip one (dashed grey).
23. If almost everything is red or grey even though you played right, wait for the **Use … ms** button and press it, then play again. Tell me the latency it settled on and whether marks then match what you played.
24. Loop bars 5–6 (the Riff, with hammer-ons) and play it a few times: each pass is scored again and the marks show your latest attempt.
25. Turn the mic off: the button says **Mic off** and the browser's mic indicator goes away.
26. **Drill (headphones, mic on):** press **Drill weak bars** before playing anything: a message asks you to play the song with Listen on first.
27. Play the whole etude with Listen on, missing a few notes in one or two bars on purpose. The bar strip appears; those bars are yellow or red.
28. Press **Drill weak bars**: the loop fields show those bars, speed drops to 70% and playback starts. Play them cleanly twice: speed goes to 80%. Fluff a pass badly (under half the notes): speed drops 10%.
29. Keep going until 100%, then two clean passes: the bars get a ✓ and the drill moves to the next weak bars, or finishes with "All bars at target 🎉".
30. Start a drill with your own loop set and the speed at 75%, then press **Stop drill**: your loop and 75% come back.
31. Click a cell in the bar strip: that bar is looped.

## Known issues and limits

- **Single-beat bars aren't shaded when looped on their own** (for example the final whole-note chord). The loop still works. alphaTab draws nothing when the range starts and ends on the same beat.
- **Repeats:** "bar N" means the N-th written bar. In a song with repeat signs, a loop over repeated bars plays their first pass.
- **Big files** are parsed on the main thread, so a very large Guitar Pro file may freeze the page briefly while loading.
- **Track volume** goes from 0 to 100% of the track's own level; it can't boost.
- On first load the view scrolls to the first bar, so a long score title may be cut off. The title is always shown in the header.
- Mute, solo, metronome and the audible result of speed changes were checked by their state and timing in headless Chrome, not by listening. Do steps 8–9 by ear.
- **The fretboard shows beats, not ringing strings.** alphaTab reports which beats are playing, so with let-ring or overlapping notes only the current beat is marked, even if earlier notes are still ringing.
- Bends and slides are marked at the fret where the note starts.
- Only one track at a time on the fretboard or piano.
- **Switching groove stops playback.** The MIDI has to be regenerated (pi.loadMidiForScore()), which stops the player. The position, mute, solo and volume are kept; press Play again.
- **Generated drums share MIDI channel 10** with any drum track already in the file. alphaTab gives all percussion tracks that channel, so muting one may not silence the other completely. Mute the file's own drums with the mixer if they clash.
- **Pickup bars** that aren't a whole number of sixteenths (or cut a shuffle triplet) get a plain sixteenth hi-hat fill instead of the end of the groove.
- The generated drums follow the written bars, not the song's feel: no fills, no changes between verse and chorus apart from the crash at section markers.
- **Drum pads sound different from the backing drums.** The pads are synthesised in our own AudioEngine; the backing drums use alphaTab's SoundFont.
- The pads were checked in headless Chrome (they light up, the audio context starts, keys work, no errors), not by listening. Do steps 16–20 by ear.
- **Use headphones for Listen.** The mic's echo cancellation is off (it ruins guitar pitch), so with speakers the mic also hears the song and scores alphaTab's guitar as your playing.
- **One note at a time:** the detector is monophonic. Chords are skipped, and letting notes ring into each other confuses it.
- **Bends, slides and vibrato** are scored at the starting note. A bend may show as wrong if it reaches the next note before the detector settles.
- **Palm mutes, dead notes and very quiet playing** have little pitch and may show as missed. Distortion can cause wrong-octave readings.
- **Exact pitch:** an octave off counts as wrong. A badly tuned guitar (more than about 50 cents) reads as the neighbouring note; use the Tuner.
- **Fast passages:** notes closer than about 100 ms (sixteenths above ~150 bpm) may merge.
- **Results reset** when you load a file, change the backing drums (the MIDI is rebuilt) or switch the scored track.
- Mic feedback was checked in headless Chrome with a fake microphone playing generated plucked notes (WAV files of the etude with a deliberate wrong note and a gap), not a real guitar. The latency suggestion found the fake mic's offset. Steps 21–25 need a real guitar.
- **The drill needs data first:** play through with Listen on. A bar needs at least 4 scored notes over its recent passes to be judged, so bars of long notes or only chords are never drilled.
- **Only complete passes count.** A bar you started or stopped in the middle of isn't scored for the strip or the drill. A pickup into the loop doesn't count either.
- The speed changes a little after a pass ends (judging runs ~¼ s behind, plus your latency setting), so the first notes of the next pass play at the old speed.
- **Changing the song stops the drill.** Loading a file or changing the backing drums rebuilds the MIDI and resets the results.
- **Accuracy is forgotten when you reload the page.**
- Weak bars are picked by hit rate only: timing (early or late) isn't considered.
- The drill was checked in headless Chrome with a scripted fake mic. A run-through with mistakes made bars 1–2 weak; the drill looped them at 70%, two clean passes raised it to 80%, and Stop drill restored the loop and speed. Moving on to the next bars and finishing are covered by unit tests.

## Project layout

```
public/samples/woodshed-etude.atex  original sample tab (CC0)
src/
  audio/                   no React UI here
    AudioEngine.ts         the app's own AudioContext (used by the drum pads)
    drumVoices.ts          synthesised drum sounds from oscillators and noise
    drumKit.ts             plays a pad through AudioEngine, reports latency
    drumPads.ts            pad list and keyboard mapping
    MicInput.ts            the mic: getUserMedia → AnalyserNode → pitch frame every 15 ms
  pitch/                   pure signal logic (no browser APIs)
    yin.ts                 YIN pitch detection, Hz → MIDI and cents
    onsets.ts              pitch frames → "note played" events (pluck or pitch change)
    tuner.ts               smoothing for the tuner display
  feedback/                mic feedback (no React UI)
    expectedNotes.ts       the notes to play, in playback ticks (repeats unrolled)
    tickClock.ts           wall-clock time → playback tick, split at loops, seeks and pauses
    scoring.ts             hit / wrong / missed per note, per-bar stats, latency suggestion
    ListenSession.ts       ties mic, player, clock and scorer together
  practice/                the weak-bar drill (no React UI)
    weakBars.ts            bar accuracy from recent passes; which bars to drill
    DrillCoach.ts          the drill as a state machine: speed up, slow down, move on
    loopPasses.ts          bar passes → complete loop passes
    DrillSession.ts        runs the drill on the player: loop, speed, restore
  backing/                 pure logic for the generated drum track (no React)
    grooves.ts             the grooves, plus patterns for other meters and pickup bars
    drumTrack.ts           builds an alphaTex drum track for a score and attaches it
  player/                  no React UI here; reusable in later stages
    TabPlayer.ts           wrapper around alphaTab: load, transport, speed, loop, tracks
    useTabPlayer.ts        React hook (useSyncExternalStore) for TabPlayer
    loop.ts, speed.ts      pure logic: bar range validation, bar to tick, speed clamping
    fileLoad.ts            parse a file with readable errors
    format.ts              m:ss formatting
    useActiveNotes.ts      React hook: notes sounding now and next on one track
  instruments/             pure logic for the fretboard and piano (no React)
    activeNotes.ts         alphaTab beats → plain ActiveNote {midi, string, fret, tied, dead}
    trackInstrument.ts     per-track tuning, capo, highest fret, pitch range
    fretboardLayout.ts     fret spacing, string and marker positions
    pianoLayout.ts         white and black key positions
    theory.ts              note names, black keys, octave ranges
  components/              small presentational components
    instruments/           Fretboard, PianoKeyboard, DrumPads, Tuner and the InstrumentPanel around them
    ListenControl.tsx      the Listen bar; FeedbackMarks.tsx draws the rings over the tab
    DrillControl.tsx       Drill weak bars / Stop drill and the status line; BarStrip.tsx the bar cells
  App.tsx                  page layout and wiring
```

`TabPlayer` exposes `subscribe()`/`getState()` for UI and `onActiveBeats()`/`getActiveBeats()` for the beats sounding at the cursor. `activeNotes.ts` turns those into plain `ActiveNote`s. For mic feedback, `onPlayingPosition()`, `getPlayedBars()` and `noteRect()` give the position clock, the bar order with repeats, and where each note is drawn. `Scorer.recentPasses` keeps each bar's last 3 complete passes, which is what the bar strip and the drill read.

Note on string numbers: in alphaTab's score model **string 1 is the lowest string**, but in alphaTex string 1 is the highest (`0.5` is the open A string, which becomes string 2 in the model). Everything in `src/instruments/` uses the model's numbering.

## Audio notes (latency and timing)

What I learned in stage 1:

- **alphaTab owns its own `AudioContext`.** It plays through an AudioWorklet (falls back to a ScriptProcessor), synthesises in a Web Worker, and resumes its context on the first click or touch on the page. There is no setting to give it an external context, so `AudioEngine` and alphaTab use **separate contexts**. Trade-off: two contexts have separate clocks and output latencies. Sounds from `AudioEngine` (drum pads, a click) can't be scheduled sample-accurately against alphaTab's playback; they'd have to sync from alphaTab's position events, with a few ms of jitter. That's fine for practice. If tight sync is needed later, options are rendering backing parts through alphaTab's own synth, or alphaTab's external-media mode (`PlayerMode.EnabledExternalMedia`), where our own clock drives alphaTab. Since stage 3 the drum pads use `AudioEngine`, so two contexts run once you've tapped a pad.
- **Buffering:** alphaTab buffers 500 ms of audio by default (`player.bufferTimeInMilliseconds`). Volume, mute and solo changes can take up to about that long to be heard. Lowering it risks crackles.
- **Position updates** arrive every 10 ms (`player.positionUpdateIntervalInMilliseconds`, new in 1.9). The UI only re-renders when the shown tenth of a second or bar changes.
- **Start delay:** in headless Chrome the position started moving about 0.3–0.4 s after pressing Play. Right after Pause the position briefly read about 0.2 s ahead, then settled back.
- **Times are scaled by speed:** `currentTime`/`endTime`/`timePosition` are real playback milliseconds at the current speed (a 26 s song lasts 53 s at 50%). Use ticks or bars for "where in the score". Speed changes keep pitch because the synth re-times MIDI rather than resampling audio.
- **Mic feedback (stage 4) has no shared clock either.** The mic runs in `AudioEngine`'s context and alphaTab in its own. So the app records "tick T was playing at time t" from alphaTab's position updates (every ~10 ms) and converts each note you play from time to tick by interpolating (`tickClock.ts`). One **latency** setting covers everything in between: alphaTab's output, the speakers or headphones, the mic's input and the detector (an 85 ms analysis window). alphaTab's `outputLatency` can't be read, so instead of a click calibration the app measures it from your playing: the median early/late of notes with the right pitch, suggested only when those offsets agree (middle half within 60 ms).
- **Judging runs ~250 ms behind real time** (hit window 120 ms + detection lag + margin), so a slightly late note still lands before its note is judged. Marks appear about a quarter second after you play.
- **Pitch detection:** YIN on 4096 samples (85 ms at 48 kHz) halved to 24 kHz, covering 38–1400 Hz (bass low E up to a guitar's 24th fret). It takes under 1 ms per frame. Mic constraints turn off echo cancellation, noise suppression and auto gain, which are designed for voices and smear instrument pitch.
- **Onsets:** a new note is a level rise of 1.6× from the lowest point since the last pluck peaked (catches repeated notes like 5‑5‑5), or a steady pitch change without a pluck (hammer-ons and pull-offs).
- `core.includeNoteBounds` is on so alphaTab records where each note is drawn; the marks are positioned from that and redrawn after every render.
- **Tone.js isn't needed:** alphaTab already does synthesis, scheduling, speed and metronome.
- **Backing drums (stage 3) avoid the two-clock problem:** the groove is written as alphaTex, parsed into a real alphaTab track and added to the loaded score (`score.addTrack` and `track.finish`), then `api.loadMidiForScore()` regenerates the MIDI. alphaTab plays it with everything else, so speed, loops, count-in and mute just work and it can't drift.
- **Drum pads (stage 3)** play in `AudioEngine`'s context, created with `latencyHint: 'interactive'` on the first tap (browsers only allow audio after a user gesture). They start on pointer-down, not click, to save the time between pressing and releasing. In headless Chrome the context reported about 10–50 ms (`baseLatency + outputLatency`); real speakers and Bluetooth add more, and the browser can't always see it. Pads aren't synced to the song; they're just for playing along.
- **Note highlighting (stage 2):** alphaTab's `activeBeatsChanged` event comes from the same position updates as the cursor. In headless Chrome the highlighted note matched the playback position every time I sampled it (eighth notes at 90 bpm, 333 ms apart). Whether that matches what you **hear** depends on alphaTab's output latency, which I couldn't measure without listening (checklist step 12). The event only fires during playback; when paused or stopped, `TabPlayer` looks up the beats at the cursor with `tickCache.findBeat(...).beatLookup.highlightedBeats`.

## Decisions

- **alphaTab 1.9.0** with its Vite plugin (`@coderline/alphatab-vite`), which bundles the worker and worklet and copies the font and SoundFont into `public/` at dev or build start. Those copied folders are git-ignored. `player.playerMode` is used because `enablePlayer` is deprecated in 1.9, even though the docs' Vite page still shows it.
- **Files are parsed by us** (`importer.ScoreLoader`, or `AlphaTexImporter` for `.atex`) and handed to `api.renderScore`, not `api.load`. Errors are then synchronous and readable. alphaTab's generic loader reports alphaTex syntax errors only as "no compatible importer", and occasionally "loads" random bytes as an empty score, which we reject.
- alphaTab's own drag-to-select (`enablePlaybackRangeSelection`) and reset-on-click (`resetPlaybackRangeOnClick`) default to on in 1.9 and would overwrite the loop on any click, so both are off. Click-to-seek stays on.
- **TypeScript is pinned to 6.0** because typescript-eslint doesn't support the TypeScript 7 native compiler yet.
- **Pitch detection is written here (YIN, about 80 lines)** instead of adding a library such as pitchy: it's small, well documented, and easy to test against generated tones.
- **Exact-pitch matching, chords skipped** (stage 4 defaults): stricter but honest; the detector can't check chords.
- **Drill defaults (stage 5):** weak = under 90% over a bar's last 3 passes; start at 70%, +10% after 2 clean passes, move on at 100%; loop the weakest bar plus a weak neighbour. The drill logic is pure (`DrillCoach`) so the numbers are easy to change and test.
- **Backing drums are generated, not recorded:** no audio files to licence, and they follow any song's bars and tempo. The drum pads are synthesised for the same reason (no sample kit to licence).
- Dependencies: `@coderline/alphatab` (runtime) and `@coderline/alphatab-vite` (bundler plugin). Everything else is dev tooling: ESLint, Prettier, Vitest.

## Licences of bundled assets

| Asset                                | Licence                            | Source                                                                                                                                                                                                          |
| ------------------------------------ | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public/samples/woodshed-etude.atex` | CC0 1.0 (written for this project) | this repo                                                                                                                                                                                                       |
| SONiVOX SoundFont (`sonivox.sf2`)    | Apache License 2.0                 | shipped in `@coderline/alphatab` (`dist/soundfont/`, with its `LICENSE`); not committed here. The file's own README traces it to the Android Sonivox EAS synth via https://musical-artifacts.com/artifacts/1517 |
| Bravura music font                   | SIL Open Font License 1.1          | shipped in `@coderline/alphatab` (`dist/font/`); not committed here                                                                                                                                             |
| alphaTab                             | MPL-2.0                            | npm                                                                                                                                                                                                             |

`npm run build` copies the SoundFont and font (with their licence files) into `dist/`, so a deployed build redistributes them under those licences.

## TODO (later stages)

- Smaller ideas from stage 1:
  - Remember speed, loop and the last file between visits (localStorage).
  - Speed trainer for any loop, not only the drill (the drill's `DrillCoach` could drive it).
  - Parse large files in a worker.
  - Keyboard shortcuts for loop and speed.
  - Loop by repeat pass for songs with repeat signs.
  - Show the loop shading on single-beat bars.
- Smaller ideas from stage 2:
  - Click a fret or key to hear it: a small plucked-string synth in `AudioEngine` (no new dependency; won't match alphaTab's SoundFont).
  - Show all tracks at once in different colours.
  - Keep let-ring notes marked until they stop sounding.
  - Show chord names and finger numbers when the file has them.
  - Remember the panel's view, track and options between visits.
- Smaller ideas from stage 3:
  - Bass and chord backing generated from the song (root notes, chord names), the same way as the drums.
  - Audio-file backing tracks (an mp3 synced with alphaTab's backing-track mode).
  - A CC0 sample kit for the pads, so they sound like the backing drums.
  - Timing feedback for the pads: compare hits to the beat and show early or late.
  - Fills at the end of sections, and a groove per section.
  - Switch grooves without stopping playback.
- Smaller ideas from stage 4:
  - Check chords (polyphonic detection, or "did any chord tone ring").
  - Timing feedback: show early/late per note, and "you rush the riff".
  - Remember the latency setting and accuracy history between visits.
  - A summary after a run (best and worst bars).
  - Option to accept wrong-octave notes.
  - A click-based latency calibration as an alternative to measuring from your playing.
- Smaller ideas from stage 5:
  - Save bar accuracy per file between visits (localStorage, keyed by title and bar count).
  - Settings for the drill: target %, start speed, step, passes needed.
  - Count timing in bar accuracy (a bar played right but late is still weak).
  - Include a run-up (the bar before) in the loop without scoring it.
  - Change speed exactly at the loop point instead of a little after.
  - A practice log: which bars were drilled, how long, final speed.
