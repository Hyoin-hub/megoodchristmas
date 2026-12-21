// Mobile Player & Spectator Controller (with Scrolling Rhythm Note Highway)

class PlayerController {
  constructor(roomId) {
    this.roomId = (roomId || '').trim().toUpperCase();
    this.editingRoom = !this.roomId;
    this.userId = this.getOrCreateUserId();
    this.nickname = localStorage.getItem('pungmul_nickname') || '';
    this.joined = false;
    this.isSpectator = false;
    this.connStatus = this.roomId ? '연결 중...' : '방 코드를 입력하세요';
    this.connState = this.roomId ? 'connecting' : 'idle';

    this.state = {
      phase: 'LOBBY',
      teams: [],
      activeTeamId: null,
      players: {},
      jangdan: null,
      difficulty: 'easy',
      countdown: 3,
      playStartTime: 0,
      totalDurationMs: 0,
    };

    // Rhythm game state
    this.notes = [];
    this.sectionTimings = [];
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.perfects = 0;
    this.goods = 0;
    this.misses = 0;
    this.hits = 0;
    this.rafId = null;
    this.scoreSyncTimer = null;
    this.lastTapTime = { single: 0, gaeng: 0, ji: 0, gung: 0, tta: 0 };
    this.lastCheerTime = 0;
    this.myCheerCount = 0;
    this.wakeLock = null;
    this.gameInitializedForTurn = null;
    this.noteElements = new Map();
  }

  getOrCreateUserId() {
    let id = localStorage.getItem('pungmul_user_id');
    if (!id) {
      id = 'u-' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem('pungmul_user_id', id);
    }
    return id;
  }

  mount(container) {
    this.container = container;
    if (this.roomId) {
      this.connectToRoom(this.roomId);
    }
    this.render();
  }

  connectToRoom(roomId) {
    const cleanCode = (roomId || '').trim().toUpperCase();
    if (!cleanCode) return;
    this.roomId = cleanCode;
    this.connState = 'connecting';
    this.connStatus = '방 연결 중...';

    window.syncTransport.initClient(
      this.roomId,
      this.userId,
      (msg) => this.handleHostMessage(msg),
      (status, text) => {
        this.connState = status;
        this.connStatus = text;
        const el = document.getElementById('player-conn-status');
        if (el) {
          el.textContent = text;
          el.className = status === 'error'
            ? 'text-rose-300 font-bold'
            : status === 'connected'
              ? 'text-emerald-300 font-bold'
              : 'text-amber-300';
        }
        const waitEl = document.getElementById('waiting-conn-status');
        if (waitEl) waitEl.textContent = text;

        // If user already clicked Join while WebRTC was still connecting, ensure JOIN is sent
        if (status === 'connected' && this.joined && !this.getMe()) {
          window.syncTransport.sendToHost({
            type: 'JOIN',
            userId: this.userId,
            nickname: this.nickname,
            isSpectator: this.isSpectator,
          });
        }
      }
    );
  }

  async requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !this.wakeLock) {
        this.wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch (e) {}
  }

  getMe() {
    return (this.state.players && this.state.players[this.userId]) || null;
  }

  handleHostMessage(msg) {
    if (!msg || msg.type !== 'STATE_SYNC') return;
    const prevPhase = this.state.phase;
    const prevTurn = this.state.currentTurnIdx;
    this.state = { ...this.state, ...msg };

    if (!this.joined) return;

    const me = this.getMe();
    const isMyTurn = me && !me.isSpectator && me.teamId === this.state.activeTeamId;

    if (this.state.phase === 'PLAYING' && isMyTurn) {
      const turnKey = `${this.state.currentTurnIdx}-${this.state.playStartTime}`;
      if (this.gameInitializedForTurn !== turnKey) {
        this.gameInitializedForTurn = turnKey;
        this.startRhythmPlay(me.instrument);
        return;
      }
      const team = this.state.teams.find((t) => t.id === me.teamId);
      const teamScoreEl = document.getElementById('player-team-avg');
      if (team && teamScoreEl) teamScoreEl.textContent = `${team.avgScore}점`;
      return;
    }

    if (this.state.phase !== 'PLAYING') {
      this.stopRhythmPlay();
    }

    if (
      this.state.phase === 'PLAYING' &&
      !isMyTurn &&
      prevPhase === 'PLAYING' &&
      prevTurn === this.state.currentTurnIdx
    ) {
      this.updateSpectatorTracksDOM();
      return;
    }

    this.render();
  }

  joinGame(asSpectator = false) {
    const roomInput = document.getElementById('input-room-code');
    const enteredRoom = roomInput ? roomInput.value.trim().toUpperCase() : this.roomId;
    if (!enteredRoom) {
      if (roomInput) {
        roomInput.focus();
        roomInput.classList.add('border-rose-400');
      }
      const errEl = document.getElementById('join-error-msg');
      if (errEl) errEl.textContent = '방 코드 4자리를 입력해주세요!';
      return;
    }

    if (enteredRoom !== this.roomId || !window.syncTransport.peer) {
      this.connectToRoom(enteredRoom);
    }

    const input = document.getElementById('input-nickname');
    const nick = (input ? input.value.trim() : this.nickname) || `회원${Math.floor(10 + Math.random() * 89)}`;
    this.nickname = nick;
    this.isSpectator = asSpectator;
    localStorage.setItem('pungmul_nickname', nick);

    window.pungmulAudio.init();
    this.requestWakeLock();
    this.joined = true;

    window.syncTransport.sendToHost({
      type: 'JOIN',
      userId: this.userId,
      nickname: this.nickname,
      isSpectator: this.isSpectator,
    });
    this.render();
  }

  toggleSpectator(asSpectator) {
    this.isSpectator = asSpectator;
    const me = this.getMe();
    if (me) {
      me.isSpectator = asSpectator;
    }
    window.syncTransport.sendToHost({
      type: me ? 'TOGGLE_SPECTATOR' : 'JOIN',
      userId: this.userId,
      nickname: this.nickname,
      isSpectator: asSpectator,
    });
    this.render();
  }

  startRhythmPlay(instrument) {
    this.stopRhythmPlay();
    const { notes, sectionTimings, totalDurationMs } = window.buildNoteTimeline(
      this.state.jangdan,
      instrument,
      this.state.difficulty
    );
    this.notes = notes;
    this.sectionTimings = sectionTimings;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.perfects = 0;
    this.goods = 0;
    this.misses = 0;
    this.hits = 0;
    this.noteElements.clear();
    this.localStartTime = performance.now();
    this.totalDurationMs = totalDurationMs;

    this.renderPlayScreen(instrument);

    this.scoreSyncTimer = setInterval(() => {
      window.syncTransport.sendToHost({
        type: 'SCORE_UPDATE',
        userId: this.userId,
        score: this.score,
        perfects: this.perfects,
        goods: this.goods,
        misses: this.misses,
        maxCombo: this.maxCombo,
        hits: this.hits,
      });
    }, 400);

    const loop = () => {
      const elapsed = performance.now() - this.localStartTime;
      this.updateHighway(elapsed, instrument);
      if (elapsed < this.totalDurationMs && this.state.phase === 'PLAYING') {
        this.rafId = requestAnimationFrame(loop);
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stopRhythmPlay() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.scoreSyncTimer) {
      clearInterval(this.scoreSyncTimer);
      this.scoreSyncTimer = null;
    }
    this.noteElements.clear();
  }

  handleTap(lane, instrument) {
    const now = performance.now();
    if (now - (this.lastTapTime[lane] || 0) < 85) return;
    this.lastTapTime[lane] = now;

    window.pungmulAudio.playInstrument(instrument, lane);
    this.animateButton(lane);

    const elapsed = now - this.localStartTime;
    let bestNote = null;
    let bestDiff = Infinity;

    for (const n of this.notes) {
      if (n.hit) continue;
      if (instrument === 'janggu') {
        if (n.lane !== lane && n.lane !== 'both') continue;
      } else if (instrument === 'kkwaenggwari') {
        if (n.lane !== lane) continue;
      }
      const diff = Math.abs(elapsed - n.timeMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestNote = n;
      }
    }

    if (bestNote && bestDiff <= 250) {
      if (instrument === 'janggu' && bestNote.lane === 'both') {
        const otherLane = lane === 'gung' ? 'tta' : 'gung';
        const otherTappedRecently = Math.abs(now - (this.lastTapTime[otherLane] || 0)) <= 170;
        if (!bestNote.partialHit && !otherTappedRecently) {
          bestNote.partialHit = true;
          this.registerHit('good', lane, '덩(한손) +60');
          return;
        }
        this.removeNoteEl(bestNote.id);
        bestNote.hit = true;
        if (bestDiff <= 135) {
          this.registerHit('perfect', lane, '얼쑤! 덩 +100');
        } else {
          this.registerHit('good', lane, '좋다! 덩 +60');
        }
        return;
      }

      this.removeNoteEl(bestNote.id);
      bestNote.hit = true;
      if (bestDiff <= 135) {
        this.registerHit('perfect', lane, '얼쑤! +100');
      } else {
        this.registerHit('good', lane, '좋다! +60');
      }
    } else {
      this.registerHit('miss', lane, '아차!');
    }
  }

  removeNoteEl(noteId) {
    const el = this.noteElements.get(noteId);
    if (el) {
      el.remove();
      this.noteElements.delete(noteId);
    }
  }

  registerHit(type, lane, label) {
    this.hits++;
    if (type === 'perfect') {
      this.perfects++;
      this.combo++;
      const mult = this.combo >= 10 ? 1.2 : 1;
      this.score += Math.round(100 * mult);
    } else if (type === 'good') {
      this.goods++;
      this.combo++;
      const mult = this.combo >= 10 ? 1.2 : 1;
      this.score += Math.round(60 * mult);
    } else {
      this.misses++;
      this.combo = 0;
    }
    this.maxCombo = Math.max(this.maxCombo, this.combo);

    const scoreEl = document.getElementById('player-my-score');
    const comboEl = document.getElementById('player-my-combo');
    if (scoreEl) scoreEl.textContent = `${this.score}점`;
    if (comboEl) comboEl.textContent = `${this.combo} 콤보`;

    this.showJudgePopup(type, lane, label);
  }

  animateButton(lane) {
    const btn = document.getElementById(`btn-hit-${lane}`);
    if (!btn) return;
    btn.classList.remove('animate-hit');
    void btn.offsetWidth;
    btn.classList.add('animate-hit');
  }

  showJudgePopup(type, lane, label) {
    const zone = document.getElementById('judge-overlay');
    if (!zone) return;

    const pop = document.createElement('div');
    const colorClass =
      type === 'perfect' ? 'text-amber-300' : type === 'good' ? 'text-emerald-300' : 'text-rose-400';
    pop.className = `animate-judge font-display text-3xl ${colorClass} drop-shadow-lg pointer-events-none`;
    pop.textContent = label;
    zone.innerHTML = '';
    zone.appendChild(pop);
  }

  // Update scrolling notes on the highway above the hit buttons
  updateHighway(elapsed, instrument) {
    const highway = document.getElementById('note-highway');
    if (!highway) return;

    const garakEl = document.getElementById('player-current-garak');
    if (garakEl && this.sectionTimings.length > 0) {
      const curSec = this.sectionTimings.find((s) => elapsed >= s.startMs - 500 && elapsed <= s.endMs);
      if (curSec) garakEl.textContent = `🎵 ${curSec.garakName}`;
    }

    const lookAhead = 1650; // ms from top to hit line
    const highwayH = highway.clientHeight || 260;
    const hitLineY = highwayH - 28; // hit line near bottom of highway

    for (const n of this.notes) {
      if (n.hit) {
        this.removeNoteEl(n.id);
        continue;
      }

      // Missed note past window
      if (elapsed - n.timeMs > 260) {
        n.hit = true;
        this.misses++;
        this.combo = 0;
        const comboEl = document.getElementById('player-my-combo');
        if (comboEl) comboEl.textContent = '0 콤보';
        this.removeNoteEl(n.id);
        continue;
      }

      const timeUntil = n.timeMs - elapsed;
      if (timeUntil <= lookAhead && timeUntil >= -240) {
        let el = this.noteElements.get(n.id);
        if (!el) {
          el = this.createNoteElement(n, instrument);
          highway.appendChild(el);
          this.noteElements.set(n.id, el);
        }
        const progress = (lookAhead - timeUntil) / lookAhead; // 0 at top, 1 at hitLineY
        const y = progress * hitLineY - 18;
        el.style.transform = `translateY(${y.toFixed(1)}px)`;
      }
    }
  }

  createNoteElement(note, instrument) {
    const el = document.createElement('div');
    const isTwoLane = instrument === 'kkwaenggwari' || instrument === 'janggu';

    if (!isTwoLane) {
      el.className = 'absolute left-1/2 -translate-x-1/2 w-40 h-10 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 border-2 border-white shadow-lg flex items-center justify-center font-display text-xl text-slate-900 pointer-events-none';
      el.textContent = note.gueum;
      return el;
    }

    // 2-lane positioning
    if (note.lane === 'both') {
      el.className = 'absolute left-3 right-3 h-10 rounded-full bg-gradient-to-r from-rose-400 via-amber-300 to-rose-400 border-2 border-white shadow-xl flex items-center justify-center font-display text-xl text-slate-900 pointer-events-none';
      el.textContent = `${note.gueum} (양손 동시!)`;
    } else if (note.lane === 'gaeng' || note.lane === 'gung') {
      // Left lane
      el.className = `absolute left-3 w-[calc(50%-18px)] h-10 rounded-full ${
        note.lane === 'gung' ? 'bg-rose-400' : 'bg-amber-300'
      } border-2 border-white shadow-lg flex items-center justify-center font-display text-xl text-slate-900 pointer-events-none`;
      el.textContent = note.gueum;
    } else {
      // Right lane ('ji' or 'tta')
      el.className = `absolute right-3 w-[calc(50%-18px)] h-10 rounded-full ${
        note.lane === 'tta' ? 'bg-amber-300' : 'bg-sky-300'
      } border-2 border-white shadow-lg flex items-center justify-center font-display text-xl text-slate-900 pointer-events-none`;
      el.textContent = note.gueum;
    }
    return el;
  }

  sendCheer(text) {
    const now = Date.now();
    if (now - this.lastCheerTime < 300) return;
    this.lastCheerTime = now;
    if (this.state.phase === 'PLAYING') {
      this.myCheerCount++;
      const countEl = document.getElementById('spec-cheer-count');
      if (countEl) countEl.textContent = `내가 보낸 응원 점수: +${this.myCheerCount}점`;
    }
    window.syncTransport.sendToHost({
      type: 'CHEER',
      userId: this.userId,
      nickname: this.nickname,
      text,
    });
  }

  escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[m]);
  }

  render() {
    if (!this.container) return;

    if (!this.joined) {
      this.renderJoinScreen();
      return;
    }

    const me = this.getMe();
    const phase = this.state.phase;
    const isMyTurn = me && !me.isSpectator && me.teamId === this.state.activeTeamId;

    if (phase === 'LOBBY') {
      this.renderWaitingLobby(me);
    } else if (phase === 'COUNTDOWN') {
      if (isMyTurn) {
        this.renderInstrumentReveal(me);
      } else {
        this.renderSpectatorScreen(true);
      }
    } else if (phase === 'PLAYING') {
      if (isMyTurn) {
        this.renderPlayScreen(me.instrument);
      } else {
        this.renderSpectatorScreen(false);
      }
    } else if (phase === 'TURN_END' || phase === 'FINAL') {
      this.renderResultScreen(me);
    }
  }

  renderJoinScreen() {
    const showRoomInput = !this.roomId || this.editingRoom;
    this.container.innerHTML = `
      <div class="min-h-screen bg-gradient-to-b from-slate-900 via-red-950 to-slate-900 text-white p-6 flex flex-col items-center justify-center relative z-10">
        <div class="w-full max-w-md bg-white/10 backdrop-blur-md rounded-3xl p-7 border border-white/20 text-center shadow-2xl">
          <div class="text-5xl mb-3">🎄🥁</div>
          <h1 class="font-display text-3xl text-amber-300 mb-1">풍물 리듬 배틀</h1>
          <p class="text-sm text-slate-300 mb-5">
            ${this.roomId ? `방 코드 <span class="font-bold text-white">${this.escapeHtml(this.roomId)}</span> · ` : ''}
            <span id="player-conn-status" class="${this.connState === 'error' ? 'text-rose-300' : this.connState === 'connected' ? 'text-emerald-300' : 'text-amber-300'}">${this.escapeHtml(this.connStatus)}</span>
            ${this.roomId && !this.editingRoom ? `<button id="btn-edit-room" class="ml-1.5 text-xs underline text-amber-300 hover:text-amber-200">방 변경</button>` : ''}
          </p>

          ${showRoomInput ? `
            <label class="block text-left text-sm font-bold text-amber-200 mb-2">방 코드 (TV 화면 상단/QR 아래 4자리)</label>
            <div class="flex gap-2 mb-4">
              <input id="input-room-code" type="text" maxlength="6" value="${this.escapeHtml(this.roomId)}" placeholder="예: AB12"
                class="flex-1 p-3.5 rounded-2xl bg-slate-900/80 border-2 border-white/25 text-white text-xl font-bold text-center uppercase tracking-widest focus:border-amber-400 outline-none" />
              <button id="btn-connect-room" class="px-4 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-sm font-bold whitespace-nowrap">
                연결
              </button>
            </div>
          ` : ''}

          <label class="block text-left text-sm font-bold text-amber-200 mb-2">내 이름 (닉네임)</label>
          <input id="input-nickname" type="text" maxlength="12" value="${this.escapeHtml(this.nickname)}" placeholder="예: 홍길동"
            class="w-full p-4 rounded-2xl bg-slate-900/80 border-2 border-white/25 text-white text-xl font-bold text-center focus:border-amber-400 outline-none mb-2" />

          <div id="join-error-msg" class="text-xs text-rose-300 min-h-[1.25rem] mb-3 font-bold"></div>

          <button id="btn-join-play" class="w-full py-4 rounded-2xl bg-gradient-to-r from-red-500 to-amber-500 text-white font-display text-2xl shadow-xl mb-3 active:scale-95 transition">
            🥁 참가하기 (팀 자동 배정)
          </button>

          <button id="btn-join-spec" class="w-full py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-base border border-white/20">
            👀 관전 및 응원으로만 참여하기
          </button>

          <div class="mt-5 pt-4 border-t border-white/15">
            <button id="btn-open-admin" class="text-xs text-slate-300 hover:text-amber-300 underline font-bold">
              🔐 관리자 화면 열기
            </button>
          </div>
        </div>
      </div>

      <!-- Admin PIN Modal -->
      <div id="admin-pin-modal" class="hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-6">
        <div class="w-full max-w-xs bg-slate-900 border border-white/20 rounded-3xl p-6 text-center shadow-2xl">
          <div class="text-3xl mb-2">🔐</div>
          <h2 class="font-display text-xl text-amber-300 mb-1">관리자 화면 열기</h2>
          <p class="text-xs text-slate-300 mb-4">관리자 핀 코드 4자리를 입력하세요</p>
          <input id="input-admin-pin" type="password" inputmode="numeric" maxlength="4" placeholder="••••"
            class="w-full p-3.5 rounded-2xl bg-slate-800 border-2 border-white/20 text-white text-2xl font-bold text-center tracking-[0.5em] focus:border-amber-400 outline-none mb-2" />
          <div id="admin-pin-error" class="text-xs text-rose-400 min-h-[1.25rem] mb-3 font-bold"></div>
          <div class="flex gap-2">
            <button id="btn-pin-cancel" class="flex-1 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-sm">
              취소
            </button>
            <button id="btn-pin-confirm" class="flex-1 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-bold text-sm">
              확인
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-edit-room')?.addEventListener('click', () => {
      this.editingRoom = true;
      this.renderJoinScreen();
    });

    const roomInput = document.getElementById('input-room-code');
    roomInput?.addEventListener('input', (e) => {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const errEl = document.getElementById('join-error-msg');
      if (errEl) errEl.textContent = '';
    });
    document.getElementById('btn-connect-room')?.addEventListener('click', () => {
      const code = roomInput ? roomInput.value.trim().toUpperCase() : '';
      if (code) {
        this.connectToRoom(code);
        this.renderJoinScreen();
      }
    });

    document.getElementById('btn-join-play')?.addEventListener('click', () => this.joinGame(false));
    document.getElementById('btn-join-spec')?.addEventListener('click', () => this.joinGame(true));

    // Admin PIN Modal handlers
    const pinModal = document.getElementById('admin-pin-modal');
    const pinInput = document.getElementById('input-admin-pin');
    const pinError = document.getElementById('admin-pin-error');

    const submitPin = () => {
      const val = (pinInput ? pinInput.value.trim() : '');
      if (val === '0000') {
        window.syncTransport.cleanup();
        window.location.search = '?mode=host';
      } else {
        if (pinError) pinError.textContent = '핀 코드가 올바르지 않습니다.';
        if (pinInput) {
          pinInput.value = '';
          pinInput.focus();
        }
      }
    };

    document.getElementById('btn-open-admin')?.addEventListener('click', () => {
      if (pinModal) pinModal.classList.remove('hidden');
      if (pinError) pinError.textContent = '';
      if (pinInput) {
        pinInput.value = '';
        setTimeout(() => pinInput.focus(), 50);
      }
    });

    document.getElementById('btn-pin-cancel')?.addEventListener('click', () => {
      if (pinModal) pinModal.classList.add('hidden');
    });

    document.getElementById('btn-pin-confirm')?.addEventListener('click', submitPin);
    pinInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitPin();
    });
  }

  renderWaitingLobby(me) {
    const team = me && me.teamId ? this.state.teams.find((t) => t.id === me.teamId) : null;
    const isSpec = me ? me.isSpectator : this.isSpectator;

    this.container.innerHTML = `
      <div class="min-h-screen bg-gradient-to-b from-slate-900 via-red-950 to-slate-900 text-white p-6 flex flex-col items-center justify-center relative z-10 text-center">
        <div class="w-full max-w-md bg-white/10 backdrop-blur-md rounded-3xl p-7 border border-white/20 shadow-2xl">
          <div class="text-sm text-slate-300 mb-2">${this.escapeHtml(this.nickname)}님, 반갑습니다!</div>

          ${isSpec ? `
            <div class="p-6 rounded-2xl bg-slate-800/70 border border-white/20 mb-6">
              <div class="text-5xl mb-2">👀</div>
              <div class="font-display text-2xl text-sky-300">관전 & 응원 모드</div>
              <p class="text-xs text-slate-300 mt-2">연주 대신 다른 회원들을 신명 나게 응원합니다!</p>
            </div>
            <button id="btn-switch-player" class="w-full py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-95 transition text-slate-900 font-bold text-lg mb-3">
              🥁 나도 직접 연주 참여하기
            </button>
          ` : `
            <div class="p-6 rounded-2xl ${team ? team.bg : 'bg-white/10'} border-2 ${team ? team.border : 'border-white/20'} mb-6">
              <div class="text-6xl mb-2">${team ? team.emoji : '🎄'}</div>
              <div class="font-display text-3xl text-white">${team ? team.name : '팀 배정 연결 중...'}</div>
              ${team
                ? `<p class="text-sm text-amber-200 mt-2 font-bold">게임이 시작되면 악기가 랜덤 배정됩니다!</p>`
                : `<p id="waiting-conn-status" class="text-xs text-amber-200 mt-2">${this.escapeHtml(this.connStatus)}</p>
                   <button id="btn-retry-join" class="mt-3 px-4 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold border border-white/20">🔄 연결 다시 시도</button>`
              }
            </div>
            <button id="btn-switch-spec" class="w-full py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-sm border border-white/20">
              👀 오늘은 관전만 할게요
            </button>
          `}

          <div class="mt-6 text-xs text-slate-300 animate-pulse">
            ⏳ 사회자가 합주를 시작할 때까지 화면을 켜두고 기다려주세요
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-retry-join')?.addEventListener('click', () => {
      this.connectToRoom(this.roomId);
      window.syncTransport.sendToHost({
        type: 'JOIN',
        userId: this.userId,
        nickname: this.nickname,
        isSpectator: this.isSpectator,
      });
      this.renderWaitingLobby(this.getMe());
    });
    document.getElementById('btn-switch-spec')?.addEventListener('click', () => this.toggleSpectator(true));
    document.getElementById('btn-switch-player')?.addEventListener('click', () => this.toggleSpectator(false));
  }

  renderInstrumentReveal(me) {
    const inst = window.INSTRUMENT_META[me.instrument] || window.INSTRUMENT_META.janggu;
    const team = this.state.teams.find((t) => t.id === me.teamId);

    const jangdanTitle = this.state.jangdan ? this.state.jangdan.title : '';

    this.container.innerHTML = `
      <div class="min-h-screen bg-gradient-to-b from-slate-950 via-red-950 to-slate-950 text-white p-6 flex flex-col items-center justify-center text-center relative z-10">
        <div class="text-lg font-bold text-amber-300 mb-1">${team ? `${team.emoji} ${team.name}` : ''} 차례!</div>
        ${jangdanTitle ? `<div class="text-base font-bold text-emerald-300 mb-3">🎵 장단: ${this.escapeHtml(jangdanTitle)}</div>` : ''}
        <div class="text-sm text-slate-300 mb-4">당신에게 배정된 악기는...</div>
        <div class="w-full max-w-sm p-8 rounded-3xl bg-white/15 border-2 border-amber-400 shadow-2xl mb-6">
          <div class="text-7xl mb-3">${inst.emoji}</div>
          <div class="font-display text-4xl text-amber-300 mb-2">${inst.name}</div>
          <div class="text-sm text-slate-200">${inst.desc}</div>
        </div>
        <div class="font-display text-6xl text-white animate-bounce">${this.state.countdown || 3}</div>
      </div>
    `;
  }

  renderPlayScreen(instrument) {
    const inst = window.INSTRUMENT_META[instrument] || window.INSTRUMENT_META.kkwaenggwari;
    const me = this.getMe();
    const team = me ? this.state.teams.find((t) => t.id === me.teamId) : null;
    const isTwoLane = instrument === 'kkwaenggwari' || instrument === 'janggu';

    const leftLane = instrument === 'janggu' ? 'gung' : 'gaeng';
    const rightLane = instrument === 'janggu' ? 'tta' : 'ji';
    const leftLabel = instrument === 'janggu' ? '궁' : '갱';
    const rightLabel = instrument === 'janggu' ? '따' : '지';
    const leftSub = instrument === 'janggu' ? '궁편 (덩=양손)' : '열린 쇠소리';
    const rightSub = instrument === 'janggu' ? '채편 (덩=양손)' : '막은 쇠소리';

    this.container.innerHTML = `
      <div class="h-screen bg-gradient-to-b from-slate-950 via-red-950 to-slate-950 text-white flex flex-col justify-between p-3 relative z-10 overflow-hidden">
        <!-- Top HUD -->
        <div class="flex items-center justify-between bg-white/10 rounded-2xl px-3 py-2.5 border border-white/15">
          <div>
            <div class="text-xs text-amber-200 font-bold">${team ? `${team.emoji} ${team.name}` : ''} · ${inst.emoji} ${inst.name}</div>
            <div id="player-my-score" class="font-display text-2xl text-amber-300">0점</div>
          </div>
          <div class="text-center">
            <div id="player-current-garak" class="text-xs font-bold text-emerald-300">🎵 준비</div>
            <div id="player-team-avg" class="font-bold text-base text-white">${team ? team.avgScore : 0}점</div>
          </div>
          <div class="text-right">
            <div id="player-my-combo" class="font-display text-xl text-emerald-300">0 콤보</div>
          </div>
        </div>

        <!-- Scrolling Rhythm Note Highway -->
        <div id="note-highway" class="flex-1 relative my-2 rounded-2xl bg-slate-900/75 border-2 border-white/15 overflow-hidden">
          ${isTwoLane ? `<div class="absolute inset-y-0 left-1/2 w-0.5 bg-white/15"></div>` : ''}
          <!-- Hit Line (판정선) -->
          <div class="absolute bottom-6 inset-x-0 h-2 bg-amber-400/80 shadow-[0_0_14px_rgba(251,191,36,0.9)]"></div>
          <div id="judge-overlay" class="absolute top-1/2 inset-x-0 -translate-y-1/2 text-center pointer-events-none z-20"></div>
        </div>

        <!-- Hit Buttons -->
        ${isTwoLane ? `
          <div class="h-40 grid grid-cols-2 gap-3">
            <button id="btn-hit-${leftLane}" class="rounded-3xl bg-gradient-to-b ${
              instrument === 'janggu' ? 'from-rose-600 to-rose-900 border-rose-400' : 'from-amber-500 to-amber-800 border-amber-300'
            } border-4 flex flex-col items-center justify-center shadow-2xl active:brightness-125">
              <span class="font-display text-5xl text-white">${leftLabel}</span>
              <span class="text-xs text-white/80 font-bold mt-1">${leftSub}</span>
            </button>
            <button id="btn-hit-${rightLane}" class="rounded-3xl bg-gradient-to-b ${
              instrument === 'janggu' ? 'from-amber-500 to-amber-800 border-amber-300' : 'from-sky-500 to-sky-800 border-sky-300'
            } border-4 flex flex-col items-center justify-center shadow-2xl active:brightness-125">
              <span class="font-display text-5xl text-white">${rightLabel}</span>
              <span class="text-xs text-white/80 font-bold mt-1">${rightSub}</span>
            </button>
          </div>
        ` : `
          <div class="h-40">
            <button id="btn-hit-single" class="w-full h-full rounded-3xl bg-gradient-to-b from-amber-500/70 to-red-800 border-4 border-amber-300 flex flex-col items-center justify-center shadow-2xl active:brightness-125">
              <span class="text-5xl mb-1">${inst.emoji}</span>
              <span class="font-display text-3xl text-white">${inst.name} 치기!</span>
            </button>
          </div>
        `}
      </div>
    `;

    if (isTwoLane) {
      document.getElementById(`btn-hit-${leftLane}`)?.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.handleTap(leftLane, instrument);
      });
      document.getElementById(`btn-hit-${rightLane}`)?.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.handleTap(rightLane, instrument);
      });
    } else {
      document.getElementById('btn-hit-single')?.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.handleTap('single', instrument);
      });
    }
  }

  renderSpectatorScreen(isCountdown) {
    const activeTeam = this.state.teams.find((t) => t.id === this.state.activeTeamId);

    this.container.innerHTML = `
      <div class="min-h-screen bg-gradient-to-b from-slate-900 via-emerald-950 to-slate-900 text-white p-5 flex flex-col justify-between relative z-10">
        <div>
          <div class="text-center mb-4">
            <span class="px-3 py-1 rounded-full bg-sky-500/30 border border-sky-400 text-sky-200 text-xs font-bold">
              👀 관전 및 응원 모드
            </span>
            <h2 class="font-display text-2xl text-amber-300 mt-2">
              ${activeTeam ? `${activeTeam.emoji} ${activeTeam.name} ${isCountdown ? '준비 중!' : '열창·합주 중!'}` : '관전 중'}
            </h2>
          </div>

          <div id="spec-tracks" class="space-y-3 bg-white/10 rounded-3xl p-4 border border-white/15">
            ${this.state.teams.map((t) => `
              <div class="p-3 rounded-2xl ${t.id === this.state.activeTeamId ? 'bg-amber-400/20 border-2 border-amber-400' : 'bg-black/25'}">
                <div class="flex items-center justify-between text-sm font-bold mb-1">
                  <span>${t.emoji} ${t.name}</span>
                  <span id="spec-score-${t.id}" class="text-amber-300">${t.avgScore}점</span>
                </div>
                <div class="w-full h-3 bg-slate-900 rounded-full overflow-hidden">
                  <div id="spec-bar-${t.id}" class="h-full bg-amber-400 transition-all duration-300" style="width: 5%"></div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="mt-6">
          <div class="text-center text-xs text-slate-300 mb-1 font-bold">
            ${this.getMe()?.teamId ? '응원 버튼을 누르면 우리 팀 점수에 +1점씩 올라갑니다!' : '버튼을 눌러 전광판에 응원을 보내세요!'}
          </div>
          <div id="spec-cheer-count" class="text-center text-xs text-amber-300 font-bold mb-2">내가 보낸 응원 점수: +${this.myCheerCount}점</div>
          <div class="grid grid-cols-3 gap-2.5">
            <button data-cheer="🔥 얼씨구!" class="btn-cheer py-4 rounded-2xl bg-red-500 hover:bg-red-400 font-display text-xl shadow-lg active:scale-95">
              🔥 얼씨구!
            </button>
            <button data-cheer="👏 잘한다!" class="btn-cheer py-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-display text-xl shadow-lg active:scale-95">
              👏 잘한다!
            </button>
            <button data-cheer="🎵 좋다!" class="btn-cheer py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 font-display text-xl shadow-lg active:scale-95">
              🎵 좋다!
            </button>
          </div>
        </div>
      </div>
    `;

    this.updateSpectatorTracksDOM();

    document.querySelectorAll('.btn-cheer').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sendCheer(btn.dataset.cheer);
      });
    });
  }

  updateSpectatorTracksDOM() {
    const maxRef = Math.max(1500, ...this.state.teams.map((t) => t.avgScore * 1.15));
    this.state.teams.forEach((t) => {
      const sEl = document.getElementById(`spec-score-${t.id}`);
      const bEl = document.getElementById(`spec-bar-${t.id}`);
      if (sEl) sEl.textContent = `${t.avgScore}점`;
      if (bEl) bEl.style.width = `${Math.min(100, Math.max(4, (t.avgScore / maxRef) * 100))}%`;
    });
  }

  renderResultScreen(me) {
    const isFinal = this.state.phase === 'FINAL';
    const sorted = [...this.state.teams].sort((a, b) => b.avgScore - a.avgScore);

    // Use synced server stats if available (fallback to local stats for the just-finished turn)
    const myScore = me ? Math.max(me.score || 0, this.score || 0) : this.score;
    const myPerfects = me && me.hits > 0 ? me.perfects : this.perfects;
    const myGoods = me && me.hits > 0 ? me.goods : this.goods;
    const myMisses = me && me.hits > 0 ? me.misses : this.misses;
    const myMaxCombo = me ? Math.max(me.maxCombo || 0, this.maxCombo || 0) : this.maxCombo;
    const myHits = me ? Math.max(me.hits || 0, this.hits || 0) : this.hits;

    const total = myPerfects + myGoods + myMisses;
    const acc = total > 0 ? Math.round(((myPerfects + myGoods * 0.6) / total) * 100) : 0;

    // Compute MVPs from synced players for FINAL screen
    let accuracyMvp = null;
    let comboMvp = null;
    let cheerMvp = null;
    if (isFinal && this.state.players) {
      const allParticipants = Object.values(this.state.players);
      const played = allParticipants.filter((p) => !p.isSpectator && p.hits > 0);
      let bestAcc = -1;
      let bestCombo = -1;
      let bestCheer = 0;

      played.forEach((p) => {
        const t = (p.perfects || 0) + (p.goods || 0) + (p.misses || 0);
        const pAcc = t > 0 ? Math.round((((p.perfects || 0) + (p.goods || 0) * 0.6) / t) * 100) : 0;
        if (pAcc > bestAcc) {
          bestAcc = pAcc;
          accuracyMvp = { ...p, acc: pAcc };
        }
        if ((p.maxCombo || 0) > bestCombo) {
          bestCombo = p.maxCombo || 0;
          comboMvp = p;
        }
      });

      allParticipants.forEach((p) => {
        if ((p.cheerCount || 0) > bestCheer) {
          bestCheer = p.cheerCount || 0;
          cheerMvp = p;
        }
      });
    }

    this.container.innerHTML = `
      <div class="min-h-screen bg-gradient-to-b from-slate-950 via-red-950 to-slate-950 text-white p-5 flex flex-col items-center justify-center text-center relative z-10">
        <div class="w-full max-w-md bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-amber-400/50 shadow-2xl">
          <div class="text-5xl mb-2">${isFinal ? '🏆' : '👏'}</div>
          <h2 class="font-display text-3xl text-amber-300 mb-4">
            ${isFinal ? '최종 합주 경연 결과!' : '연주 종료!'}
          </h2>

          ${me && !me.isSpectator && myHits > 0 ? `
            <div class="p-4 rounded-2xl bg-black/30 border border-white/15 mb-4">
              <div class="text-xs text-slate-300 mb-1">내 연주 기록</div>
              <div class="font-display text-3xl text-white mb-1">${myScore}점</div>
              <div class="text-sm text-emerald-300">정확도 ${acc}% · 최대 ${myMaxCombo} 콤보</div>
            </div>
          ` : ''}

          <div class="space-y-2 text-left mb-4">
            ${sorted.map((t, i) => {
              const isMyTeam = me && me.teamId === t.id;
              const rankBadge = isFinal
                ? (i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}위`)
                : `${i + 1}위`;
              return `
                <div class="p-3 rounded-xl flex justify-between items-center ${
                  i === 0
                    ? 'bg-amber-400/25 border border-amber-400'
                    : isMyTeam
                      ? 'bg-sky-500/20 border border-sky-400/60'
                      : 'bg-white/10'
                }">
                  <span class="font-bold flex items-center gap-1.5">
                    <span>${rankBadge}</span>
                    <span>${t.emoji} ${t.name}</span>
                    ${isMyTeam ? '<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-400 text-slate-900 font-black">우리팀</span>' : ''}
                  </span>
                  <span class="font-display text-amber-300">${t.avgScore}점</span>
                </div>
              `;
            }).join('')}
          </div>

          ${isFinal ? `
            <div class="grid grid-cols-1 gap-2 text-left mb-4">
              <div class="p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-between">
                <span class="text-xs text-emerald-300 font-bold">🎯 박자왕 (최고 정확도)</span>
                <span class="font-bold text-sm">${accuracyMvp ? `${this.escapeHtml(accuracyMvp.nickname)} (${accuracyMvp.acc}%)` : '기록 없음'}</span>
              </div>
              <div class="p-3 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-between">
                <span class="text-xs text-rose-300 font-bold">🔥 콤보왕 (최다 연속)</span>
                <span class="font-bold text-sm">${comboMvp ? `${this.escapeHtml(comboMvp.nickname)} (${comboMvp.maxCombo}콤보)` : '기록 없음'}</span>
              </div>
              <div class="p-3 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-between">
                <span class="text-xs text-sky-300 font-bold">📣 응원왕 (최다 응원)</span>
                <span class="font-bold text-sm">${cheerMvp ? `${this.escapeHtml(cheerMvp.nickname)} (${cheerMvp.cheerCount}회)` : '기록 없음'}</span>
              </div>
            </div>
            <p class="text-xs text-amber-200 font-bold">🎉 수고하셨습니다! 사회자가 새 라운드를 준비 중입니다.</p>
          ` : `
            <p class="text-xs text-slate-300">전광판을 확인해주세요! 다음 순서가 곧 시작됩니다.</p>
          `}
        </div>
      </div>
    `;
  }
}

window.PlayerController = PlayerController;
