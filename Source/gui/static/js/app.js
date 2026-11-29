/**
 * app.js — Griductive Solver Editorial UI Controller
 * ===================================================
 * Talks exclusively to the existing Flask backend endpoints (/api/*) without
 * modifying any server-side game or solver logic.
 *
 * Features:
 *   - Strict separation between "Play Solo" and "Solver Watch" modes
 *   - Persistent Paper Ink / Chalkboard Night theme switcher
 *   - Custom SVG character peeps with reactive expressions & 3D flip animations
 *   - Camera viewfinder reticle selection + yellow clue focus highlighting
 *   - Keyboard navigation (Arrow keys, C/I/H in Solo, Space/A in Solver, Esc, ?)
 *   - Accessible ARIA live Press TV bulletin & Field Manual dialog
 */

(function () {
  'use strict';

  const THEME_STORAGE_KEY = 'griductive_ui_theme';
  const MODE_STORAGE_KEY = 'griductive_ui_mode';

  // Application view state (mirrors server board state)
  let boardState = null;
  let loadedPuzzlePath = null;
  let selectedCellId = null;
  let activeHighlightSource = null;
  let hintTargetCell = null;
  let autoRunning = false;
  let busy = false;
  let currentMode = 'solo'; // 'solo' | 'solver'
  let solverSpeedMs = 420;
  let knownRevealedIds = new Set();
  let newlyRevealedIds = new Set();

  // Cached DOM references
  const dom = {
    body: document.body,
    modeBadge: document.getElementById('modeBadge'),
    modeSubtitle: document.getElementById('modeSubtitle'),
    tabModeSolo: document.getElementById('tabModeSolo'),
    tabModeSolver: document.getElementById('tabModeSolver'),

    btnThemeToggle: document.getElementById('btnThemeToggle'),
    themeIcon: document.getElementById('themeIcon'),
    themeLabel: document.getElementById('themeLabel'),

    btnManual: document.getElementById('btnManual'),
    manualDialog: document.getElementById('manualDialog'),
    btnCloseManual: document.getElementById('btnCloseManual'),

    puzzleForm: document.getElementById('puzzleForm'),
    puzzleSelect: document.getElementById('puzzleSelect'),
    btnLoad: document.getElementById('btnLoad'),
    btnRestart: document.getElementById('btnRestart'),
    btnHint: document.getElementById('btnHint'),

    btnStepTop: document.getElementById('btnStepTop'),
    btnAutoTop: document.getElementById('btnAutoTop'),
    btnInstantTop: document.getElementById('btnInstantTop'),
    btnStepSide: document.getElementById('btnStepSide'),
    btnAutoSide: document.getElementById('btnAutoSide'),
    btnInstantSide: document.getElementById('btnInstantSide'),
    solverStatusPill: document.getElementById('solverStatusPill'),
    solverInspectedInfo: document.getElementById('solverInspectedInfo'),
    speedPills: Array.from(document.querySelectorAll('.speed-pill')),

    statusBanner: document.getElementById('statusBanner'),
    statusTag: document.getElementById('statusTag'),
    statusText: document.getElementById('statusText'),
    boardSizePill: document.getElementById('boardSizePill'),

    highlightBar: document.getElementById('highlightBar'),
    highlightText: document.getElementById('highlightText'),
    btnClearHighlight: document.getElementById('btnClearHighlight'),

    gridContainer: document.getElementById('gridContainer'),

    progressLabel: document.getElementById('progressLabel'),
    progressTrack: document.getElementById('progressTrack'),
    progressFill: document.getElementById('progressFill'),
    resolvedCount: document.getElementById('resolvedCount'),
    criminalCount: document.getElementById('criminalCount'),
    remainingCount: document.getElementById('remainingCount'),

    selectedInfo: document.getElementById('selectedInfo'),
    actionButtons: document.getElementById('actionButtons'),
    btnVerdictCriminal: document.getElementById('btnVerdictCriminal'),
    btnVerdictInnocent: document.getElementById('btnVerdictInnocent'),
    kbdTip: document.getElementById('kbdTip'),

    clueList: document.getElementById('clueList'),
    traceBox: document.getElementById('traceBox'),
    traceCount: document.getElementById('traceCount'),
  };

  // =========================================================================
  // HELPERS
  // =========================================================================
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderPeep(name, profession, mood, size) {
    if (window.GriductivePeeps && typeof window.GriductivePeeps.renderPeepSVG === 'function') {
      return window.GriductivePeeps.renderPeepSVG(name, profession, mood, size);
    }
    return '';
  }

  function setBanner(text, kind = '', customTag = null) {
    dom.statusBanner.className = 'press-banner' + (kind ? ` ${kind}` : '');
    const tags = {
      '': '● ON AIR',
      accepted: '✓ PROVEN',
      solved: '★ CASE CLOSED',
      warning: '! NO GUESS',
      error: '✕ CONTRADICT',
      hint: '✦ HINT',
    };
    dom.statusTag.textContent = customTag || tags[kind] || '● ON AIR';
    dom.statusText.textContent = text;
  }

  function setSolverPill(text, stateClass = '') {
    dom.solverStatusPill.textContent = text;
    dom.solverStatusPill.className = 'solver-status-pill' + (stateClass ? ` ${stateClass}` : '');
  }

  function updateLoadDirtyIndicator() {
    const selected = dom.puzzleSelect.value;
    const isDifferent = Boolean(loadedPuzzlePath && selected && selected !== loadedPuzzlePath);
    dom.btnLoad.textContent = isDifferent ? 'Load ●' : 'Load';
    dom.btnLoad.classList.toggle('btn-primary', isDifferent);
  }

  function setControlsDisabled(disabled) {
    const ids = [
      dom.puzzleSelect,
      dom.btnLoad,
      dom.btnRestart,
      dom.btnHint,
      dom.btnStepTop,
      dom.btnStepSide,
      dom.btnInstantTop,
      dom.btnInstantSide,
      dom.btnVerdictCriminal,
      dom.btnVerdictInnocent,
    ];
    for (const el of ids) {
      if (el) el.disabled = disabled;
    }
  }

  function syncRevealedDiff(board, isFreshLoad) {
    const currentSet = new Set(
      (board.cells || []).filter((c) => c.is_revealed).map((c) => c.id)
    );
    newlyRevealedIds = new Set();
    if (!isFreshLoad) {
      for (const cid of currentSet) {
        if (!knownRevealedIds.has(cid)) {
          newlyRevealedIds.add(cid);
        }
      }
    }
    knownRevealedIds = currentSet;
  }

  function spawnConfetti(cellId) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const scene = dom.gridContainer.querySelector(`.card-scene[data-cell-id="${cellId}"]`);
    if (!scene) return;
    const colors = ['#FFE156', '#199A70', '#E53946', '#2F7AF5'];
    for (let i = 0; i < 8; i++) {
      const dot = document.createElement('span');
      dot.className = 'confetti-dot';
      dot.style.background = colors[i % colors.length];
      dot.style.left = `${18 + Math.random() * 64}%`;
      dot.style.top = `${20 + Math.random() * 44}%`;
      dot.style.animationDelay = `${i * 0.04}s`;
      scene.appendChild(dot);
      setTimeout(() => dot.remove(), 1000);
    }
  }

  function shakeCard(cellId) {
    const scene = dom.gridContainer.querySelector(`.card-scene[data-cell-id="${cellId}"]`);
    if (!scene) return;
    scene.classList.remove('shake');
    void scene.offsetWidth;
    scene.classList.add('shake');
  }

  // =========================================================================
  // THEME MANAGEMENT (Paper Ink / Chalkboard Night)
  // =========================================================================
  function applyTheme(theme) {
    const normalized = theme === 'night' ? 'night' : 'paper';
    document.documentElement.dataset.theme = normalized;
    dom.body.dataset.theme = normalized;
    const isNight = normalized === 'night';
    dom.btnThemeToggle.setAttribute('aria-pressed', String(isNight));
    dom.btnThemeToggle.title = isNight
      ? 'Switch to Paper Ink (light) theme'
      : 'Switch to Chalkboard Night (dark) theme';
    dom.themeIcon.textContent = isNight ? '☾' : '☀';
    dom.themeLabel.textContent = isNight ? 'Chalkboard' : 'Paper Ink';
    try {
      localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
  }

  function toggleTheme() {
    applyTheme(dom.body.dataset.theme === 'night' ? 'paper' : 'night');
  }

  // =========================================================================
  // DUAL-MODE SEPARATION (Play Solo vs Solver Watch)
  // =========================================================================
  function setMode(mode, announce = true) {
    const nextMode = mode === 'solver' ? 'solver' : 'solo';
    if (autoRunning) {
      stopAutoSolve();
    }

    currentMode = nextMode;
    dom.body.dataset.mode = nextMode;

    const isSolo = nextMode === 'solo';
    dom.tabModeSolo.setAttribute('aria-selected', String(isSolo));
    dom.tabModeSolver.setAttribute('aria-selected', String(!isSolo));

    dom.modeBadge.textContent = isSolo ? 'Play Solo · Detective' : 'Solver Watch · Logic Agent';
    dom.modeSubtitle.textContent = isSolo
      ? 'No-Guess Propositional Logic Deduction · Prove every suspect strictly from revealed clues.'
      : 'Automated Deduction Stage · Step through or animate the SAT Logic Agent with zero guessing.';

    // Clear solo hint target when entering solver mode
    if (!isSolo) {
      hintTargetCell = null;
    }

    try {
      localStorage.setItem(MODE_STORAGE_KEY, nextMode);
    } catch (_) {
      // Ignore storage errors
    }

    if (boardState) {
      renderBoard(boardState, false);
      if (boardState.is_solved) {
        setSolverPill('SOLVED', 'solved');
      } else {
        setSolverPill('READY', '');
      }
    }

    if (announce) {
      if (isSolo) {
        setBanner(
          'Play Solo Mode active — select an unrevealed suspect and stamp Criminal or Innocent.',
          '',
          '● SOLO MODE'
        );
      } else {
        setBanner(
          'Solver Watch Mode active — use Step, Auto Solve, or Solve All to watch the Logic Agent deduce.',
          '',
          '⚡ SOLVER MODE'
        );
      }
    }
  }

  function setPlaybackSpeed(ms) {
    solverSpeedMs = Number(ms) || 420;
    for (const btn of dom.speedPills) {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.speed) === solverSpeedMs));
    }
  }

  // =========================================================================
  // RENDERING
  // =========================================================================
  function renderTrace(traceList) {
    const items = Array.isArray(traceList) ? traceList : [];
    dom.traceCount.textContent = `${items.length} ${items.length === 1 ? 'event' : 'events'}`;
    dom.traceBox.innerHTML = '';

    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'log-entry';
      empty.textContent = '[0] Awaiting first action.';
      dom.traceBox.appendChild(empty);
      return;
    }

    for (const item of items) {
      const div = document.createElement('div');
      div.className = `log-entry ${item.kind || ''}`;
      div.textContent = item.message;
      dom.traceBox.appendChild(div);
    }
    dom.traceBox.scrollTop = dom.traceBox.scrollHeight;
  }

  function renderProgress(board) {
    const resolved = board.resolved_count || 0;
    const total = board.total_cells || 0;
    const criminals = (board.cells || []).filter(
      (c) => c.is_revealed && c.status === 'CRIMINAL'
    ).length;
    const pct = total > 0 ? Math.round((resolved / total) * 100) : 0;

    dom.progressLabel.textContent = `${resolved} / ${total}`;
    dom.resolvedCount.textContent = String(resolved);
    dom.criminalCount.textContent = String(criminals);
    dom.remainingCount.textContent = String(Math.max(0, total - resolved));
    dom.progressFill.style.width = `${pct}%`;
    dom.progressTrack.setAttribute('aria-valuenow', String(pct));
  }

  function renderClueList(board) {
    dom.clueList.innerHTML = '';
    const revealed = (board.cells || []).filter((c) => c.is_revealed && c.clue_text);

    if (revealed.length === 0) {
      dom.clueList.innerHTML = '<div class="dossier-empty">No clues revealed yet.</div>';
      return;
    }

    for (const cell of revealed) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'notebook-item' + (activeHighlightSource === cell.id ? ' active' : '');
      btn.setAttribute('aria-pressed', String(activeHighlightSource === cell.id));
      btn.addEventListener('click', () => toggleHighlight(cell.id));

      const origin = document.createElement('span');
      origin.className = 'clue-origin';
      origin.textContent = `${cell.id} (${cell.name}):`;

      const text = document.createElement('span');
      text.textContent = `"${cell.clue_text}"`;

      btn.appendChild(origin);
      btn.appendChild(text);
      dom.clueList.appendChild(btn);
    }
  }

  function buildSuspectDetailMarkup(cell, includeSoloHint) {
    const mood = cell.is_revealed
      ? cell.status === 'CRIMINAL'
        ? 'criminal'
        : 'innocent'
      : hintTargetCell === cell.id
      ? 'hint'
      : 'unknown';

    const statusBadge = cell.is_revealed
      ? `<span class="status-pill ${
          cell.status === 'CRIMINAL' ? 'pill-criminal' : 'pill-innocent'
        }">${escapeHtml(cell.status)}</span>`
      : `<span class="status-pill pill-unknown">Unresolved</span>`;

    let clueSection = '';
    if (cell.is_revealed && cell.clue_text) {
      const isHighlighted = activeHighlightSource === cell.id;
      clueSection = `
        <div class="dossier-clue-box">
          <div class="dossier-clue-head">
            <span>Revealed Testimony</span>
            <span class="clue-type-tag">${escapeHtml(cell.clue_type || 'CLUE')}</span>
          </div>
          <div class="dossier-clue-text">"${escapeHtml(cell.clue_text)}"</div>
          <button type="button" class="ink-btn btn-sm" data-highlight-cell="${escapeHtml(cell.id)}">
            ${isHighlighted ? '✕ Clear Clue Highlight' : '✦ Highlight Referenced Cells'}
          </button>
        </div>
      `;
    } else if (!cell.is_revealed && !includeSoloHint) {
      clueSection = `
        <div class="dossier-empty" style="margin-top: 9px;">
          Identity hidden. Run <strong>Step</strong> or <strong>Auto Solve</strong> above to deduce, or switch to <strong>Play Solo</strong> to stamp manually.
        </div>
      `;
    }

    return `
      <div class="suspect-card">
        <div class="suspect-avatar-frame">
          ${renderPeep(cell.name, cell.profession, mood, 50)}
        </div>
        <div class="suspect-meta">
          <h3>
            ${escapeHtml(cell.name)}
            <span class="suspect-coord-tag">${escapeHtml(cell.id)}</span>
          </h3>
          <div class="suspect-sub">
            <span>${escapeHtml(cell.profession)}</span>
            ${statusBadge}
          </div>
        </div>
      </div>
      ${clueSection}
    `;
  }

  function wireHighlightButtons(container) {
    const btns = container.querySelectorAll('[data-highlight-cell]');
    for (const btn of btns) {
      btn.addEventListener('click', () => toggleHighlight(btn.dataset.highlightCell));
    }
  }

  function renderInspectors() {
    if (!boardState || !selectedCellId) {
      dom.selectedInfo.innerHTML =
        '<div class="dossier-empty">Click any card on the board to lock the viewfinder, inspect the suspect, and stamp a logically proven verdict.</div>';
      dom.actionButtons.classList.remove('visible');
      dom.kbdTip.style.display = 'none';

      dom.solverInspectedInfo.innerHTML =
        '<div class="dossier-empty">Click any suspect card on the board to inspect their testimony or highlight referenced cells.</div>';
      return;
    }

    const cell = (boardState.cells || []).find((c) => c.id === selectedCellId);
    if (!cell) {
      selectedCellId = null;
      renderInspectors();
      return;
    }

    // Solo Dossier Panel
    dom.selectedInfo.innerHTML = buildSuspectDetailMarkup(cell, true);
    wireHighlightButtons(dom.selectedInfo);

    if (!cell.is_revealed && currentMode === 'solo') {
      dom.actionButtons.classList.add('visible');
      dom.kbdTip.style.display = 'block';
    } else {
      dom.actionButtons.classList.remove('visible');
      dom.kbdTip.style.display = 'none';
    }

    // Solver Inspected Read-Only Panel
    dom.solverInspectedInfo.innerHTML = buildSuspectDetailMarkup(cell, false);
    wireHighlightButtons(dom.solverInspectedInfo);
  }

  function updateHighlightBar(sourceCell, cells, clueText) {
    if (sourceCell && Array.isArray(cells) && cells.length > 0) {
      dom.highlightText.textContent = `Clue from ${sourceCell}: "${clueText || ''}" → Cells: ${cells.join(', ')}`;
      dom.highlightBar.classList.add('visible');
    } else {
      dom.highlightBar.classList.remove('visible');
    }
  }

  function buildCardElement(cell, gridSize) {
    const scene = document.createElement('div');
    scene.className = 'card-scene';
    scene.dataset.cellId = cell.id;
    scene.tabIndex = 0;
    scene.setAttribute('role', 'gridcell');

    scene.addEventListener('click', () => selectCell(cell.id));
    scene.addEventListener('keydown', (evt) => {
      if (evt.key === 'Enter' || evt.key === ' ') {
        if (currentMode === 'solver' && evt.key === ' ') return; // Space triggers Step in solver mode
        evt.preventDefault();
        selectCell(cell.id);
      }
    });

    const frontPeepSize = gridSize >= 5 ? 46 : gridSize === 4 ? 52 : 62;

    scene.innerHTML = `
      <span class="vf vf-tl" aria-hidden="true"></span>
      <span class="vf vf-tr" aria-hidden="true"></span>
      <span class="vf vf-bl" aria-hidden="true"></span>
      <span class="vf vf-br" aria-hidden="true"></span>
      <div class="card-inner">
        <div class="card-face card-front">
          <div class="cell-header">
            <span class="cell-coord">${escapeHtml(cell.id)}</span>
            <span class="status-pill pill-unknown">?</span>
          </div>
          <div class="front-body">
            <div class="front-peep">${renderPeep(cell.name, cell.profession, 'unknown', frontPeepSize)}</div>
            <div class="char-name" title="${escapeHtml(cell.name)}">${escapeHtml(cell.name)}</div>
            <div class="char-role" title="${escapeHtml(cell.profession)}">${escapeHtml(cell.profession)}</div>
          </div>
          <div class="hidden-hint">Face-down · Inspect</div>
        </div>

        <div class="card-face card-back">
          <div class="cell-header">
            <span class="cell-coord">${escapeHtml(cell.id)}</span>
            <span class="status-pill status-pill-back"></span>
          </div>
          <div class="back-identity">
            <div class="back-peep"></div>
            <div class="back-identity-text">
              <div class="char-name" title="${escapeHtml(cell.name)}">${escapeHtml(cell.name)}</div>
              <div class="char-role" title="${escapeHtml(cell.profession)}">${escapeHtml(cell.profession)}</div>
            </div>
          </div>
          <button type="button" class="clue-bubble" title="Click to highlight referenced cells"></button>
        </div>
      </div>
    `;

    const clueBtn = scene.querySelector('.clue-bubble');
    clueBtn.addEventListener('click', (evt) => {
      evt.stopPropagation();
      selectCell(cell.id);
      toggleHighlight(cell.id);
    });

    return scene;
  }

  function updateCardElement(scene, cell, gridSize, anyHighlighted) {
    const isRev = Boolean(cell.is_revealed);
    const isCrim = isRev && cell.status === 'CRIMINAL';
    const isInno = isRev && cell.status === 'INNOCENT';
    const isHi = Boolean(cell.is_highlighted);
    const isHint = currentMode === 'solo' && hintTargetCell === cell.id && !isRev;
    const isFreshlyRevealed = newlyRevealedIds.has(cell.id);

    scene.classList.toggle('is-revealed', isRev);
    scene.classList.toggle('criminal', isCrim);
    scene.classList.toggle('innocent', isInno);
    scene.classList.toggle('selected', selectedCellId === cell.id);
    scene.classList.toggle('highlighted', isHi);
    scene.classList.toggle(
      'is-dimmed',
      anyHighlighted && !isHi && activeHighlightSource !== cell.id
    );
    scene.classList.toggle('hint-target', isHint);

    // Update front peep expression if spotlighted by a hint
    const frontPeepEl = scene.querySelector('.front-peep');
    const frontPeepSize = gridSize >= 5 ? 46 : gridSize === 4 ? 52 : 62;
    const desiredFrontMood = isHint ? 'hint' : 'unknown';
    if (frontPeepEl && frontPeepEl.dataset.mood !== desiredFrontMood) {
      frontPeepEl.innerHTML = renderPeep(
        cell.name,
        cell.profession,
        desiredFrontMood,
        frontPeepSize
      );
      frontPeepEl.dataset.mood = desiredFrontMood;
    }

    // Update back face stamp, reactive peep, and speech-bubble clue
    const pill = scene.querySelector('.status-pill-back');
    const backPeepEl = scene.querySelector('.back-peep');
    const clueBubble = scene.querySelector('.clue-bubble');
    const backPeepSize = gridSize >= 5 ? 36 : gridSize === 4 ? 42 : 48;

    if (isRev && cell.status) {
      const mood = isCrim ? 'criminal' : 'innocent';
      pill.textContent = isCrim ? 'CRIMINAL!' : 'INNOCENT';
      pill.className =
        'status-pill status-pill-back ' +
        (isCrim ? 'pill-criminal' : 'pill-innocent') +
        (isFreshlyRevealed ? ' just-stamped' : '');

      if (backPeepEl && backPeepEl.dataset.mood !== mood) {
        backPeepEl.innerHTML = renderPeep(cell.name, cell.profession, mood, backPeepSize);
        backPeepEl.dataset.mood = mood;
      }
    } else {
      pill.textContent = '';
      pill.className = 'status-pill status-pill-back';
      if (backPeepEl) {
        backPeepEl.innerHTML = '';
        delete backPeepEl.dataset.mood;
      }
    }

    if (isRev && cell.clue_text) {
      clueBubble.textContent = `"${cell.clue_text}"`;
      clueBubble.title = `${cell.clue_text} (Click to highlight cells)`;
      clueBubble.style.display = '-webkit-box';
      clueBubble.classList.toggle('active-clue', activeHighlightSource === cell.id);
    } else {
      clueBubble.textContent = '';
      clueBubble.style.display = 'none';
      clueBubble.classList.remove('active-clue');
    }

    const statusDesc = isRev
      ? `${cell.status}${cell.clue_text ? `. Clue: ${cell.clue_text}` : ''}`
      : 'Unresolved';
    scene.setAttribute(
      'aria-label',
      `${cell.name}, ${cell.profession}, cell ${cell.id}, ${statusDesc}`
    );

    if (isFreshlyRevealed) {
      spawnConfetti(cell.id);
    }
  }

  function renderBoard(board, forceRebuild = false) {
    if (!board) return;
    const size = board.size;

    const cardHeight = size >= 5 ? 166 : size === 4 ? 178 : 196;
    dom.gridContainer.style.setProperty('--card-height', `${cardHeight}px`);
    dom.gridContainer.style.gridTemplateColumns = `30px repeat(${size}, minmax(0, 1fr))`;
    dom.gridContainer.classList.toggle('grid-5', size >= 5);
    dom.boardSizePill.textContent = `${size}×${size}`;

    const existingSize = Number(dom.gridContainer.dataset.gridSize || 0);
    const needRebuild =
      forceRebuild ||
      existingSize !== size ||
      dom.gridContainer.querySelectorAll('.card-scene').length !== board.cells.length;

    if (needRebuild) {
      dom.gridContainer.innerHTML = '';
      dom.gridContainer.dataset.gridSize = String(size);

      const corner = document.createElement('div');
      corner.className = 'coord-corner';
      dom.gridContainer.appendChild(corner);

      for (const col of board.columns) {
        const colLbl = document.createElement('div');
        colLbl.className = 'coord-label';
        colLbl.setAttribute('role', 'columnheader');
        colLbl.textContent = col;
        dom.gridContainer.appendChild(colLbl);
      }

      for (const row of board.rows) {
        const rowLbl = document.createElement('div');
        rowLbl.className = 'coord-label';
        rowLbl.setAttribute('role', 'rowheader');
        rowLbl.textContent = String(row);
        dom.gridContainer.appendChild(rowLbl);

        for (const col of board.columns) {
          const cellId = `${col}${row}`;
          const cell = board.cells.find((c) => c.id === cellId);
          if (cell) {
            dom.gridContainer.appendChild(buildCardElement(cell, size));
          }
        }
      }
    }

    const anyHighlighted = board.cells.some((c) => Boolean(c.is_highlighted));
    for (const cell of board.cells) {
      const scene = dom.gridContainer.querySelector(
        `.card-scene[data-cell-id="${cell.id}"]`
      );
      if (scene) {
        updateCardElement(scene, cell, size, anyHighlighted);
      }
    }

    newlyRevealedIds.clear();
    renderProgress(board);
    renderClueList(board);
    renderInspectors();
  }

  // =========================================================================
  // API CALLS (Strict 1:1 with Flask endpoints in Source/gui/app.py)
  // =========================================================================
  async function apiJson(url, options) {
    const res = await fetch(url, options);
    const data = await res.json();
    return data;
  }

  function selectCell(cellId) {
    selectedCellId = cellId;
    if (boardState) {
      renderBoard(boardState, false);
    }
  }

  async function toggleHighlight(cellId) {
    if (!cellId) return;
    if (activeHighlightSource === cellId) {
      await clearHighlight();
      return;
    }
    try {
      const data = await apiJson('/api/highlight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cell_id: cellId }),
      });
      if (data.status === 'ok') {
        activeHighlightSource = data.source_cell;
        boardState = data.board;
        updateHighlightBar(data.source_cell, data.cells, data.clue_text);
        renderBoard(boardState, false);
      }
    } catch (_) {
      setBanner('Unable to highlight clue — check connection to server.', 'error');
    }
  }

  async function clearHighlight() {
    try {
      const data = await apiJson('/api/highlight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cell_id: null }),
      });
      activeHighlightSource = null;
      hintTargetCell = null;
      updateHighlightBar(null, [], null);
      if (data.board) {
        boardState = data.board;
        renderBoard(boardState, false);
      }
    } catch (_) {
      activeHighlightSource = null;
      hintTargetCell = null;
      updateHighlightBar(null, [], null);
    }
  }

  async function loadPuzzleList() {
    const data = await apiJson('/api/puzzles');
    dom.puzzleSelect.innerHTML = '';
    for (const p of data.puzzles || []) {
      const opt = document.createElement('option');
      opt.value = p.path;
      opt.textContent = p.label;
      dom.puzzleSelect.appendChild(opt);
    }
  }

  async function loadSelectedPuzzle() {
    stopAutoSolve();
    const path = dom.puzzleSelect.value;
    if (!path || busy) return;
    busy = true;
    setControlsDisabled(true);
    try {
      const data = await apiJson('/api/load', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ puzzle_path: path }),
      });
      if (data.status === 'ok') {
        loadedPuzzlePath = data.puzzle_path || path;
        selectedCellId = null;
        activeHighlightSource = null;
        hintTargetCell = null;
        boardState = data.board;
        syncRevealedDiff(boardState, true);
        updateHighlightBar(null, [], null);
        updateLoadDirtyIndicator();
        renderBoard(boardState, true);
        renderTrace(data.trace);
        setSolverPill(boardState.is_solved ? 'SOLVED' : 'READY', boardState.is_solved ? 'solved' : '');
        setBanner(data.message, 'hint', '● CASE LOADED');
      } else {
        setBanner(data.message || 'Failed to load puzzle.', 'error');
      }
    } catch (_) {
      setBanner('Network error while loading puzzle.', 'error');
    } finally {
      busy = false;
      setControlsDisabled(false);
    }
  }

  async function restartPuzzle() {
    stopAutoSolve();
    if (busy) return;
    busy = true;
    setControlsDisabled(true);
    try {
      const data = await apiJson('/api/restart', { method: 'POST' });
      if (data.status === 'ok') {
        selectedCellId = null;
        activeHighlightSource = null;
        hintTargetCell = null;
        boardState = data.board;
        syncRevealedDiff(boardState, true);
        updateHighlightBar(null, [], null);
        renderBoard(boardState, true);
        renderTrace(data.trace);
        setSolverPill('READY', '');
        setBanner(data.message, '', '↺ RESTARTED');
      } else {
        setBanner(data.message || 'Restart failed.', 'error');
      }
    } catch (_) {
      setBanner('Network error while restarting puzzle.', 'error');
    } finally {
      busy = false;
      setControlsDisabled(false);
    }
  }

  // SOLO MODE ACTION: Submit manual verdict
  async function submitVerdict(verdict) {
    if (currentMode !== 'solo' || !selectedCellId || autoRunning || busy) return;
    busy = true;
    setControlsDisabled(true);
    try {
      const data = await apiJson('/api/verdict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cell_id: selectedCellId, verdict }),
      });
      if (data.status !== 'ok') {
        setBanner(data.message || 'Could not submit verdict.', 'error');
        return;
      }

      boardState = data.board;
      syncRevealedDiff(boardState, false);

      if (data.result === 'ACCEPTED') {
        hintTargetCell = null;
        if (data.is_solved) {
          setSolverPill('SOLVED', 'solved');
          setBanner('Case Closed! Puzzle solved completely with zero guessing!', 'solved');
        } else {
          setBanner(data.message, 'accepted');
        }
      } else if (data.result === 'NOT_PROVABLE') {
        shakeCard(selectedCellId);
        setBanner(data.message, 'warning');
      } else {
        shakeCard(selectedCellId);
        setBanner(data.message, 'error');
      }

      renderBoard(boardState, false);
      renderTrace(data.trace);
    } catch (_) {
      setBanner('Network error while submitting verdict.', 'error');
    } finally {
      busy = false;
      setControlsDisabled(false);
    }
  }

  // SOLO MODE ACTION: Request logical hint
  async function requestHint() {
    if (currentMode !== 'solo' || autoRunning || busy) return;
    busy = true;
    setControlsDisabled(true);
    try {
      const data = await apiJson('/api/hint');
      if (data.status !== 'ok') {
        setBanner(data.message || 'Hint unavailable.', 'error');
        return;
      }
      if (data.board) {
        boardState = data.board;
      }
      if (data.hint) {
        hintTargetCell = data.hint.cell_id;
        selectedCellId = data.hint.cell_id;
        activeHighlightSource = data.hint.clue_cell_id;
        updateHighlightBar(
          data.hint.clue_cell_id,
          data.hint.highlight_cells,
          data.hint.clue_text
        );
        setBanner(data.message, 'hint');
      } else {
        setBanner(data.message, 'warning');
      }
      if (boardState) renderBoard(boardState, false);
      if (data.trace) renderTrace(data.trace);
    } catch (_) {
      setBanner('Network error while requesting hint.', 'error');
    } finally {
      busy = false;
      setControlsDisabled(false);
    }
  }

  // SOLVER MODE ACTION: Execute one automated deduction step
  async function autoSolveStep() {
    if (currentMode !== 'solver') return null;
    try {
      const data = await apiJson('/api/step', { method: 'POST' });
      if (data.status !== 'ok') {
        setBanner(data.message || 'Solver step failed.', 'error');
        return data;
      }
      boardState = data.board;
      syncRevealedDiff(boardState, false);
      hintTargetCell = null;

      if (data.step && data.step.cell) {
        selectedCellId = data.step.cell;
      }

      renderBoard(boardState, false);
      renderTrace(data.trace);

      if (data.done) {
        setSolverPill('SOLVED', 'solved');
        setBanner(
          'Case Closed! Automated Logic Agent solved the entire board with zero guessing!',
          'solved'
        );
      } else if (data.deadlock) {
        setSolverPill('DEADLOCK', 'deadlock');
        setBanner(data.message, 'warning');
      } else {
        setSolverPill(autoRunning ? 'RUNNING' : 'STEPPED', autoRunning ? 'running' : '');
        setBanner(data.message, 'accepted');
      }
      return data;
    } catch (_) {
      setBanner('Network error while stepping solver.', 'error');
      return null;
    }
  }

  function updateAutoButtonsVisual(running) {
    dom.btnAutoTop.textContent = running ? '■ Pause' : '⚡ Auto Solve';
    dom.btnAutoTop.classList.toggle('btn-danger-active', running);
    dom.btnAutoTop.classList.toggle('btn-primary', !running);

    dom.btnAutoSide.textContent = running ? '■ Pause Auto Solve' : '⚡ Start Auto Solve';
    dom.btnAutoSide.classList.toggle('btn-danger-active', running);
    dom.btnAutoSide.classList.toggle('btn-primary', !running);
  }

  function stopAutoSolve() {
    const wasRunning = autoRunning;
    autoRunning = false;
    setControlsDisabled(false);
    updateAutoButtonsVisual(false);
    if (wasRunning && boardState && !boardState.is_solved) {
      setSolverPill('PAUSED', '');
    }
  }

  // SOLVER MODE ACTION: Animated step-by-step Auto Solve
  async function autoSolveAnimated() {
    if (currentMode !== 'solver') return;
    if (autoRunning) {
      stopAutoSolve();
      setBanner('Auto-solve paused.', '', '⏸ PAUSED');
      return;
    }
    if (busy) return;

    autoRunning = true;
    setControlsDisabled(true);
    updateAutoButtonsVisual(true);
    setSolverPill('RUNNING', 'running');

    try {
      while (autoRunning && currentMode === 'solver') {
        const data = await autoSolveStep();
        if (!data || data.status !== 'ok' || data.done || data.deadlock) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, solverSpeedMs));
      }
    } finally {
      const done = boardState && boardState.is_solved;
      autoRunning = false;
      setControlsDisabled(false);
      updateAutoButtonsVisual(false);
      if (done) {
        setSolverPill('SOLVED', 'solved');
      }
    }
  }

  // SOLVER MODE ACTION: Instant solve via existing POST /api/auto endpoint
  async function solveInstantAll() {
    if (currentMode !== 'solver' || autoRunning || busy) return;
    busy = true;
    setControlsDisabled(true);
    setSolverPill('SOLVING...', 'running');
    try {
      const data = await apiJson('/api/auto', { method: 'POST' });
      if (data.status !== 'ok') {
        setBanner(data.message || 'Instant solve failed.', 'error');
        setSolverPill('READY', '');
        return;
      }
      boardState = data.board;
      syncRevealedDiff(boardState, false);
      if (Array.isArray(data.steps) && data.steps.length > 0) {
        selectedCellId = data.steps[data.steps.length - 1].cell;
      }
      renderBoard(boardState, false);
      renderTrace(data.trace);

      if (data.solved) {
        setSolverPill('SOLVED', 'solved');
        setBanner(data.message, 'solved');
      } else if (data.deadlock) {
        setSolverPill('DEADLOCK', 'deadlock');
        setBanner(data.message, 'warning');
      } else {
        setSolverPill('DONE', '');
        setBanner(data.message, 'accepted');
      }
    } catch (_) {
      setBanner('Network error while running instant solver.', 'error');
      setSolverPill('READY', '');
    } finally {
      busy = false;
      setControlsDisabled(false);
    }
  }

  // =========================================================================
  // KEYBOARD NAVIGATION & ACCESSIBILITY
  // =========================================================================
  function moveSelectionByArrow(key) {
    if (!boardState || !boardState.columns || !boardState.rows) return;
    const cols = boardState.columns;
    const rows = boardState.rows;

    let colIdx = 0;
    let rowIdx = 0;
    if (selectedCellId) {
      const currentCell = boardState.cells.find((c) => c.id === selectedCellId);
      if (currentCell) {
        colIdx = cols.indexOf(currentCell.col);
        rowIdx = rows.indexOf(currentCell.row);
      }
    } else {
      selectCell(`${cols[0]}${rows[0]}`);
      focusCellCard(`${cols[0]}${rows[0]}`);
      return;
    }

    if (key === 'ArrowRight') colIdx = Math.min(cols.length - 1, colIdx + 1);
    if (key === 'ArrowLeft') colIdx = Math.max(0, colIdx - 1);
    if (key === 'ArrowDown') rowIdx = Math.min(rows.length - 1, rowIdx + 1);
    if (key === 'ArrowUp') rowIdx = Math.max(0, rowIdx - 1);

    const nextId = `${cols[colIdx]}${rows[rowIdx]}`;
    selectCell(nextId);
    focusCellCard(nextId);
  }

  function focusCellCard(cellId) {
    const el = dom.gridContainer.querySelector(`.card-scene[data-cell-id="${cellId}"]`);
    if (el) el.focus();
  }

  function openManual() {
    if (dom.manualDialog && typeof dom.manualDialog.showModal === 'function') {
      dom.manualDialog.showModal();
    }
  }

  function closeManual() {
    if (dom.manualDialog && dom.manualDialog.open) {
      dom.manualDialog.close();
    }
  }

  function bindEvents() {
    // Mode Switcher
    dom.tabModeSolo.addEventListener('click', () => setMode('solo', true));
    dom.tabModeSolver.addEventListener('click', () => setMode('solver', true));

    // Theme Switcher
    dom.btnThemeToggle.addEventListener('click', toggleTheme);

    // Rules Manual Dialog
    dom.btnManual.addEventListener('click', openManual);
    dom.btnCloseManual.addEventListener('click', closeManual);
    dom.manualDialog.addEventListener('click', (evt) => {
      if (evt.target === dom.manualDialog) closeManual();
    });

    // Puzzle Form & Controls
    dom.puzzleSelect.addEventListener('change', updateLoadDirtyIndicator);
    dom.puzzleForm.addEventListener('submit', (evt) => {
      evt.preventDefault();
      loadSelectedPuzzle();
    });
    dom.btnRestart.addEventListener('click', restartPuzzle);
    dom.btnClearHighlight.addEventListener('click', clearHighlight);

    // Solo Controls
    dom.btnHint.addEventListener('click', requestHint);
    dom.btnVerdictCriminal.addEventListener('click', () => submitVerdict('CRIMINAL'));
    dom.btnVerdictInnocent.addEventListener('click', () => submitVerdict('INNOCENT'));

    // Solver Controls (Top bar + Sidebar Deck)
    const onStep = async () => {
      if (autoRunning || busy) return;
      busy = true;
      setControlsDisabled(true);
      try {
        await autoSolveStep();
      } finally {
        busy = false;
        setControlsDisabled(false);
      }
    };
    dom.btnStepTop.addEventListener('click', onStep);
    dom.btnStepSide.addEventListener('click', onStep);
    dom.btnAutoTop.addEventListener('click', autoSolveAnimated);
    dom.btnAutoSide.addEventListener('click', autoSolveAnimated);
    dom.btnInstantTop.addEventListener('click', solveInstantAll);
    dom.btnInstantSide.addEventListener('click', solveInstantAll);

    for (const pill of dom.speedPills) {
      pill.addEventListener('click', () => setPlaybackSpeed(pill.dataset.speed));
    }

    // Keyboard Shortcuts (mode-aware)
    document.addEventListener('keydown', (evt) => {
      if (dom.manualDialog.open) return;
      const tag = evt.target && evt.target.tagName;
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (evt.key === '?' || (evt.shiftKey && evt.key === '/')) {
        evt.preventDefault();
        openManual();
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(evt.key)) {
        evt.preventDefault();
        moveSelectionByArrow(evt.key);
        return;
      }

      const key = evt.key.toLowerCase();
      if (key === 'escape') {
        clearHighlight();
        selectedCellId = null;
        if (boardState) renderBoard(boardState, false);
        return;
      }

      if (currentMode === 'solo') {
        if (key === 'h') {
          evt.preventDefault();
          requestHint();
        } else if ((key === 'c' || key === 'i') && selectedCellId && boardState) {
          const cell = boardState.cells.find((c) => c.id === selectedCellId);
          if (cell && !cell.is_revealed) {
            evt.preventDefault();
            submitVerdict(key === 'c' ? 'CRIMINAL' : 'INNOCENT');
          }
        }
      } else if (currentMode === 'solver') {
        if (evt.code === 'Space' && tag !== 'BUTTON') {
          evt.preventDefault();
          if (autoRunning) {
            autoSolveAnimated();
          } else {
            onStep();
          }
        } else if (key === 'a') {
          evt.preventDefault();
          autoSolveAnimated();
        }
      }
    });
  }

  // =========================================================================
  // BOOTSTRAP
  // =========================================================================
  async function init() {
    // Restore saved theme & mode preferences
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'night' || savedTheme === 'paper') {
        applyTheme(savedTheme);
      } else {
        applyTheme('paper');
      }
      const savedMode = localStorage.getItem(MODE_STORAGE_KEY);
      setMode(savedMode === 'solver' ? 'solver' : 'solo', false);
    } catch (_) {
      applyTheme('paper');
      setMode('solo', false);
    }

    bindEvents();

    try {
      await loadPuzzleList();
      const stateData = await apiJson('/api/state');
      if (stateData.loaded && stateData.board) {
        boardState = stateData.board;
        loadedPuzzlePath = stateData.puzzle_path || dom.puzzleSelect.value;
        activeHighlightSource = stateData.highlight_source;
        if (stateData.puzzle_path) {
          dom.puzzleSelect.value = stateData.puzzle_path;
        }
        syncRevealedDiff(boardState, true);
        updateLoadDirtyIndicator();
        renderBoard(boardState, true);
        renderTrace(stateData.trace);
        setSolverPill(boardState.is_solved ? 'SOLVED' : 'READY', boardState.is_solved ? 'solved' : '');
        setBanner(
          currentMode === 'solo'
            ? 'Case restored. Click a suspect card to aim the viewfinder, or click any speech bubble to highlight clues.'
            : 'Case restored in Solver Watch mode. Use Step, Auto Solve, or Solve All to watch the Logic Agent.'
        );
      } else {
        await loadSelectedPuzzle();
      }
    } catch (_) {
      setBanner('Failed to connect to Griductive backend server.', 'error');
    }
  }

  init();
})();
