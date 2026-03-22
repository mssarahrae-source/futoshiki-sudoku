# Futoshiki v1.0

A browser-based Futoshiki logic puzzle game — no installation required.

## How to Play

Fill every row and column with each number exactly once (1–N for an N×N grid),
obeying the inequality signs (`<` `>` `^` `v`) between adjacent cells.

- The **open end** of a sign points toward the **larger** number
- The **pointed end** points toward the **smaller** number
- **Yellow squares** are given clues and cannot be changed
- On **Challenging** difficulty there are no given numbers — only signs!

## Features

- Grid sizes: 4×4, 5×5, 6×6, 7×7
- Difficulty levels: Easy, Medium, Hard, Challenging
- Notes / pencil candidate mode
- Undo (Ctrl+Z)
- Error checking (highlights conflicts and violated signs)
- Win celebration animation
- Print puzzle + answer key (two-page)
- Dark mode
- Full keyboard navigation + on-screen numpad
- Procedurally generated puzzles — every puzzle has a unique solution
- Web Worker generation keeps the UI responsive

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| 1–N | Fill selected cell |
| Backspace / Delete | Clear selected cell |
| Arrow keys | Move between cells |
| Ctrl+Z / Cmd+Z | Undo last move |
| N | Toggle notes mode |
| Escape | Deselect cell |

## Running Locally

Just open `index.html` in any modern browser — no server needed.

> Note: Web Workers require a server (e.g. `python3 -m http.server`) for some
> browsers when loading from `file://`. The game automatically falls back to
> main-thread generation if Workers are unavailable.

## Project Structure

```
index.html      — Page structure, overlays, rules modal
style.css       — All styling including dark mode
game.js         — Board rendering, interaction, validation, win detection
generator.js    — Puzzle generator + Web Worker interface
```

## Technology

Plain HTML5, CSS3, and vanilla JavaScript — zero dependencies, zero build steps.

## License

MIT License — feel free to use, modify, and distribute.
