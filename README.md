# Futoshiki v1.2

A polished, browser-based Futoshiki Sudoku puzzle game with four grid sizes, four difficulty levels, and a full hint system — no installation required.

🎮 **[Play it live on GitHub Pages](https://mssarahrae-source.github.io/futoshiki-sudoku/)**

---

## What is Futoshiki?

Futoshiki is a logic puzzle played on an N×N grid. Fill every row and column with the numbers 1–N (no repeats), while satisfying all inequality signs (< >) between adjacent cells. Every puzzle has exactly one solution and can be solved using pure logical deduction — no guessing required.

---

## Features

### Puzzle Generation
- **4 grid sizes:** 4×4, 5×5, 6×6, 7×7
- **4 difficulty levels:** Easy, Medium, Hard, Challenging
- **No-guessing guarantee:** Every puzzle is verified to be solvable by pure logic
- **Unique solution:** Every puzzle has exactly one valid answer
- **Challenging mode:** No given numbers — solve using inequality signs alone
- **Smart sign density:** Greedy algorithm keeps only the signs needed for solvability

### Hint System
- **Two-level hints:** First press highlights the cell; second press (Explain) gives the full reasoning
- **Constraint-aware explanations:** Hints explain when inequality signs eliminate candidates
- **Green/red signs:** Inequality signs turn green when satisfied, red when violated
- **Solution-based Check:** Detects any incorrect cell — not just visible conflicts

### Quality of Life
- **Notes mode:** Add pencil-mark candidates to cells; auto-removed when a number is placed
- **Undo:** Full move history including notes restoration
- **Share puzzles:** Generate a shareable code to send a puzzle to a friend
- **Dark mode:** Full theme toggle
- **Sound effects:** Click, error buzz, and win fanfare (with mute toggle)
- **Win celebration:** Confetti animation on puzzle completion

---

## How to Play

1. Select a cell by clicking it
2. Press a number key (or tap a number button) to fill it in
3. Press **0** or **Backspace** to clear a cell
4. Use **Check** to verify your progress — incorrect cells highlight in red
5. Use **Hint** (or press **H**) for a two-level logical hint
6. Solve the puzzle without repeating numbers in any row or column, satisfying all inequality signs

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `1`–`7` | Enter a number |
| `0` / `Backspace` | Clear selected cell |
| `N` | Toggle Notes mode |
| `H` | Hint / Explain |
| `Z` / `Ctrl+Z` | Undo |
| Arrow keys | Move selection |

---

## Difficulty Guide

| Difficulty | Given numbers | Signs shown | Notes |
|---|---|---|---|
| Easy | Many | ~23% of possible | Full no-guessing guarantee |
| Medium | Moderate | ~13% of possible | No-guessing guarantee |
| Hard | Few | ~7% of possible | No-guessing guarantee |
| Challenging | None | ~65% of possible | Inequality signs carry all logic |

---

## Technical Stack

- Vanilla HTML / CSS / JavaScript — zero dependencies
- Puzzle generation runs in a **Web Worker** to keep the UI responsive
- SVG-based board rendering
- LocalStorage for preferences (dark mode, sound, size, difficulty)

---

## Files

| File | Purpose |
|------|---------|
| `index.html` | Game UI and layout |
| `style.css` | All styling including dark mode |
| `game.js` | Game logic, hint system, rendering |
| `generator.js` | Puzzle generation, logical solver, Web Worker |

---

## Changelog

### v1.2
- Two-level hint system (Hint → Explain)
- Constraint-aware hint explanations
- Green/red satisfied/violated inequality signs
- Check now detects incorrect cells (not just visible conflicts)
- Reduced sign density using greedy removal algorithm
- Reorganised buttons into three rows
- Status/hint message moved above numpad for small screens
- H keyboard shortcut for Hint
- Notes mode status message now shown in blue

### v1.1
- Logical solver with arc consistency and naked pairs
- No-guessing guarantee on all difficulties including Challenging
- Hint button with cell highlighting
- Auto-remove notes when a number is placed
- Shareable puzzle codes
- Sound effects

### v1.0
- Initial release
- 4 sizes × 4 difficulties
- Notes mode, Undo, Check, Dark mode
