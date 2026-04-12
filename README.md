# Futoshiki v1.1

A polished, browser-based Futoshiki puzzle game — no installation required.

🎮 **Play now:** https://mssarahrae-source.github.io/futoshiki-sudoku/

---

## What is Futoshiki?

Futoshiki is a Japanese logic puzzle. Fill every row and column with each number exactly once, while satisfying all the inequality signs (< and >) between adjacent cells. Every puzzle has exactly one solution.

---

## Features

- **4 grid sizes** — 4×4, 5×5, 6×6, 7×7
- **4 difficulty levels** — Easy, Medium, Hard, Challenging
- **No-guessing guarantee** — every puzzle can be solved using pure logical deduction (no trial and error needed)
- **Unique solution** — every puzzle has exactly one correct answer
- **Two-level hint system** — first hint highlights the cell; second hint explains exactly why
- **Constraint-aware explanations** — hints tell you whether row/column rules or inequality signs made the deduction
- **Green satisfied signs** — inequality signs turn green when both adjacent cells are correctly filled
- **Notes mode** — pencil in candidate numbers; notes auto-remove when a value is placed in the same row or column
- **Shareable puzzle codes** — encode any puzzle to a short code and share it with friends
- **Sound effects** — gentle click, error buzz, and win fanfare (with mute toggle)
- **Undo** — full move history with notes restoration
- **Check button** — highlights errors in red
- **Dark mode** — full theme toggle
- **Keyboard shortcuts** — see table below

---

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `1`–`7` | Enter a number |
| `Backspace` / `Delete` / `0` | Clear a cell |
| Arrow keys | Move between cells |
| `N` | Toggle Notes mode |
| `H` | Hint (press again for full explanation) |
| `Z` | Undo |

---

## Difficulty Levels

| Level | Given numbers | Inequality signs | Notes |
|-------|--------------|-----------------|-------|
| Easy | Many | Most | Solvable with simple naked singles |
| Medium | Some | Moderate | Requires hidden singles and constraint chains |
| Hard | Few | Fewer | Needs careful constraint reasoning |
| Challenging | None | Enough to deduce all values | Pure constraint solving — no givens! |

> **7×7 Challenging** puzzles may take up to 30 seconds to generate.

---

## How to Play

1. Select a grid size and difficulty, then click **New Puzzle**
2. Click a cell to select it, then type a number
3. Use the **💡 Hint** button if you get stuck — first press shows *where*, second press shows *why*
4. Green inequality signs mean that constraint is satisfied; red means there's a conflict
5. Click **Check** to highlight any errors in red
6. Complete the grid correctly to win!

---

## Technical Details

- Pure HTML/CSS/JavaScript — no frameworks, no dependencies
- Puzzle generation runs in a Web Worker so the UI stays responsive
- Puzzles are verified for unique solutions using a backtracking solver
- Logical solvability is verified using naked singles, hidden singles, and arc consistency

---

## Files

| File | Description |
|------|-------------|
| `index.html` | Game UI and layout |
| `style.css` | All styles including dark mode |
| `game.js` | Game logic, rendering, input handling |
| `generator.js` | Puzzle generation and logical solver (runs as Web Worker) |

---

## License

MIT — free to use, modify, and share.
