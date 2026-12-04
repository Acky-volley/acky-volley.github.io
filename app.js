/**
 * CYBER_CHRONO // TECHNO POMODORO ENGINE v3.0
 * Multi-Preset Timer (25/5, 50/10, 15/3), Long Break, Mission Log & Web Audio API Synth
 */

(function () {
  'use strict';

  // --- プリセット定義（秒単位） ---
  const PRESETS = {
    standard: {
      label: '25/5',
      work: 25 * 60,
      shortBreak: 5 * 60,
      longBreak: 15 * 60
    },
    deep: {
      label: '50/10',
      work: 50 * 60,
      shortBreak: 10 * 60,
      longBreak: 20 * 60
    },
    sprint: {
      label: '15/3',
      work: 15 * 60,
      shortBreak: 3 * 60,
      longBreak: 10 * 60
    }
  };

  const CIRCLE_RADIUS = 140;
  const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

  // --- 状態変数 ---
  let currentPresetKey = 'standard';
  let mode = 'work'; // 'work' | 'break' | 'longBreak'
  let isRunning = false;
  let timerInterval = null;

  let workDuration = PRESETS.standard.work;
  let breakDuration = PRESETS.standard.shortBreak;
  let longBreakDuration = PRESETS.standard.longBreak;
  let totalDuration = workDuration;
  let timeLeft = workDuration;

  let sessionCount = 0;
  let soundEnabled = true;
  let autoSwitch = true;
  let missionLogs = [];

  // --- DOM要素 ---
  const body = document.body;
  const statusText = document.getElementById('statusText');
  const missionInput = document.getElementById('missionInput');
  const missionClearBtn = document.getElementById('missionClearBtn');

  const presetButtons = document.querySelectorAll('.preset-btn');
  const modeWorkBtn = document.getElementById('modeWorkBtn');
  const modeBreakBtn = document.getElementById('modeBreakBtn');
  const modeLongBreakBtn = document.getElementById('modeLongBreakBtn');
  const workTabLabel = document.getElementById('workTabLabel');
  const breakTabLabel = document.getElementById('breakTabLabel');
  const longBreakTabLabel = document.getElementById('longBreakTabLabel');

  const progressCircle = document.getElementById('progressCircle');
  const modeCaption = document.getElementById('modeCaption');
  const timeDigits = document.getElementById('timeDigits');
  const percentDisplay = document.getElementById('percentDisplay');

  const sessionCountEl = document.getElementById('sessionCount');
  const sessionDotsEl = document.getElementById('sessionDots');
  const resetSessionsBtn = document.getElementById('resetSessionsBtn');

  const startPauseBtn = document.getElementById('startPauseBtn');
  const startPauseText = document.getElementById('startPauseText');
  const skipBtn = document.getElementById('skipBtn');
  const resetTimerBtn = document.getElementById('resetTimerBtn');

  const soundToggleBtn = document.getElementById('soundToggleBtn');
  const soundStatusText = document.getElementById('soundStatusText');
  const autoSwitchToggleBtn = document.getElementById('autoSwitchToggleBtn');
  const autoSwitchStatusText = document.getElementById('autoSwitchStatusText');

  const missionLogList = document.getElementById('missionLogList');
  const clearLogBtn = document.getElementById('clearLogBtn');

  // --- Web Audio API シンセサイザー ---
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        audioCtx = new AudioContext();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function playClickSound() {
    if (!soundEnabled || !audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(400, audioCtx.currentTime + 0.04);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.04);
    } catch (e) {}
  }

  function playStartSound() {
    if (!soundEnabled || !audioCtx) return;
    try {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + idx * 0.07);
        gain.gain.setValueAtTime(0.18, audioCtx.currentTime + idx * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + idx * 0.07 + 0.2);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + idx * 0.07);
        osc.stop(audioCtx.currentTime + idx * 0.07 + 0.22);
      });
    } catch (e) {}
  }

  function playPauseSound() {
    if (!soundEnabled || !audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, audioCtx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    } catch (e) {}
  }

  function playWorkCompleteSound() {
    if (!soundEnabled || !audioCtx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + idx * 0.12);
        gain.gain.setValueAtTime(0.22, audioCtx.currentTime + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + idx * 0.12 + 0.35);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + idx * 0.12);
        osc.stop(audioCtx.currentTime + idx * 0.12 + 0.38);
      });
    } catch (e) {}
  }

  function playBreakCompleteSound() {
    if (!soundEnabled || !audioCtx) return;
    try {
      const beeps = [0, 0.18, 0.36];
      beeps.forEach(delay => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(880, audioCtx.currentTime + delay);
        gain.gain.setValueAtTime(0.15, audioCtx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + 0.12);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + delay);
        osc.stop(audioCtx.currentTime + delay + 0.13);
      });
    } catch (e) {}
  }

  // --- ローカルストレージ ---
  function loadStoredData() {
    try {
      const savedCount = localStorage.getItem('cyber_session_count');
      if (savedCount !== null) {
        sessionCount = parseInt(savedCount, 10) || 0;
      }
      const savedMission = localStorage.getItem('cyber_mission');
      if (savedMission && missionInput) {
        missionInput.value = savedMission;
      }
      const savedAudio = localStorage.getItem('cyber_audio');
      if (savedAudio !== null) {
        soundEnabled = savedAudio === 'true';
      }
      const savedAuto = localStorage.getItem('cyber_autoswitch');
      if (savedAuto !== null) {
        autoSwitch = savedAuto === 'true';
      }
      const savedPreset = localStorage.getItem('cyber_preset');
      if (savedPreset && PRESETS[savedPreset]) {
        currentPresetKey = savedPreset;
      }
      const savedLogs = localStorage.getItem('cyber_mission_log');
      if (savedLogs) {
        const parsed = JSON.parse(savedLogs);
        if (Array.isArray(parsed)) {
          missionLogs = parsed.slice(0, 20);
        }
      }
    } catch (e) {
      console.warn('LocalStorage read warning:', e);
    }
    applyPreset(currentPresetKey, false);
    updateAudioBtnState();
    updateAutoSwitchBtnState();
    renderMissionLogs();
  }

  function saveStoredData() {
    try {
      localStorage.setItem('cyber_session_count', sessionCount.toString());
      if (missionInput) localStorage.setItem('cyber_mission', missionInput.value);
      localStorage.setItem('cyber_audio', soundEnabled.toString());
      localStorage.setItem('cyber_autoswitch', autoSwitch.toString());
      localStorage.setItem('cyber_preset', currentPresetKey);
      localStorage.setItem('cyber_mission_log', JSON.stringify(missionLogs));
    } catch (e) {}
  }

  // --- プリセット適用 ---
  function applyPreset(presetKey, resetCurrent = true) {
    const preset = PRESETS[presetKey] || PRESETS.standard;
    currentPresetKey = presetKey;
    workDuration = preset.work;
    breakDuration = preset.shortBreak;
    longBreakDuration = preset.longBreak;

    if (workTabLabel) workTabLabel.textContent = `FOCUS [${Math.round(workDuration / 60)}M]`;
    if (breakTabLabel) breakTabLabel.textContent = `REST [${Math.round(breakDuration / 60).toString().padStart(2, '0')}M]`;
    if (longBreakTabLabel) longBreakTabLabel.textContent = `LONG [${Math.round(longBreakDuration / 60)}M]`;

    presetButtons.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === presetKey);
    });

    if (resetCurrent) {
      saveStoredData();
      setMode(mode, true);
      updateStatus(`PRESET LOADED // ${preset.label}`);
    }
  }

  // --- ミッション完了ログ ---
  function addMissionLog() {
    const now = new Date();
    const hh = now.getHours().toString().padStart(2, '0');
    const mm = now.getMinutes().toString().padStart(2, '0');
    const missionTitle = (missionInput && missionInput.value.trim()) ? missionInput.value.trim() : 'FOCUS SESSION';
    const mins = Math.round(workDuration / 60);
    missionLogs.unshift({
      time: `${hh}:${mm}`,
      title: missionTitle,
      duration: `${mins}M`
    });
    if (missionLogs.length > 20) {
      missionLogs = missionLogs.slice(0, 20);
    }
    saveStoredData();
    renderMissionLogs();
  }

  function renderMissionLogs() {
    if (!missionLogList) return;
    missionLogList.innerHTML = '';
    if (missionLogs.length === 0) {
      const li = document.createElement('li');
      li.className = 'mission-log-empty';
      li.textContent = '完了したセッションはまだありません。タイマーを完走すると自動で記録されます。';
      missionLogList.appendChild(li);
      return;
    }
    missionLogs.forEach(item => {
      const li = document.createElement('li');
      li.className = 'mission-log-item';
      const titleSpan = document.createElement('span');
      titleSpan.textContent = `✔ ${item.title}`;
      const timeSpan = document.createElement('span');
      timeSpan.className = 'mission-log-time';
      timeSpan.textContent = `[${item.duration}] ${item.time}`;
      li.appendChild(titleSpan);
      li.appendChild(timeSpan);
      missionLogList.appendChild(li);
    });
  }

  // --- 表示の更新 ---
  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  function updateDisplay() {
    const formatted = formatTime(timeLeft);
    if (timeDigits) timeDigits.textContent = formatted;

    if (progressCircle) {
      const progressRatio = totalDuration > 0 ? (timeLeft / totalDuration) : 0;
      const offset = CIRCLE_CIRCUMFERENCE * (1 - progressRatio);
      progressCircle.style.strokeDasharray = CIRCLE_CIRCUMFERENCE;
      progressCircle.style.strokeDashoffset = offset;
      if (percentDisplay) {
        percentDisplay.textContent = `${Math.round(progressRatio * 100)}% REMAINING`;
      }
    }

    if (sessionCountEl) {
      sessionCountEl.textContent = sessionCount.toString().padStart(2, '0');
    }
    renderSessionDots();

    const modeLabel = mode === 'work' ? 'WORK' : (mode === 'longBreak' ? 'LONG REST' : 'REST');
    document.title = `[${formatted}] ${modeLabel} // CYBER_CHRONO`;
  }

  function renderSessionDots() {
    if (!sessionDotsEl) return;
    sessionDotsEl.innerHTML = '';
    const currentCycleSlot = sessionCount % 4;
    for (let i = 0; i < 4; i++) {
      const dot = document.createElement('div');
      dot.className = 'dot-slot';
      if (sessionCount > 0 && (i < currentCycleSlot || (currentCycleSlot === 0 && sessionCount >= 4))) {
        dot.classList.add('filled');
      }
      sessionDotsEl.appendChild(dot);
    }
  }

  function updateStatus(text) {
    if (statusText) statusText.textContent = text;
  }

  function updateAudioBtnState() {
    if (!soundToggleBtn || !soundStatusText) return;
    soundToggleBtn.classList.toggle('active', soundEnabled);
    soundStatusText.textContent = soundEnabled ? 'ON' : 'MUTED';
  }

  function updateAutoSwitchBtnState() {
    if (!autoSwitchToggleBtn || !autoSwitchStatusText) return;
    autoSwitchToggleBtn.classList.toggle('active', autoSwitch);
    autoSwitchStatusText.textContent = autoSwitch ? 'ON' : 'OFF';
  }

  // --- モード切替 ---
  function setMode(newMode, resetTimer = true) {
    mode = newMode;
    if (modeWorkBtn) modeWorkBtn.classList.toggle('active', mode === 'work');
    if (modeBreakBtn) modeBreakBtn.classList.toggle('active', mode === 'break');
    if (modeLongBreakBtn) modeLongBreakBtn.classList.toggle('active', mode === 'longBreak');

    if (mode === 'work') {
      body.classList.remove('mode-break');
      body.classList.add('mode-work');
      if (modeCaption) modeCaption.textContent = 'PHASE: WORK FOCUS';
      totalDuration = workDuration;
    } else if (mode === 'longBreak') {
      body.classList.remove('mode-work');
      body.classList.add('mode-break');
      if (modeCaption) modeCaption.textContent = 'PHASE: DEEP RECOVERY';
      totalDuration = longBreakDuration;
    } else {
      body.classList.remove('mode-work');
      body.classList.add('mode-break');
      if (modeCaption) modeCaption.textContent = 'PHASE: REST INTERVAL';
      totalDuration = breakDuration;
    }

    if (resetTimer) {
      pauseTimer();
      timeLeft = totalDuration;
      if (startPauseText) startPauseText.textContent = 'INITIALIZE';
      updateDisplay();
      updateStatus('ONLINE // READY');
    }
  }

  // --- タイマー制御 ---
  function startTimer() {
    initAudio();
    if (isRunning) return;

    isRunning = true;
    if (startPauseBtn) startPauseBtn.classList.add('running');
    if (startPauseText) startPauseText.textContent = 'HALT';
    updateStatus(mode === 'work' ? 'ENGAGED // FOCUS' : 'ENGAGED // REST');
    playStartSound();

    const startTime = Date.now();
    const initialTimeLeft = timeLeft;

    timerInterval = setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);
      timeLeft = Math.max(0, initialTimeLeft - elapsedSeconds);
      updateDisplay();

      if (timeLeft <= 0) {
        clearInterval(timerInterval);
        timerInterval = null;
        isRunning = false;
        if (startPauseBtn) startPauseBtn.classList.remove('running');
        if (startPauseText) startPauseText.textContent = 'INITIALIZE';
        handleTimerCompletion();
      }
    }, 250);
  }

  function pauseTimer() {
    if (!isRunning) return;
    clearInterval(timerInterval);
    timerInterval = null;
    isRunning = false;
    if (startPauseBtn) startPauseBtn.classList.remove('running');
    if (startPauseText) startPauseText.textContent = 'RESUME';
    updateStatus('PAUSED // STANDBY');
    playPauseSound();
  }

  function toggleStartPause() {
    initAudio();
    playClickSound();
    if (isRunning) {
      pauseTimer();
    } else {
      startTimer();
    }
  }

  function resetCurrentTimer() {
    initAudio();
    playClickSound();
    pauseTimer();
    timeLeft = totalDuration;
    if (startPauseText) startPauseText.textContent = 'INITIALIZE';
    updateDisplay();
    updateStatus('REBOOTED // READY');
  }

  function skipPhase() {
    initAudio();
    playClickSound();
    pauseTimer();
    if (mode === 'work') {
      setMode('break', true);
    } else {
      setMode('work', true);
    }
    updateStatus('PHASE SKIPPED');
  }

  function handleTimerCompletion() {
    if (mode === 'work') {
      sessionCount++;
      addMissionLog();
      updateDisplay();
      playWorkCompleteSound();

      const nextBreakMode = (sessionCount % 4 === 0) ? 'longBreak' : 'break';
      const breakMins = Math.round((nextBreakMode === 'longBreak' ? longBreakDuration : breakDuration) / 60);
      updateStatus(nextBreakMode === 'longBreak'
        ? '4 SESSIONS COMPLETE // LONG REST READY'
        : 'FOCUS COMPLETE // BREAK INITIATING');

      sendNotification('MISSION ACCOMPLISHED', `集中セッションが完了しました！${breakMins}分間の休憩に入りましょう。`);

      setTimeout(() => {
        setMode(nextBreakMode, true);
        if (autoSwitch) startTimer();
      }, 1200);
    } else {
      playBreakCompleteSound();
      updateStatus('REST COMPLETE // READY FOR NEXT MISSION');
      sendNotification('SYSTEM RECHARGED', '休憩が終了しました。次の集中セッションを始めましょう。');

      setTimeout(() => {
        setMode('work', true);
        if (autoSwitch) startTimer();
      }, 1500);
    }
  }

  function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }

  function sendNotification(title, bodyText) {
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body: bodyText });
      } catch (e) {}
    }
  }

  // --- イベントリスナー ---
  if (startPauseBtn) startPauseBtn.addEventListener('click', toggleStartPause);
  if (resetTimerBtn) resetTimerBtn.addEventListener('click', resetCurrentTimer);
  if (skipBtn) skipBtn.addEventListener('click', skipPhase);

  presetButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      playClickSound();
      applyPreset(btn.dataset.preset, true);
    });
  });

  if (modeWorkBtn) {
    modeWorkBtn.addEventListener('click', () => {
      initAudio();
      playClickSound();
      setMode('work', true);
    });
  }

  if (modeBreakBtn) {
    modeBreakBtn.addEventListener('click', () => {
      initAudio();
      playClickSound();
      setMode('break', true);
    });
  }

  if (modeLongBreakBtn) {
    modeLongBreakBtn.addEventListener('click', () => {
      initAudio();
      playClickSound();
      setMode('longBreak', true);
    });
  }

  if (resetSessionsBtn) {
    resetSessionsBtn.addEventListener('click', () => {
      initAudio();
      playClickSound();
      if (confirm('セッション完了カウントを0にリセットしますか？')) {
        sessionCount = 0;
        saveStoredData();
        updateDisplay();
        updateStatus('SESSIONS PURGED // ZEROED');
      }
    });
  }

  if (clearLogBtn) {
    clearLogBtn.addEventListener('click', () => {
      initAudio();
      playClickSound();
      if (confirm('完了ミッション履歴をすべて消去しますか？')) {
        missionLogs = [];
        saveStoredData();
        renderMissionLogs();
      }
    });
  }

  if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
      initAudio();
      soundEnabled = !soundEnabled;
      updateAudioBtnState();
      saveStoredData();
      if (soundEnabled) playClickSound();
    });
  }

  if (autoSwitchToggleBtn) {
    autoSwitchToggleBtn.addEventListener('click', () => {
      initAudio();
      playClickSound();
      autoSwitch = !autoSwitch;
      updateAutoSwitchBtnState();
      saveStoredData();
    });
  }

  if (missionInput) {
    missionInput.addEventListener('input', saveStoredData);
  }

  if (missionClearBtn && missionInput) {
    missionClearBtn.addEventListener('click', () => {
      missionInput.value = '';
      saveStoredData();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (document.activeElement === missionInput) return;
    if (e.code === 'Space') {
      e.preventDefault();
      toggleStartPause();
    } else if (e.code === 'KeyR') {
      resetCurrentTimer();
    } else if (e.code === 'KeyS') {
      skipPhase();
    }
  });

  window.addEventListener('click', () => {
    initAudio();
    requestNotificationPermission();
  }, { once: true });

  // --- アプリケーション起動 ---
  loadStoredData();
  setMode('work', true);
})();
