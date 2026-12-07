# Woodshed

Browser-based guitar practice room (hobby project). Keep it fun and finishable: simple, boring, working solutions over clever ones.

## Stack

- Vite + React + TypeScript (strict), plain CSS. No UI framework.
- alphaTab (`@coderline/alphatab`) for tab rendering and playback, via `@coderline/alphatab-vite`.
- ESLint + Prettier, Vitest.
- No backend, database or auth. Everything runs in the browser.

## Commands (PowerShell)

- `npm install`
- `npm run dev`: dev server
- `npm run check`: type-check + lint + tests (run after every change)
- `npm run test`, `npm run lint`, `npm run typecheck`, `npm run format`

## Rules

- User is on Windows: give PowerShell commands, no bash-only syntax.
- Check the alphaTab docs (https://alphatab.net/docs) and the installed `.d.ts` before using its API; don't rely on memory.
- Keep player logic (`src/player/`, `src/audio/`) free of React UI so later stages can reuse it. Components stay small.
- Unit-test logic that doesn't need a browser. Audio and rendering are verified manually (steps in README).
- Don't add dependencies without saying why. Prefer fewer.
- Never commit copyrighted tabs, audio or soundfonts. Record the licence of any asset in the README.
- Only build the current stage; put ideas for later stages in the README TODO list.
- Never run `git commit` yourself. Group changes into small, meaningful commits and give the user the suggested commits (files + message); they commit.
