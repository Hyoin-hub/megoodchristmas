// Host / TV Display & Admin Controller

window.TEAM_TEMPLATES = [
  { id: 'team-1', name: '산타 팀', emoji: '🎅', color: '#ef4444', bg: 'bg-red-500/20', border: 'border-red-400' },
  { id: 'team-2', name: '루돌프 팀', emoji: '🦌', color: '#22c55e', bg: 'bg-green-500/20', border: 'border-green-400' },
  { id: 'team-3', name: '눈사람 팀', emoji: '⛄', color: '#38bdf8', bg: 'bg-sky-500/20', border: 'border-sky-400' },
  { id: 'team-4', name: '트리 팀', emoji: '🎄', color: '#10b981', bg: 'bg-emerald-500/20', border: 'border-emerald-400' },
  { id: 'team-5', name: '황금종 팀', emoji: '🔔', color: '#f59e0b', bg: 'bg-amber-500/20', border: 'border-amber-400' },
  { id: 'team-6', name: '별빛 팀', emoji: '⭐', color: '#a855f7', bg: 'bg-purple-500/20', border: 'border-purple-400' },
];

class HostController {
  constructor() {
    this.roomId = this.getOrCreateRoomId();
    this.teamCount = 3;
    this.teams = [];
    this.players = new Map(); // userId -> { userId, nickname, teamId, isSpectator, instrument, score, perfects, goods, misses, maxCombo, hits }
    this.jangdans = [...window.DEFAULT_JANGDANS];
    this.selectedJangdanId = this.jangdans[0].id;
    this.teamJangdans = {};
    this.difficulty = 'easy';
    this.turnOrder = []; // array of teamIds
    this.currentTurnIdx = -1;
    this.phase = 'LOBBY'; // 'LOBBY' | 'COUNTDOWN' | 'PLAYING' | 'TURN_END' | 'FINAL'
    this.playStartTime = 0;
    this.totalDurationMs = 0;
    this.metronomeTimer = null;
    this.raceTimer = null;
    this.countdownTimer = null;

    this.initTeams(3);
  }

  getOrCreateRoomId() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('room')) return params.get('room').toUpperCase();
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  initTeams(count) {
    this.teamCount = Math.max(2, Math.min(6, count));
    this.teams = window.TEAM_TEMPLATES.slice(0, this.teamCount).map((t) => ({
      ...t,
      avgScore: 0,
      totalScore: 0,
      activeCount: 0,
      finished: false,
    }));
    this.turnOrder = this.teams.map((t) => t.id);

    // Rebalance existing non-spectator players if team count changed in LOBBY
    if (this.phase === 'LOBBY') {
      const activePlayers = Array.from(this.players.values()).filter((p) => !p.isSpectator);
      activePlayers.forEach((p, idx) => {
        p.teamId = this.teams[idx % this.teamCount].id;
      });
    }
  }

  mount(container) {
    this.container = container;
    this.render();
    window.syncTransport.initHost(
      this.roomId,
      (msg, senderId) => this.handleClientMessage(msg, senderId),
      (status, text) => {
        const el = document.getElementById('host-conn-status');
        if (el) el.textContent = text;
      },
      () => this.broadcastState()
    );
  }

  getSelectedJangdan() {
    return this.jangdans.find((j) => j.id === this.selectedJangdanId) || this.jangdans[0];
  }

  getActiveJangdan() {
    if (this.currentTurnIdx >= 0 && this.turnOrder[this.currentTurnIdx]) {
      const tid = this.turnOrder[this.currentTurnIdx];
      if (this.teamJangdans[tid]) return this.teamJangdans[tid];
    }
    return this.getSelectedJangdan();
  }

  getSmallestTeamId() {
    const counts = {};
    this.teams.forEach((t) => (counts[t.id] = 0));
    this.players.forEach((p) => {
      if (!p.isSpectator && counts[p.teamId] !== undefined) {
        counts[p.teamId]++;
      }
    });
    let minTeam = this.teams[0].id;
    let minCount = Infinity;
    this.teams.forEach((t) => {
      if (counts[t.id] < minCount) {
        minCount = counts[t.id];
        minTeam = t.id;
      }
    });
    return minTeam;
  }

  handleClientMessage(msg, senderId) {
    if (!msg || !msg.type) return;

    if (msg.type === 'JOIN') {
      const existing = this.players.get(msg.userId);
      if (existing) {
        existing.nickname = msg.nickname || existing.nickname;
        existing.isSpectator = Boolean(msg.isSpectator);
        if (!existing.isSpectator && !this.teams.some((t) => t.id === existing.teamId)) {
          existing.teamId = this.getSmallestTeamId();
        }
      } else {
        const isSpec = Boolean(msg.isSpectator);
        this.players.set(msg.userId, {
          userId: msg.userId,
          nickname: msg.nickname || '회원',
          teamId: isSpec ? null : this.getSmallestTeamId(),
          isSpectator: isSpec,
          instrument: null,
          score: 0,
          perfects: 0,
          goods: 0,
          misses: 0,
          maxCombo: 0,
          hits: 0,
          cheerCount: 0,
        });
      }
      this.broadcastState();
      this.renderLobbyDynamic();
    } else if (msg.type === 'TOGGLE_SPECTATOR') {
      let p = this.players.get(msg.userId);
      const isSpec = Boolean(msg.isSpectator);
      if (!p) {
        p = {
          userId: msg.userId,
          nickname: msg.nickname || '회원',
          teamId: isSpec ? null : this.getSmallestTeamId(),
          isSpectator: isSpec,
          instrument: null,
          score: 0,
          perfects: 0,
          goods: 0,
          misses: 0,
          maxCombo: 0,
          hits: 0,
          cheerCount: 0,
        };
        this.players.set(msg.userId, p);
      } else {
        p.isSpectator = isSpec;
        if (!p.isSpectator && !this.teams.some((t) => t.id === p.teamId)) {
          p.teamId = this.getSmallestTeamId();
        }
      }
      this.broadcastState();
      this.renderLobbyDynamic();
    } else if (msg.type === 'SCORE_UPDATE') {
      const p = this.players.get(msg.userId);
      if (p && this.phase === 'PLAYING') {
        p.score = msg.score || 0;
        p.perfects = msg.perfects || 0;
        p.goods = msg.goods || 0;
        p.misses = msg.misses || 0;
        p.maxCombo = Math.max(p.maxCombo, msg.maxCombo || 0);
        p.hits = msg.hits || 0;
        this.recalcActiveTeamScore();
      }
    } else if (msg.type === 'CHEER') {
      const p = this.players.get(msg.userId);
      if (p) {
        p.cheerCount = (p.cheerCount || 0) + 1;
      }
      if (this.phase === 'PLAYING') {
        const myTeam = p && p.teamId ? this.teams.find((t) => t.id === p.teamId) : null;
        if (myTeam) {
          myTeam.cheerBonus = (myTeam.cheerBonus || 0) + 1;
          this.recalcTeamScore(myTeam.id);
          this.spawnCheerBubble(`${myTeam.emoji} ${msg.nickname}`, `${msg.text} (+1점)`);
        } else {
          this.spawnCheerBubble(msg.nickname, msg.text);
        }
      } else {
        this.spawnCheerBubble(msg.nickname, msg.text);
      }
    }
  }

  recalcActiveTeamScore() {
    const activeTeamId = this.turnOrder[this.currentTurnIdx];
    this.recalcTeamScore(activeTeamId);
  }

  recalcTeamScore(teamId) {
    const team = this.teams.find((t) => t.id === teamId);
    if (!team) return;

    const members = Array.from(this.players.values()).filter(
      (p) => !p.isSpectator && p.teamId === teamId
    );
    // Exclude 0-hit idle users so they don't drag down team average
    const activeMembers = members.filter((m) => m.hits > 0);
    const totalScore = activeMembers.reduce((sum, m) => sum + m.score, 0);
    team.totalScore = totalScore;
    team.activeCount = activeMembers.length;
    const baseAvg = activeMembers.length > 0 ? Math.round(totalScore / activeMembers.length) : 0;
    team.avgScore = baseAvg + (team.cheerBonus || 0);

    this.updateRaceTracksDOM();
  }

  assignRandomInstrumentsForTeam(teamId) {
    const members = Array.from(this.players.values()).filter(
      (p) => !p.isSpectator && p.teamId === teamId
    );
    if (members.length === 0) return;

    // Reset scores for this turn
    members.forEach((m) => {
      m.score = 0;
      m.perfects = 0;
      m.goods = 0;
      m.misses = 0;
      m.maxCombo = 0;
      m.hits = 0;
    });

    const basePool = ['kkwaenggwari', 'janggu', 'jing', 'buk'];
    const pool = [];

    if (members.length <= 4) {
      // Shuffle base 4 and pick
      const shuffled = [...basePool].sort(() => Math.random() - 0.5);
      for (let i = 0; i < members.length; i++) pool.push(shuffled[i]);
    } else {
      // 5+ members: guarantee 4 base instruments + extra 장구 for 5th+ members
      pool.push(...basePool);
      for (let i = 4; i < members.length; i++) {
        pool.push('janggu');
      }
      pool.sort(() => Math.random() - 0.5);
    }

    members.forEach((m, idx) => {
      m.instrument = pool[idx];
    });
  }

  shuffleTurnOrder() {
    this.turnOrder = [...this.turnOrder].sort(() => Math.random() - 0.5);
    this.render();
  }

  randomPickJangdan() {
    const idx = Math.floor(Math.random() * this.jangdans.length);
    this.selectedJangdanId = this.jangdans[idx].id;
    this.render();
  }

  startCompetition() {
    if (this.turnOrder.length === 0) return;
    window.pungmulAudio.init();
    this.teams.forEach((t) => {
      t.avgScore = 0;
      t.totalScore = 0;
      t.activeCount = 0;
      t.cheerBonus = 0;
      t.finished = false;
    });

    // Randomly assign a jangdan to each team (avoiding duplicates when enough jangdans exist)
    const shuffledJangdans = [...this.jangdans].sort(() => Math.random() - 0.5);
    this.teamJangdans = {};
    this.turnOrder.forEach((tid, idx) => {
      this.teamJangdans[tid] = shuffledJangdans[idx % shuffledJangdans.length];
    });

    this.startTeamTurn(0);
  }

  startTeamTurn(turnIdx) {
    this.clearTimers();
    this.currentTurnIdx = turnIdx;
    const activeTeamId = this.turnOrder[this.currentTurnIdx];
    this.assignRandomInstrumentsForTeam(activeTeamId);

    this.phase = 'COUNTDOWN';
    let countdown = 3;
    this.render();
    this.broadcastState({ countdown });

    this.countdownTimer = setInterval(() => {
      countdown--;
      if (countdown > 0) {
        const cdEl = document.getElementById('host-countdown-num');
        if (cdEl) cdEl.textContent = countdown;
        this.broadcastState({ countdown });
      } else {
        clearInterval(this.countdownTimer);
        this.beginPlayingTurn();
      }
    }, 1000);
  }

  beginPlayingTurn() {
    const jangdan = this.getActiveJangdan();
    const { sectionTimings, totalDurationMs } = window.buildNoteTimeline(
      jangdan,
      'kkwaenggwari',
      this.difficulty
    );

    this.phase = 'PLAYING';
    this.playStartTime = Date.now();
    this.totalDurationMs = totalDurationMs;
    this.render();
    this.broadcastState({
      jangdan,
      difficulty: this.difficulty,
      playStartTime: this.playStartTime,
      totalDurationMs,
    });

    // Schedule metronome clicks aligned to each garak section's BPM
    this.metronomeTimeouts = [];
    sectionTimings.forEach((sec) => {
      const totalSteps = sec.repeat * sec.stepCount;
      for (let s = 0; s < totalSteps; s++) {
        const delay = sec.startMs + s * sec.cellMs;
        const isAccent = s % sec.stepCount === 0 || s % 3 === 0;
        const tId = setTimeout(() => {
          if (this.phase === 'PLAYING') {
            window.pungmulAudio.playMetronome(isAccent);
          }
        }, delay);
        this.metronomeTimeouts.push(tId);
      }
    });

    this.raceTimer = setInterval(() => {
      const elapsed = Date.now() - this.playStartTime;
      const progressEl = document.getElementById('host-progress-bar');
      const timeLeftEl = document.getElementById('host-time-left');
      const garakEl = document.getElementById('host-current-garak');
      const remainSec = Math.max(0, Math.ceil((this.totalDurationMs - elapsed) / 1000));

      if (progressEl) {
        progressEl.style.width = `${Math.min(100, (elapsed / this.totalDurationMs) * 100)}%`;
      }
      if (timeLeftEl) {
        timeLeftEl.textContent = `${remainSec}초`;
      }
      if (garakEl) {
        const curSec = sectionTimings.find((s) => elapsed >= s.startMs - 500 && elapsed <= s.endMs);
        if (curSec) garakEl.textContent = `${curSec.garakName} (BPM ${curSec.bpm})`;
      }
      this.broadcastState({
        teams: this.teams,
        elapsed,
      });

      if (elapsed >= this.totalDurationMs) {
        this.finishCurrentTurn();
      }
    }, 250);
  }

  finishCurrentTurn() {
    this.clearTimers();
    const activeTeamId = this.turnOrder[this.currentTurnIdx];
    const team = this.teams.find((t) => t.id === activeTeamId);
    if (team) team.finished = true;
    this.recalcActiveTeamScore();

    this.phase = 'TURN_END';
    this.broadcastState();
    this.render();
  }

  showFinalResults() {
    this.clearTimers();
    this.phase = 'FINAL';
    this.broadcastState();
    this.render();
  }

  backToLobby() {
    this.clearTimers();
    this.phase = 'LOBBY';
    this.currentTurnIdx = -1;
    this.broadcastState();
    this.render();
  }

  clearTimers() {
    if (this.metronomeTimer) clearInterval(this.metronomeTimer);
    if (this.metronomeTimeouts) {
      this.metronomeTimeouts.forEach((id) => clearTimeout(id));
      this.metronomeTimeouts = [];
    }
    if (this.raceTimer) clearInterval(this.raceTimer);
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    this.metronomeTimer = null;
    this.raceTimer = null;
    this.countdownTimer = null;
  }

  broadcastState(extra = {}) {
    const playersObj = {};
    this.players.forEach((p, id) => {
      playersObj[id] = p;
    });
    window.syncTransport.broadcast({
      type: 'STATE_SYNC',
      phase: this.phase,
      teams: this.teams,
      turnOrder: this.turnOrder,
      currentTurnIdx: this.currentTurnIdx,
      activeTeamId: this.turnOrder[this.currentTurnIdx] || null,
      players: playersObj,
      jangdan: this.getActiveJangdan(),
      difficulty: this.difficulty,
      ...extra,
    });
  }

  spawnCheerBubble(nickname, text) {
    const layer = document.getElementById('cheer-overlay');
    if (!layer) return;
    const bubble = document.createElement('div');
    const leftPct = 15 + Math.random() * 70;
    bubble.className = 'animate-cheer absolute bottom-6 px-4 py-2 rounded-full bg-amber-400 text-slate-900 font-bold shadow-xl border-2 border-white text-lg whitespace-nowrap pointer-events-none';
    bubble.style.left = `${leftPct}%`;
    bubble.innerHTML = `<span class="text-xs opacity-80 mr-1">${this.escapeHtml(nickname)}</span> ${this.escapeHtml(text)}`;
    layer.appendChild(bubble);
    setTimeout(() => bubble.remove(), 2500);
  }

  escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[m]);
  }

  getJoinUrl() {
    const base = window.location.href.split('?')[0];
    return `${base}?room=${this.roomId}`;
  }

  render() {
    if (!this.container) return;
    if (this.phase === 'LOBBY') {
      this.renderLobby();
    } else if (this.phase === 'COUNTDOWN' || this.phase === 'PLAYING' || this.phase === 'TURN_END') {
      this.renderRaceScreen();
    } else if (this.phase === 'FINAL') {
      this.renderFinalScreen();
    }
  }

  renderLobby() {
    const joinUrl = this.getJoinUrl();
    const jangdan = this.getSelectedJangdan();

    this.container.innerHTML = `
      <div class="min-h-screen bg-gradient-to-b from-slate-900 via-red-950 to-slate-900 text-white p-6 relative z-10">
        <header class="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-white/15">
          <div>
            <div class="inline-block px-3 py-1 rounded-full bg-red-500/30 border border-red-400/50 text-red-200 text-sm font-bold mb-1">
              🎄 하늘다래 매굿 크리스마스
            </div>
            <h1 class="font-display text-3xl md:text-4xl text-amber-300 tracking-wide">
              다 함께 쿵짝쿵짝! 풍물 리듬 배틀
            </h1>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span id="host-conn-status" class="text-xs px-3 py-1.5 rounded-full bg-white/10 text-emerald-300">연결 준비 중...</span>
            <button id="btn-join-by-code" class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 text-sm font-bold shadow">
              🔑 방 코드로 참가
            </button>
            <button id="btn-test-player" class="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-bold border border-white/20">
              📱 새 탭에서 참가자 테스트
            </button>
          </div>
        </header>

        <div class="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
          <!-- Left: QR Code & Teams -->
          <div class="lg:col-span-5 bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/15 flex flex-col items-center">
            <h2 class="font-display text-2xl text-white mb-2">QR코드로 바로 입장하세요!</h2>
            <p class="text-sm text-slate-300 mb-4">닉네임만 입력하면 팀이 자동으로 배정됩니다</p>
            <div id="qr-box" class="bg-white p-4 rounded-2xl shadow-2xl mb-3"></div>
            <div class="text-center mb-4">
              <div class="text-xs text-slate-300">방 코드: <span class="font-bold text-amber-300 text-lg tracking-widest">${this.roomId}</span></div>
              <div class="text-[11px] text-slate-400 break-all max-w-xs mt-1">${joinUrl}</div>
            </div>

            <div class="w-full mt-2">
              <div class="flex items-center justify-between mb-2">
                <span class="font-bold text-sm text-amber-200">실시간 자동 팀 배분 현황</span>
                <span id="total-player-badge" class="text-xs px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-300 font-bold">총 0명</span>
              </div>
              <div id="lobby-team-cards" class="grid grid-cols-2 gap-2.5"></div>
            </div>
          </div>

          <!-- Right: Admin Settings, Excel Upload, On-site Draw -->
          <div class="lg:col-span-7 flex flex-col gap-5">
            <!-- 1. Team Count & Excel Jangdan -->
            <div class="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/15">
              <h3 class="font-display text-xl text-amber-300 mb-4">⚙️ 1. 팀 수 및 장단(정간보 엑셀) 설정</h3>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label class="block text-xs text-slate-300 mb-1.5 font-bold">팀 수 설정 (2~6팀)</label>
                  <div class="flex gap-2">
                    ${[2, 3, 4, 5, 6].map((n) => `
                      <button data-team-count="${n}" class="btn-team-count flex-1 py-2.5 rounded-xl font-bold border transition ${
                        this.teamCount === n
                          ? 'bg-amber-400 text-slate-900 border-amber-300'
                          : 'bg-white/5 text-white border-white/20 hover:bg-white/15'
                      }">${n}팀</button>
                    `).join('')}
                  </div>
                </div>
                <div>
                  <label class="block text-xs text-slate-300 mb-1.5 font-bold">난이도 모드 (4~50대 배려)</label>
                  <div class="flex gap-2">
                    <button data-diff="easy" class="btn-diff flex-1 py-2.5 rounded-xl font-bold border ${
                      this.difficulty === 'easy' ? 'bg-emerald-400 text-slate-900 border-emerald-300' : 'bg-white/5 border-white/20'
                    }">기본 (쉬움)</button>
                    <button data-diff="normal" class="btn-diff flex-1 py-2.5 rounded-xl font-bold border ${
                      this.difficulty === 'normal' ? 'bg-rose-400 text-slate-900 border-rose-300' : 'bg-white/5 border-white/20'
                    }">원본 (잔가락)</button>
                  </div>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-3 pt-3 border-t border-white/10">
                <button id="btn-download-template" class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-bold flex items-center gap-2">
                  📥 정간보 엑셀 양식 다운로드
                </button>
                <label class="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-sm font-bold cursor-pointer flex items-center gap-2">
                  📤 정간보 엑셀 업로드 (.xlsx)
                  <input id="input-excel-upload" type="file" accept=".xlsx,.xls,.csv" class="hidden" />
                </label>
                <span id="excel-upload-msg" class="text-xs text-emerald-300"></span>
              </div>
            </div>

            <!-- 2. On-site Draw: Jangdan & Turn Order -->
            <div class="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/15">
              <div class="flex items-center justify-between mb-4">
                <h3 class="font-display text-xl text-amber-300">🎲 2. 현장 뽑기 결과 입력 (장단 & 순서)</h3>
              </div>

              <div class="mb-4">
                <div class="flex items-center justify-between mb-1.5">
                  <label class="text-xs text-slate-300 font-bold">등록된 장단 목록 (양식 다운로드/미리보기용 · 시작 시 팀별 랜덤 배정)</label>
                  <button id="btn-random-jangdan" class="text-xs px-2.5 py-1 rounded-lg bg-amber-400/20 text-amber-300 hover:bg-amber-400/30 font-bold">
                    🎲 장단 랜덤 뽑기
                  </button>
                </div>
                <select id="select-jangdan" class="w-full p-3 rounded-xl bg-slate-800 border border-white/20 text-white font-bold">
                  ${this.jangdans.map((j) => `
                    <option value="${j.id}" ${j.id === this.selectedJangdanId ? 'selected' : ''}>
                      ${this.escapeHtml(j.title)}
                    </option>
                  `).join('')}
                </select>
              </div>

              <div class="mb-5">
                <div class="flex items-center justify-between mb-2">
                  <label class="text-xs text-slate-300 font-bold">연주할 팀 순서 (클릭해서 순서 맞바꾸기 가능)</label>
                  <button id="btn-shuffle-order" class="text-xs px-2.5 py-1 rounded-lg bg-amber-400/20 text-amber-300 hover:bg-amber-400/30 font-bold">
                    🎲 순서 랜덤 뽑기
                  </button>
                </div>
                <div id="turn-order-list" class="flex flex-wrap gap-2">
                  ${this.turnOrder.map((tid, idx) => {
                    const t = this.teams.find((x) => x.id === tid);
                    if (!t) return '';
                    return `
                      <button data-swap-idx="${idx}" class="btn-swap-order px-4 py-2.5 rounded-xl bg-slate-800/90 border-2 ${t.border} flex items-center gap-2 font-bold hover:scale-105 transition">
                        <span class="w-6 h-6 rounded-full bg-amber-400 text-slate-900 text-xs flex items-center justify-center font-black">${idx + 1}</span>
                        <span>${t.emoji} ${t.name}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
                <p class="text-[11px] text-slate-400 mt-1.5">※ 두 팀을 차례로 클릭하면 연주 순서를 맞바꿀 수 있습니다.</p>
              </div>

              <button id="btn-start-game" class="w-full py-4 rounded-2xl bg-gradient-to-r from-red-500 via-amber-500 to-green-500 hover:brightness-110 text-white font-display text-2xl shadow-xl transition transform active:scale-98">
                🥁 첫 번째 팀 합주 시작! (장단 · 악기 랜덤 배정)
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Render QR Code
    const qrBox = document.getElementById('qr-box');
    if (qrBox && typeof QRCode !== 'undefined') {
      qrBox.innerHTML = '';
      new QRCode(qrBox, {
        text: joinUrl,
        width: 170,
        height: 170,
        colorDark: '#0f172a',
        colorLight: '#ffffff',
      });
    }

    this.renderLobbyDynamic();
    this.bindLobbyEvents();
  }

  renderLobbyDynamic() {
    const cardsEl = document.getElementById('lobby-team-cards');
    const totalEl = document.getElementById('total-player-badge');
    if (!cardsEl) return;

    const allPlayers = Array.from(this.players.values());
    const specCount = allPlayers.filter((p) => p.isSpectator).length;
    if (totalEl) {
      totalEl.textContent = `참가 ${allPlayers.length - specCount}명 · 관전 ${specCount}명`;
    }

    cardsEl.innerHTML = this.teams.map((t) => {
      const members = allPlayers.filter((p) => !p.isSpectator && p.teamId === t.id);
      return `
        <div class="p-3 rounded-2xl ${t.bg} border ${t.border}">
          <div class="flex items-center justify-between mb-1">
            <span class="font-bold text-sm">${t.emoji} ${t.name}</span>
            <span class="text-xs font-black px-2 py-0.5 rounded-full bg-black/30">${members.length}명</span>
          </div>
          <div class="text-xs text-slate-200 truncate">
            ${members.length > 0 ? members.map((m) => this.escapeHtml(m.nickname)).join(', ') : '대기 중...'}
          </div>
        </div>
      `;
    }).join('');
  }

  bindLobbyEvents() {
    document.getElementById('btn-join-by-code')?.addEventListener('click', () => {
      window.location.href = window.location.pathname;
    });

    document.getElementById('btn-test-player')?.addEventListener('click', () => {
      window.open(this.getJoinUrl(), '_blank');
    });

    document.querySelectorAll('.btn-team-count').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.initTeams(parseInt(btn.dataset.teamCount, 10));
        this.broadcastState();
        this.render();
      });
    });

    document.querySelectorAll('.btn-diff').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.difficulty = btn.dataset.diff;
        this.render();
      });
    });

    document.getElementById('btn-download-template')?.addEventListener('click', () => {
      window.downloadJangdanTemplate(this.getSelectedJangdan());
    });

    document.getElementById('input-excel-upload')?.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const buf = await file.arrayBuffer();
        const parsed = window.parseJangdanExcel(buf, file.name);
        this.jangdans = [...parsed, ...window.DEFAULT_JANGDANS];
        this.selectedJangdanId = parsed[0].id;
        this.render();
        const msgEl = document.getElementById('excel-upload-msg');
        if (msgEl) msgEl.textContent = `✅ "${parsed[0].title}" 등 ${parsed.length}개 장단 등록 완료!`;
      } catch (err) {
        alert(`엑셀 오류: ${err.message}`);
      }
    });

    document.getElementById('select-jangdan')?.addEventListener('change', (e) => {
      this.selectedJangdanId = e.target.value;
    });

    document.getElementById('btn-random-jangdan')?.addEventListener('click', () => {
      this.randomPickJangdan();
    });

    document.getElementById('btn-shuffle-order')?.addEventListener('click', () => {
      this.shuffleTurnOrder();
    });

    let swapFirstIdx = null;
    document.querySelectorAll('.btn-swap-order').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.swapIdx, 10);
        if (swapFirstIdx === null) {
          swapFirstIdx = idx;
          btn.classList.add('ring-4', 'ring-amber-300');
        } else {
          if (swapFirstIdx !== idx) {
            const tmp = this.turnOrder[swapFirstIdx];
            this.turnOrder[swapFirstIdx] = this.turnOrder[idx];
            this.turnOrder[idx] = tmp;
          }
          swapFirstIdx = null;
          this.render();
        }
      });
    });

    document.getElementById('btn-start-game')?.addEventListener('click', () => {
      this.startCompetition();
    });
  }

  renderRaceScreen() {
    const activeTeamId = this.turnOrder[this.currentTurnIdx];
    const activeTeam = this.teams.find((t) => t.id === activeTeamId);
    const jangdan = this.getActiveJangdan();
    const isLastTurn = this.currentTurnIdx >= this.turnOrder.length - 1;

    const activeMembers = Array.from(this.players.values()).filter(
      (p) => !p.isSpectator && p.teamId === activeTeamId
    );

    this.container.innerHTML = `
      <div class="min-h-screen bg-gradient-to-b from-slate-950 via-red-950 to-slate-950 text-white p-6 relative z-10 overflow-hidden">
        <!-- Floating Cheer Layer -->
        <div id="cheer-overlay" class="fixed inset-0 pointer-events-none z-50 overflow-hidden"></div>

        <div class="max-w-7xl mx-auto">
          <!-- Top Bar -->
          <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <span class="text-sm font-bold text-amber-300">🎵 거리: ${this.escapeHtml(jangdan.title)} · <span id="host-current-garak" class="text-emerald-300">준비 중</span></span>
              <h1 class="font-display text-3xl md:text-4xl mt-1">
                ${activeTeam ? `${activeTeam.emoji} ${activeTeam.name} 연주 차례!` : ''}
                <span class="text-lg text-slate-300 ml-2">(${this.currentTurnIdx + 1} / ${this.turnOrder.length}팀)</span>
              </h1>
            </div>
            <div class="flex items-center gap-3">
              ${this.phase === 'PLAYING' ? `
                <div class="px-5 py-2 rounded-2xl bg-red-600 font-display text-2xl shadow-lg">
                  ⏱️ <span id="host-time-left">--</span>
                </div>
              ` : ''}
              <button id="btn-back-lobby" class="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-bold">
                로비로 돌아가기
              </button>
            </div>
          </div>

          <!-- Progress Bar -->
          <div class="w-full h-3 bg-white/10 rounded-full overflow-hidden mb-6">
            <div id="host-progress-bar" class="h-full bg-gradient-to-r from-amber-400 to-red-500 transition-all duration-200" style="width: 0%"></div>
          </div>

          <!-- Sled Race Tracks -->
          <div class="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/15 mb-6 space-y-4">
            <div class="flex items-center justify-between text-xs text-slate-300 font-bold mb-1">
              <span>🏁 출발선</span>
              <span>🎄 팀 평균 점수 기반 루돌프 썰매 레이스</span>
              <span>🎁 결승선</span>
            </div>
            ${this.teams.map((t) => {
              const isActive = t.id === activeTeamId;
              return `
                <div class="p-3 rounded-2xl ${isActive ? 'bg-amber-400/20 border-2 border-amber-400 active-team-glow' : 'bg-black/25 border border-white/10'}">
                  <div class="flex items-center justify-between mb-2">
                    <div class="flex items-center gap-2 font-bold">
                      <span class="text-xl">${t.emoji}</span>
                      <span>${t.name}</span>
                      ${isActive ? '<span class="px-2 py-0.5 rounded-full bg-amber-400 text-slate-900 text-xs font-black">연주 중</span>' : '<span class="px-2 py-0.5 rounded-full bg-white/10 text-slate-300 text-xs">관전/응원</span>'}
                    </div>
                    <div id="track-score-${t.id}" class="font-display text-xl text-amber-300">${t.avgScore}점</div>
                  </div>
                  <div class="relative h-10 bg-slate-900/70 rounded-full overflow-hidden border border-white/10 flex items-center px-3">
                    <div id="track-sled-${t.id}" class="sled-track-item absolute text-2xl" style="left: 2%;">
                      🛷${t.emoji}
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <!-- Countdown / Turn End / Active Roster -->
          ${this.phase === 'COUNTDOWN' ? `
            <div class="bg-black/60 backdrop-blur-md rounded-3xl p-8 text-center border-2 border-amber-400">
              <div class="text-2xl text-emerald-300 font-display mb-1">🎲 배정된 장단: ${this.escapeHtml(jangdan.title)}</div>
              <div class="text-lg text-amber-300 font-bold mb-2">악기 랜덤 배정 완료! 곧 시작합니다</div>
              <div id="host-countdown-num" class="font-display text-7xl text-white">3</div>
            </div>
          ` : this.phase === 'TURN_END' ? `
            <div class="bg-emerald-950/80 backdrop-blur-md rounded-3xl p-8 text-center border-2 border-emerald-400">
              <h2 class="font-display text-3xl text-emerald-300 mb-2">
                ${activeTeam.emoji} ${activeTeam.name} 연주 완료! (평균 ${activeTeam.avgScore}점)
              </h2>
              <p class="text-slate-200 mb-6">다른 팀들의 박수와 환호가 이어집니다! 👏</p>
              ${!isLastTurn ? `
                <button id="btn-next-turn" class="px-8 py-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-display text-2xl shadow-xl">
                  ➡️ 다음 팀 연주 시작!
                </button>
              ` : `
                <button id="btn-show-final" class="px-8 py-4 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-500 text-white font-display text-2xl shadow-xl">
                  🏆 최종 순위 및 MVP 발표!
                </button>
              `}
            </div>
          ` : `
            <div class="bg-white/5 rounded-2xl p-4 border border-white/10">
              <div class="text-xs text-slate-300 font-bold mb-2">현재 연주 팀 악기 편성 (${activeMembers.length}명)</div>
              <div class="flex flex-wrap gap-2">
                ${activeMembers.map((m) => {
                  const inst = window.INSTRUMENT_META[m.instrument] || { emoji: '🥁', name: '미배정' };
                  return `<span class="px-3 py-1.5 rounded-xl bg-white/10 text-sm font-bold">${inst.emoji} ${this.escapeHtml(m.nickname)} (${inst.name})</span>`;
                }).join('')}
              </div>
            </div>
          `}
        </div>
      </div>
    `;

    this.updateRaceTracksDOM();

    document.getElementById('btn-back-lobby')?.addEventListener('click', () => this.backToLobby());
    document.getElementById('btn-next-turn')?.addEventListener('click', () => this.startTeamTurn(this.currentTurnIdx + 1));
    document.getElementById('btn-show-final')?.addEventListener('click', () => this.showFinalResults());
  }

  updateRaceTracksDOM() {
    const maxRef = Math.max(1500, ...this.teams.map((t) => t.avgScore * 1.15));
    this.teams.forEach((t) => {
      const scoreEl = document.getElementById(`track-score-${t.id}`);
      const sledEl = document.getElementById(`track-sled-${t.id}`);
      if (scoreEl) scoreEl.textContent = `${t.avgScore}점`;
      if (sledEl) {
        const pct = Math.min(88, Math.max(2, (t.avgScore / maxRef) * 88));
        sledEl.style.left = `${pct}%`;
      }
    });
  }

  renderFinalScreen() {
    const sortedTeams = [...this.teams].sort((a, b) => b.avgScore - a.avgScore);
    const allPlayers = Array.from(this.players.values()).filter((p) => !p.isSpectator && p.hits > 0);
    const allParticipants = Array.from(this.players.values());

    let accuracyMvp = null;
    let bestAcc = -1;
    let comboMvp = null;
    let bestCombo = -1;
    let cheerMvp = null;
    let bestCheer = 0;

    allPlayers.forEach((p) => {
      const total = p.perfects + p.goods + p.misses;
      const acc = total > 0 ? Math.round(((p.perfects + p.goods * 0.6) / total) * 100) : 0;
      if (acc > bestAcc) {
        bestAcc = acc;
        accuracyMvp = { ...p, acc };
      }
      if (p.maxCombo > bestCombo) {
        bestCombo = p.maxCombo;
        comboMvp = p;
      }
    });

    allParticipants.forEach((p) => {
      if ((p.cheerCount || 0) > bestCheer) {
        bestCheer = p.cheerCount;
        cheerMvp = p;
      }
    });

    this.container.innerHTML = `
      <div class="min-h-screen bg-gradient-to-b from-slate-950 via-red-950 to-slate-950 text-white p-6 relative z-10 flex items-center justify-center">
        <div class="max-w-4xl w-full bg-white/10 backdrop-blur-md rounded-3xl p-8 border-2 border-amber-400/60 text-center">
          <div class="text-5xl mb-3">🏆</div>
          <h1 class="font-display text-4xl text-amber-300 mb-6">최종 합주 경연 결과!</h1>

          <div class="space-y-3 mb-8 text-left">
            ${sortedTeams.map((t, idx) => `
              <div class="p-4 rounded-2xl flex items-center justify-between ${
                idx === 0 ? 'bg-amber-400/25 border-2 border-amber-400' : 'bg-white/10 border border-white/15'
              }">
                <div class="flex items-center gap-3">
                  <span class="font-display text-2xl w-8 text-center">${idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}위`}</span>
                  <span class="text-2xl">${t.emoji}</span>
                  <span class="font-bold text-xl">${t.name}</span>
                </div>
                <div class="font-display text-2xl text-amber-300">${t.avgScore}점</div>
              </div>
            `).join('')}
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div class="p-5 rounded-2xl bg-emerald-500/20 border border-emerald-400/50">
              <div class="text-sm text-emerald-300 font-bold mb-1">🎯 박자왕 (최고 정확도)</div>
              <div class="font-display text-2xl">
                ${accuracyMvp ? `${this.escapeHtml(accuracyMvp.nickname)} (${accuracyMvp.acc}%)` : '기록 없음'}
              </div>
            </div>
            <div class="p-5 rounded-2xl bg-rose-500/20 border border-rose-400/50">
              <div class="text-sm text-rose-300 font-bold mb-1">🔥 콤보왕 (최다 연속 성공)</div>
              <div class="font-display text-2xl">
                ${comboMvp ? `${this.escapeHtml(comboMvp.nickname)} (${comboMvp.maxCombo} 콤보)` : '기록 없음'}
              </div>
            </div>
            <div class="p-5 rounded-2xl bg-sky-500/20 border border-sky-400/50">
              <div class="text-sm text-sky-300 font-bold mb-1">📣 응원왕 (최다 응원)</div>
              <div class="font-display text-2xl">
                ${cheerMvp ? `${this.escapeHtml(cheerMvp.nickname)} (${cheerMvp.cheerCount}회)` : '기록 없음'}
              </div>
            </div>
          </div>

          <button id="btn-final-lobby" class="px-8 py-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-display text-2xl">
            🔄 새 라운드 준비하기 (로비로)
          </button>
        </div>
      </div>
    `;

    document.getElementById('btn-final-lobby')?.addEventListener('click', () => this.backToLobby());
  }
}

window.HostController = HostController;
