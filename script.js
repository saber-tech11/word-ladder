(function () {
  "use strict";

  const DIFFICULTY_RANGES = {
    easy: [3, 4],
    medium: [5, 6],
    hard: [7, 10],
  };

  const state = {
    length: 4,
    difficulty: "easy",
    dict: null,          // Set of valid words for current length
    graph: null,         // Map word -> [neighbors]
    start: null,
    target: null,
    bestMoves: null,
    chain: [],
    hintsUsed: 0,
    won: false,
  };

  const el = {
    lengthToggle: document.getElementById("length-toggle"),
    difficultyToggle: document.getElementById("difficulty-toggle"),
    newGameBtn: document.getElementById("new-game"),
    targetWord: document.getElementById("target-word"),
    ladder: document.getElementById("ladder"),
    guessForm: document.getElementById("guess-form"),
    guessInput: document.getElementById("guess-input"),
    message: document.getElementById("message"),
    hintBtn: document.getElementById("hint-btn"),
    moveCount: document.getElementById("move-count"),
    bestCount: document.getElementById("best-count"),
    hintCount: document.getElementById("hint-count"),
  };

  function wordListFor(length) {
    return length === 4 ? WORDS4 : WORDS5;
  }

  function differsByOne(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) diff++;
      if (diff > 1) return false;
    }
    return diff === 1;
  }

  function diffIndex(a, b) {
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return i;
    }
    return -1;
  }

  function buildGraph(words) {
    // Bucket words by wildcard pattern (e.g. "c_t") to avoid O(n^2) comparisons.
    const buckets = new Map();
    words.forEach((w) => {
      for (let i = 0; i < w.length; i++) {
        const key = w.slice(0, i) + "*" + w.slice(i + 1);
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(w);
      }
    });
    const graph = new Map(words.map((w) => [w, new Set()]));
    buckets.forEach((group) => {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          graph.get(group[i]).add(group[j]);
          graph.get(group[j]).add(group[i]);
        }
      }
    });
    const out = new Map();
    graph.forEach((set, w) => out.set(w, Array.from(set)));
    return out;
  }

  function largestComponent(graph) {
    const visited = new Set();
    let best = [];
    graph.forEach((_, word) => {
      if (visited.has(word)) return;
      const stack = [word];
      const comp = [];
      visited.add(word);
      while (stack.length) {
        const cur = stack.pop();
        comp.push(cur);
        (graph.get(cur) || []).forEach((n) => {
          if (!visited.has(n)) {
            visited.add(n);
            stack.push(n);
          }
        });
      }
      if (comp.length > best.length) best = comp;
    });
    return best;
  }

  function bfsDistances(graph, source) {
    const dist = new Map([[source, 0]]);
    const parent = new Map();
    const queue = [source];
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const d = dist.get(cur);
      (graph.get(cur) || []).forEach((n) => {
        if (!dist.has(n)) {
          dist.set(n, d + 1);
          parent.set(n, cur);
          queue.push(n);
        }
      });
    }
    return { dist, parent };
  }

  function shortestPath(graph, start, target) {
    const { dist, parent } = bfsDistances(graph, start);
    if (!dist.has(target)) return null;
    const path = [target];
    let cur = target;
    while (cur !== start) {
      cur = parent.get(cur);
      path.push(cur);
    }
    path.reverse();
    return path;
  }

  function pickPuzzle(length, difficulty) {
    const words = wordListFor(length);
    const graph = buildGraph(words);
    const pool = largestComponent(graph);
    let [min, max] = DIFFICULTY_RANGES[difficulty];

    for (let attempt = 0; attempt < 60; attempt++) {
      const start = pool[Math.floor(Math.random() * pool.length)];
      const { dist } = bfsDistances(graph, start);
      const candidates = [];
      dist.forEach((d, w) => {
        if (d >= min && d <= max) candidates.push(w);
      });
      if (candidates.length) {
        const target = candidates[Math.floor(Math.random() * candidates.length)];
        return { graph, start, target, best: dist.get(target) };
      }
    }

    // Relax the range until something is found (small dictionaries/hard mode).
    for (let spread = 1; spread <= 6; spread++) {
      const start = pool[Math.floor(Math.random() * pool.length)];
      const { dist } = bfsDistances(graph, start);
      let bestWord = null;
      let bestDist = -1;
      dist.forEach((d, w) => {
        if (d > bestDist && d <= max + spread) {
          bestDist = d;
          bestWord = w;
        }
      });
      if (bestWord && bestDist >= 2) {
        return { graph, start, target: bestWord, best: bestDist };
      }
    }
    return null;
  }

  function setMessage(text, type) {
    el.message.textContent = text;
    el.message.className = "message" + (type ? " " + type : "");
  }

  function renderRung(word, index, opts) {
    opts = opts || {};
    const row = document.createElement("div");
    row.className = "rung";
    if (opts.start) row.classList.add("start");
    if (opts.win) row.classList.add("win");

    const idx = document.createElement("span");
    idx.className = "rung-index";
    idx.textContent = index === 0 ? "" : String(index);
    row.appendChild(idx);

    const wordEl = document.createElement("span");
    wordEl.className = "rung-word";
    const prev = opts.prevWord;
    for (let i = 0; i < word.length; i++) {
      const letterSpan = document.createElement("span");
      letterSpan.className = "letter" + (prev && prev[i] !== word[i] ? " changed" : "");
      letterSpan.textContent = word[i];
      wordEl.appendChild(letterSpan);
    }
    row.appendChild(wordEl);

    if (opts.start) {
      const tag = document.createElement("span");
      tag.className = "rung-tag";
      tag.textContent = "start";
      row.appendChild(tag);
    } else if (opts.win) {
      const tag = document.createElement("span");
      tag.className = "rung-tag";
      tag.textContent = "reached!";
      row.appendChild(tag);
    } else if (opts.hint) {
      const tag = document.createElement("span");
      tag.className = "rung-tag";
      tag.textContent = "hint";
      row.appendChild(tag);
    }

    return row;
  }

  function render() {
    el.targetWord.textContent = state.target;
    el.ladder.innerHTML = "";
    state.chain.forEach((entry, i) => {
      const prevWord = i > 0 ? state.chain[i - 1].word : null;
      const isWin = state.won && i === state.chain.length - 1;
      el.ladder.appendChild(
        renderRung(entry.word, i, {
          start: i === 0,
          hint: entry.hint,
          win: isWin,
          prevWord,
        })
      );
    });
    el.moveCount.textContent = String(state.chain.length - 1);
    el.bestCount.textContent = state.bestMoves != null ? String(state.bestMoves) : "-";
    el.hintCount.textContent = String(state.hintsUsed);
    el.hintBtn.disabled = state.won;
    el.guessInput.disabled = state.won;
  }

  function newGame() {
    const puzzle = pickPuzzle(state.length, state.difficulty);
    if (!puzzle) {
      setMessage("Couldn't build a puzzle for this setting, try another.", "error");
      return;
    }
    state.dict = new Set(wordListFor(state.length));
    state.graph = puzzle.graph;
    state.start = puzzle.start;
    state.target = puzzle.target;
    state.bestMoves = puzzle.best;
    state.chain = [{ word: puzzle.start, hint: false }];
    state.hintsUsed = 0;
    state.won = false;
    el.guessInput.value = "";
    setMessage("Get from " + puzzle.start.toUpperCase() + " to " + puzzle.target.toUpperCase() + ".", "info");
    render();
    el.guessInput.focus();
  }

  function submitGuess(raw) {
    if (state.won) return;
    const guess = raw.trim().toLowerCase();
    if (!guess) return;

    const current = state.chain[state.chain.length - 1].word;

    if (guess.length !== state.length) {
      setMessage("Word must be " + state.length + " letters.", "error");
      return;
    }
    if (!/^[a-z]+$/.test(guess)) {
      setMessage("Letters only, please.", "error");
      return;
    }
    if (!state.dict.has(guess)) {
      setMessage("\"" + guess + "\" isn't in the word list.", "error");
      return;
    }
    if (state.chain.some((e) => e.word === guess)) {
      setMessage("You've already used that word.", "error");
      return;
    }
    if (!differsByOne(current, guess)) {
      setMessage("Change exactly one letter from \"" + current + "\".", "error");
      return;
    }

    state.chain.push({ word: guess, hint: false });
    el.guessInput.value = "";

    if (guess === state.target) {
      state.won = true;
      const moves = state.chain.length - 1;
      const verdict =
        moves === state.bestMoves
          ? "Perfect! That's the shortest possible ladder."
          : "Solved in " + moves + " moves (best is " + state.bestMoves + ").";
      setMessage(verdict, "success");
    } else {
      setMessage("", null);
    }
    render();
  }

  function useHint() {
    if (state.won) return;
    const current = state.chain[state.chain.length - 1].word;
    const path = shortestPath(state.graph, current, state.target);
    if (!path || path.length < 2) {
      setMessage("No path found from here — try New Game.", "error");
      return;
    }
    const next = path[1];
    state.chain.push({ word: next, hint: true });
    state.hintsUsed++;
    if (next === state.target) {
      state.won = true;
      el.guessInput.value = "";
      setMessage("Hinted all the way to " + next.toUpperCase() + ".", "success");
    } else {
      setMessage("Hint: try \"" + next + "\" next.", "info");
    }
    render();
  }

  el.lengthToggle.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    [...el.lengthToggle.children].forEach((b) => b.classList.toggle("active", b === btn));
    state.length = Number(btn.dataset.value);
    newGame();
  });

  el.difficultyToggle.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    [...el.difficultyToggle.children].forEach((b) => b.classList.toggle("active", b === btn));
    state.difficulty = btn.dataset.value;
    newGame();
  });

  el.newGameBtn.addEventListener("click", newGame);
  el.hintBtn.addEventListener("click", useHint);

  el.guessForm.addEventListener("submit", (e) => {
    e.preventDefault();
    submitGuess(el.guessInput.value);
  });

  newGame();
})();
