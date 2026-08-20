# Word Ladder

A small browser word game: change one letter at a time to turn the start word into the target word, using only valid dictionary words along the way.

## Play it

Open [index.html](index.html) directly in a browser, or serve the folder locally:

```powershell
./serve.ps1
```

Then visit `http://localhost:8973/`.

## How to play

1. Pick a word **length** (4 or 5 letters) and a **difficulty** (Easy, Medium, Hard) — difficulty controls how many steps the shortest solution takes.
2. Type a word that differs from the current word by exactly one letter and submit it.
3. Keep going until you reach the target word.
4. Stuck? Use **Hint** to reveal the next word on a shortest path — it'll cost you a hint credit, tracked alongside your move count.

## Files

- `index.html` — page structure
- `style.css` — styling
- `words.js` — 4- and 5-letter word lists used to build the puzzle graph
- `script.js` — game logic (graph building, BFS shortest path, puzzle generation, UI)
- `serve.ps1` — tiny local static file server for development
