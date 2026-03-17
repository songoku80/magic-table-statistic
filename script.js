(function () {
  "use strict";

  // ===== Constants =====
  const STORAGE_KEY = "mtg_commander_games";
  const MIN_PLAYERS = 4;
  const MAX_PLAYERS = 5;

  // ===== DOM References =====
  const gameForm = document.getElementById("game-form");
  const gameDateInput = document.getElementById("game-date");
  const playerRowsContainer = document.getElementById("player-rows");
  const addPlayerBtn = document.getElementById("add-player-btn");
  const removePlayerBtn = document.getElementById("remove-player-btn");

  const statsPlayerTable = document.querySelector("#stats-player tbody");
  const statsCommanderTable = document.querySelector("#stats-commander tbody");
  const statsSeatTable = document.querySelector("#stats-seat tbody");
  const statsWinconTable = document.querySelector("#stats-wincon tbody");

  const emptyPlayer = document.getElementById("empty-player");
  const emptyCommander = document.getElementById("empty-commander");
  const emptySeat = document.getElementById("empty-seat");
  const emptyWincon = document.getElementById("empty-wincon");

  const historyList = document.getElementById("history-list");
  const emptyHistory = document.getElementById("empty-history");

  const winconInput = document.getElementById("wincon-input");
  const winconWrapper = document.getElementById("wincon-wrapper");
  const winconRow = document.getElementById("wincon-row");

  // ===== Data Layer =====
  function loadGames() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  function saveGames(games) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
  }

  function getKnownCommanders(games) {
    const cmds = new Set();
    games.forEach((g) => g.players.forEach((p) => cmds.add(p.commander)));
    return Array.from(cmds).sort();
  }

  function getKnownWincons(games) {
    const wcs = new Set();
    games.forEach((g) => {
      if (g.wincon) wcs.add(g.wincon);
    });
    return Array.from(wcs).sort();
  }

  // ===== Constants: Fixed Players =====
  const PLAYERS = ["Simon", "Felix", "Francis", "Danny", "Torben"];

  // ===== Form: Player Rows =====
  let playerCount = MIN_PLAYERS;

  function createPlayerRow(index) {
    const games = loadGames();
    const knownCommanders = getKnownCommanders(games);

    const row = document.createElement("div");
    row.className = "player-row";
    row.dataset.index = index;

    // Player name options
    const playerOptions = PLAYERS.map(
      (name) => `<option value="${name}">${name}</option>`
    ).join("");

    // Seat options
    let seatOptions = "";
    for (let s = 1; s <= MAX_PLAYERS; s++) {
      const selected = s === index + 1 ? "selected" : "";
      seatOptions += `<option value="${s}" ${selected}>${s}</option>`;
    }

    row.innerHTML = `
      <span class="player-label">Player ${index + 1}</span>
      <select data-field="name" title="Player name" required>
        <option value="" disabled selected>Player...</option>
        ${playerOptions}
      </select>
      <div class="autocomplete-wrapper" data-field="commander">
        <input type="text" placeholder="Commander" data-ac-list='${JSON.stringify(knownCommanders)}' required>
      </div>
      <select title="Seat position" required>
        ${seatOptions}
      </select>
      <label class="win-label">
        <input type="radio" name="winner" value="${index}">
        Win
      </label>
    `;

    // Setup autocomplete for commander only
    row.querySelectorAll(".autocomplete-wrapper").forEach((wrapper) => {
      setupAutocomplete(wrapper);
    });

    return row;
  }

  function renderPlayerRows() {
    playerRowsContainer.innerHTML = "";
    for (let i = 0; i < playerCount; i++) {
      playerRowsContainer.appendChild(createPlayerRow(i));
    }
    updateRemoveBtn();
  }

  function updateRemoveBtn() {
    removePlayerBtn.disabled = playerCount <= MIN_PLAYERS;
    addPlayerBtn.disabled = playerCount >= MAX_PLAYERS;
  }

  addPlayerBtn.addEventListener("click", () => {
    if (playerCount < MAX_PLAYERS) {
      playerCount++;
      renderPlayerRows();
    }
  });

  removePlayerBtn.addEventListener("click", () => {
    if (playerCount > MIN_PLAYERS) {
      playerCount--;
      renderPlayerRows();
    }
  });

  // ===== Autocomplete =====
  function setupAutocomplete(wrapper) {
    const input = wrapper.querySelector("input[type='text']");
    let items = [];
    try {
      items = JSON.parse(input.dataset.acList || "[]");
    } catch {
      items = [];
    }

    if (items.length === 0) return;

    let listEl = null;
    let activeIdx = -1;

    function open(filtered) {
      close();
      if (filtered.length === 0) return;
      listEl = document.createElement("ul");
      listEl.className = "autocomplete-list";
      filtered.forEach((item, i) => {
        const li = document.createElement("li");
        li.textContent = item;
        li.addEventListener("mousedown", (e) => {
          e.preventDefault();
          input.value = item;
          close();
        });
        listEl.appendChild(li);
      });
      wrapper.appendChild(listEl);
    }

    function close() {
      if (listEl) {
        listEl.remove();
        listEl = null;
      }
      activeIdx = -1;
    }

    function highlight() {
      if (!listEl) return;
      const lis = listEl.querySelectorAll("li");
      lis.forEach((li, i) => {
        li.classList.toggle("active", i === activeIdx);
      });
    }

    input.addEventListener("input", () => {
      const val = input.value.toLowerCase().trim();
      if (val.length === 0) {
        close();
        return;
      }
      const filtered = items.filter((it) =>
        it.toLowerCase().includes(val)
      );
      open(filtered);
    });

    input.addEventListener("keydown", (e) => {
      if (!listEl) return;
      const lis = listEl.querySelectorAll("li");
      if (e.key === "ArrowDown") {
        e.preventDefault();
        activeIdx = Math.min(activeIdx + 1, lis.length - 1);
        highlight();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        activeIdx = Math.max(activeIdx - 1, 0);
        highlight();
      } else if (e.key === "Enter" && activeIdx >= 0) {
        e.preventDefault();
        input.value = lis[activeIdx].textContent;
        close();
      } else if (e.key === "Escape") {
        close();
      }
    });

    input.addEventListener("blur", () => {
      setTimeout(close, 150);
    });
  }

  // ===== Form Submission =====
  gameForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const date = gameDateInput.value;
    if (!date) {
      alert("Please select a date.");
      return;
    }

    const rows = playerRowsContainer.querySelectorAll(".player-row");
    const players = [];
    const seats = new Set();
    const drawRadio = document.getElementById("draw-radio");
    const isDraw = drawRadio && drawRadio.checked;

    for (const row of rows) {
      const nameSelect = row.querySelector('[data-field="name"]');
      const cmdInput = row.querySelector('[data-field="commander"] input');
      const seatSelect = row.querySelector('select[title="Seat position"]');
      const winRadio = row.querySelector('input[type="radio"]');

      const name = nameSelect.value.trim();
      const commander = cmdInput.value.trim();
      const seat = parseInt(seatSelect.value, 10);
      const win = isDraw ? false : winRadio.checked;

      if (!name || !commander) {
        alert("Please fill in all player names and commanders.");
        return;
      }

      if (seats.has(seat)) {
        alert(`Seat ${seat} is assigned to multiple players. Each player must have a unique seat.`);
        return;
      }
      seats.add(seat);

      players.push({ name, commander, seat, win });
    }

    // Must select either a winner or draw
    const hasWinner = players.some((p) => p.win);
    if (!hasWinner && !isDraw) {
      alert("Please select a winner or mark the game as a draw.");
      return;
    }

    // Win condition (only relevant when there is a winner)
    const wincon = isDraw ? "" : winconInput.value.trim();

    const game = {
      id: Date.now(),
      date,
      draw: isDraw,
      wincon,
      players,
    };

    const games = loadGames();
    games.push(game);
    saveGames(games);

    renderAll(games);
    gameForm.reset();
    gameDateInput.value = todayString();
    renderPlayerRows();
    setupWinconAutocomplete();
    updateWinconVisibility();
  });

  // ===== Statistics Calculation =====
  function calcStats(games) {
    const byPlayer = {};
    const byCommander = {};
    const bySeat = {};
    const byWincon = {};

    games.forEach((game) => {
      const isDraw = game.draw || false;

      game.players.forEach((p) => {
        // Per player
        if (!byPlayer[p.name]) byPlayer[p.name] = { games: 0, wins: 0, draws: 0 };
        byPlayer[p.name].games++;
        if (isDraw) byPlayer[p.name].draws++;
        else if (p.win) byPlayer[p.name].wins++;

        // Per commander
        if (!byCommander[p.commander])
          byCommander[p.commander] = { games: 0, wins: 0, draws: 0 };
        byCommander[p.commander].games++;
        if (isDraw) byCommander[p.commander].draws++;
        else if (p.win) byCommander[p.commander].wins++;

        // Per seat
        const seatKey = `Seat ${p.seat}`;
        if (!bySeat[seatKey]) bySeat[seatKey] = { games: 0, wins: 0, draws: 0 };
        bySeat[seatKey].games++;
        if (isDraw) bySeat[seatKey].draws++;
        else if (p.win) bySeat[seatKey].wins++;
      });

      // Per win condition
      if (!isDraw && game.wincon) {
        if (!byWincon[game.wincon]) byWincon[game.wincon] = { wins: 0 };
        byWincon[game.wincon].wins++;
      }
    });

    return { byPlayer, byCommander, bySeat, byWincon };
  }

  function renderStatsTable(tbody, data, emptyEl) {
    tbody.innerHTML = "";

    const entries = Object.entries(data).sort(
      (a, b) => b[1].wins / b[1].games - a[1].wins / a[1].games
    );

    if (entries.length === 0) {
      emptyEl.style.display = "";
      tbody.parentElement.style.display = "none";
      return;
    }

    emptyEl.style.display = "none";
    tbody.parentElement.style.display = "";

    entries.forEach(([key, { games, wins, draws }]) => {
      const pct = ((wins / games) * 100).toFixed(1);
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${escapeHtml(key)}</td>
        <td>${games}</td>
        <td>${wins}</td>
        <td>${draws}</td>
        <td class="win-pct">${pct}%</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderWinconTable(data) {
    statsWinconTable.innerHTML = "";

    const entries = Object.entries(data).sort((a, b) => b[1].wins - a[1].wins);

    if (entries.length === 0) {
      emptyWincon.style.display = "";
      statsWinconTable.parentElement.style.display = "none";
      return;
    }

    emptyWincon.style.display = "none";
    statsWinconTable.parentElement.style.display = "";

    entries.forEach(([key, { wins }]) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${escapeHtml(key)}</td>
        <td>${wins}</td>
      `;
      statsWinconTable.appendChild(tr);
    });
  }

  // ===== Game History =====
  function renderHistory(games) {
    // Remove all history game cards (keep the empty msg)
    historyList.querySelectorAll(".history-game").forEach((el) => el.remove());

    if (games.length === 0) {
      emptyHistory.style.display = "";
      return;
    }

    emptyHistory.style.display = "none";

    // Reverse chronological
    const sorted = [...games].sort(
      (a, b) => new Date(b.date) - new Date(a.date) || b.id - a.id
    );

    sorted.forEach((game) => {
      const div = document.createElement("div");
      div.className = "history-game";
      const isDraw = game.draw || false;

      const playersRows = game.players
        .sort((a, b) => a.seat - b.seat)
        .map((p) => {
          const cls = p.win ? 'class="winner-row"' : "";
          let result = "";
          if (isDraw) result = "Draw";
          else if (p.win) result = "Winner";
          return `<tr ${cls}>
            <td>${escapeHtml(p.name)}</td>
            <td>${escapeHtml(p.commander)}</td>
            <td>${p.seat}</td>
            <td>${result}</td>
          </tr>`;
        })
        .join("");

      const drawBadge = isDraw
        ? ' <span class="draw-badge">DRAW</span>'
        : "";

      const winconInfo =
        !isDraw && game.wincon
          ? `<span class="wincon-badge">${escapeHtml(game.wincon)}</span>`
          : "";

      div.innerHTML = `
        <div class="history-header">
          <span class="history-date">${formatDate(game.date)}${drawBadge} ${winconInfo}</span>
          <button class="btn btn-danger" data-delete-id="${game.id}">Delete</button>
        </div>
        <table>
          <thead>
            <tr>
              <th>Player</th>
              <th>Commander</th>
              <th>Seat</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>${playersRows}</tbody>
        </table>
      `;

      div.querySelector("[data-delete-id]").addEventListener("click", () => {
        if (!confirm("Delete this game?")) return;
        let g = loadGames();
        g = g.filter((x) => x.id !== game.id);
        saveGames(g);
        renderAll(g);
      });

      historyList.appendChild(div);
    });
  }

  // ===== Render All =====
  function renderAll(games) {
    const stats = calcStats(games);
    renderStatsTable(statsPlayerTable, stats.byPlayer, emptyPlayer);
    renderStatsTable(statsCommanderTable, stats.byCommander, emptyCommander);
    renderStatsTable(statsSeatTable, stats.bySeat, emptySeat);
    renderWinconTable(stats.byWincon);
    renderHistory(games);
  }

  // ===== Helpers =====
  function todayString() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString(undefined, {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  // ===== WinCon: Autocomplete & Visibility =====
  function setupWinconAutocomplete() {
    const games = loadGames();
    const known = getKnownWincons(games);
    winconInput.dataset.acList = JSON.stringify(known);
    // Remove old autocomplete list if any
    const oldList = winconWrapper.querySelector(".autocomplete-list");
    if (oldList) oldList.remove();
    setupAutocomplete(winconWrapper);
  }

  function updateWinconVisibility() {
    const drawRadio = document.getElementById("draw-radio");
    if (drawRadio && drawRadio.checked) {
      winconRow.style.display = "none";
      winconInput.value = "";
    } else {
      winconRow.style.display = "";
    }
  }

  // Listen for winner/draw radio changes to toggle wincon visibility
  gameForm.addEventListener("change", (e) => {
    if (e.target.name === "winner") {
      updateWinconVisibility();
    }
  });

  // ===== Init =====
  function init() {
    gameDateInput.value = todayString();
    renderPlayerRows();
    setupWinconAutocomplete();
    updateWinconVisibility();
    renderAll(loadGames());
  }

  init();
})();
