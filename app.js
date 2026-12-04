document.addEventListener('DOMContentLoaded', () => {
  // ==========================================================================
  // 1. ซิงก์ธีมหลักร่วมกับ SEIKO KAMINARI / SEIKOLEARN
  // ==========================================================================
  const baseThemes = {
    abyssal:  { label: 'ABYSSAL',   defaultHex: '#38bdf8' },
    phosphor: { label: 'PHOSPHOR',  defaultHex: '#4ade80' },
    amber:    { label: 'AMBER CRT', defaultHex: '#fbbf24' },
    titanium: { label: 'TITANIUM',  defaultHex: '#0284c7' }
  };
  const themeOrder = ['abyssal', 'phosphor', 'amber', 'titanium'];

  let activeThemeId = localStorage.getItem('seiko_labs_theme') || 'abyssal';
  if (!baseThemes[activeThemeId]) activeThemeId = 'abyssal';
  let activeAccentHex = localStorage.getItem('seiko_custom_accent') || baseThemes[activeThemeId].defaultHex;

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const bigint = parseInt(clean, 16);
    return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
  }

  function applySyncedTheme(themeId, customHex) {
    activeThemeId = themeId;
    activeAccentHex = customHex.toLowerCase();
    const root = document.documentElement;
    root.setAttribute('data-theme', activeThemeId);

    const { r, g, b } = hexToRgb(activeAccentHex);
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    const contrastText = brightness > 145 ? '#03060e' : '#ffffff';

    root.style.setProperty('--accent', activeAccentHex);
    root.style.setProperty('--accent-contrast', contrastText);
    root.style.setProperty('--accent-soft', `rgba(${r}, ${g}, ${b}, 0.16)`);
    root.style.setProperty('--border-strong', `rgba(${r}, ${g}, ${b}, 0.58)`);

    localStorage.setItem('seiko_labs_theme', activeThemeId);
    localStorage.setItem('seiko_custom_accent', activeAccentHex);
    document.getElementById('themeLabel').textContent = baseThemes[activeThemeId].label;
  }

  document.getElementById('themeBtn').addEventListener('click', () => {
    const nextTheme = themeOrder[(themeOrder.indexOf(activeThemeId) + 1) % themeOrder.length];
    applySyncedTheme(nextTheme, baseThemes[nextTheme].defaultHex);
  });
  applySyncedTheme(activeThemeId, activeAccentHex);

  // ==========================================================================
  // 2. เอนจินเสียงระนาดเอกไม้ไผ่บง (Thai 7-Tone Equidistant Xylophone Synthesis)
  // ==========================================================================
  class RanadEkAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.volume = 1.0;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;

        const reverb = this.createTroughReverb(0.85, 3.4);
        const dryGain = this.ctx.createGain();
        const wetGain = this.ctx.createGain();
        dryGain.gain.value = 0.88;
        wetGain.gain.value = 0.20;

        this.masterGain.connect(dryGain);
        this.masterGain.connect(reverb);
        reverb.connect(wetGain);

        dryGain.connect(this.ctx.destination);
        wetGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    setVolume(percent) {
      this.volume = Math.max(0, Math.min(1.5, percent / 100));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
      }
    }

    createTroughReverb(duration, decay) {
      const len = this.ctx.sampleRate * duration;
      const impulse = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = impulse.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
        }
      }
      const conv = this.ctx.createConvolver();
      conv.buffer = impulse;
      return conv;
    }

    strikeBar(freq) {
      this.init();
      const now = this.ctx.currentTime;

      const oscMain = this.ctx.createOscillator();
      const oscOvertone1 = this.ctx.createOscillator();
      const oscOvertone2 = this.ctx.createOscillator();

      oscMain.type = 'sine';
      oscOvertone1.type = 'triangle';
      oscOvertone2.type = 'sine';

      oscMain.frequency.setValueAtTime(freq, now);
      oscOvertone1.frequency.setValueAtTime(freq * 3.92, now);
      oscOvertone2.frequency.setValueAtTime(freq * 9.1, now);

      const gMain = this.ctx.createGain();
      const gOver1 = this.ctx.createGain();
      const gOver2 = this.ctx.createGain();

      // หางเสียงกระชับรองรับการตีรัวความเร็วสูง (3x-4x) โดยเสียงไม่ตีกันพร่า
      const decayTime = freq < 350 ? 0.45 : freq < 650 ? 0.34 : 0.25;

      gMain.gain.setValueAtTime(0.001, now);
      gMain.gain.linearRampToValueAtTime(0.85, now + 0.003);
      gMain.gain.exponentialRampToValueAtTime(0.0001, now + decayTime);

      gOver1.gain.setValueAtTime(0.001, now);
      gOver1.gain.linearRampToValueAtTime(0.32, now + 0.002);
      gOver1.gain.exponentialRampToValueAtTime(0.0001, now + decayTime * 0.32);

      gOver2.gain.setValueAtTime(0.001, now);
      gOver2.gain.linearRampToValueAtTime(0.14, now + 0.001);
      gOver2.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

      const clickBuf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.025, this.ctx.sampleRate);
      const cData = clickBuf.getChannelData(0);
      for (let i = 0; i < cData.length; i++) {
        cData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / cData.length, 4);
      }
      const clickSrc = this.ctx.createBufferSource();
      clickSrc.buffer = clickBuf;

      const clickFilter = this.ctx.createBiquadFilter();
      clickFilter.type = 'bandpass';
      clickFilter.frequency.value = Math.min(4200, freq * 3.2);
      clickFilter.Q.value = 3.5;

      const clickGain = this.ctx.createGain();
      clickGain.gain.value = 0.56;

      const resonator = this.ctx.createBiquadFilter();
      resonator.type = 'peaking';
      resonator.frequency.value = 520;
      resonator.Q.value = 1.2;
      resonator.gain.value = 4.5;

      oscMain.connect(gMain);
      oscOvertone1.connect(gOver1);
      oscOvertone2.connect(gOver2);
      gMain.connect(resonator);
      gOver1.connect(resonator);
      gOver2.connect(resonator);

      clickSrc.connect(clickFilter);
      clickFilter.connect(clickGain);
      clickGain.connect(resonator);

      resonator.connect(this.masterGain);

      oscMain.start(now);
      oscOvertone1.start(now);
      oscOvertone2.start(now);
      clickSrc.start(now);

      const stopAt = now + decayTime + 0.04;
      oscMain.stop(stopAt);
      oscOvertone1.stop(stopAt);
      oscOvertone2.stop(stopAt);
    }
  }

  const ranadAudio = new RanadEkAudioEngine();

  // ปุ่มปรับระดับเสียง 0% - 150%
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeLabel = document.getElementById('volumeLabel');
  const volIcon = document.getElementById('volIcon');

  volumeSlider.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    volumeLabel.textContent = `${val}%`;
    volIcon.textContent = val === 0 ? '🔇' : val < 50 ? '🔉' : '🔊';
    ranadAudio.setVolume(val);
  });

  // ==========================================================================
  // 3. ข้อมูลลูกระนาดเอกทั้ง 21 ลูก (สเกล 7 เสียงเท่าดนตรีไทย)
  // ==========================================================================
  const C4 = 261.63;
  const noteSteps = [
    { id: 'ดฺ', char: 'ด', oct: 'low',  step: -7, name: 'โดต่ำ (ลูกที่ 1)' },
    { id: 'รฺ', char: 'ร', oct: 'low',  step: -6, name: 'เรต่ำ (ลูกที่ 2)' },
    { id: 'มฺ', char: 'ม', oct: 'low',  step: -5, name: 'มีต่ำ (ลูกที่ 3)' },
    { id: 'ฟฺ', char: 'ฟ', oct: 'low',  step: -4, name: 'ฟาต่ำ (ลูกที่ 4)' },
    { id: 'ซฺ', char: 'ซ', oct: 'low',  step: -3, name: 'ซอลต่ำ (ลูกที่ 5)' },
    { id: 'ลฺ', char: 'ล', oct: 'low',  step: -2, name: 'ลาต่ำ (ลูกที่ 6)' },
    { id: 'ทฺ', char: 'ท', oct: 'low',  step: -1, name: 'ทีต่ำ (ลูกที่ 7)' },
    { id: 'ด',  char: 'ด', oct: 'mid',  step: 0,  name: 'โดกลาง (ลูกที่ 8)' },
    { id: 'ร',  char: 'ร', oct: 'mid',  step: 1,  name: 'เรกลาง (ลูกที่ 9)' },
    { id: 'ม',  char: 'ม', oct: 'mid',  step: 2,  name: 'มีกลาง (ลูกที่ 10)' },
    { id: 'ฟ',  char: 'ฟ', oct: 'mid',  step: 3,  name: 'ฟากลาง (ลูกที่ 11)' },
    { id: 'ซ',  char: 'ซ', oct: 'mid',  step: 4,  name: 'ซอลกลาง (ลูกที่ 12)' },
    { id: 'ล',  char: 'ล', oct: 'mid',  step: 5,  name: 'ลากลาง (ลูกที่ 13)' },
    { id: 'ท',  char: 'ท', oct: 'mid',  step: 6,  name: 'ทีกลาง (ลูกที่ 14)' },
    { id: 'ดํ', char: 'ด', oct: 'high', step: 7,  name: 'โดสูง (ลูกที่ 15)' },
    { id: 'รํ', char: 'ร', oct: 'high', step: 8,  name: 'เรสูง (ลูกที่ 16)' },
    { id: 'มํ', char: 'ม', oct: 'high', step: 9,  name: 'มีสูง (ลูกที่ 17)' },
    { id: 'ฟํ', char: 'ฟ', oct: 'high', step: 10, name: 'ฟาสูง (ลูกที่ 18)' },
    { id: 'ซํ', char: 'ซ', oct: 'high', step: 11, name: 'ซอลสูง (ลูกที่ 19)' },
    { id: 'ลํ', char: 'ล', oct: 'high', step: 12, name: 'ลาสูง (ลูกที่ 20)' },
    { id: 'ทํ', char: 'ท', oct: 'high', step: 13, name: 'ทีสูง (ลูกที่ 21)' }
  ].map((item, idx) => ({
    ...item,
    barNum: idx + 1,
    freq: C4 * Math.pow(2, item.step / 7)
  }));

  const ranadBarsGrid = document.getElementById('ranadBarsGrid');
  let alternateHand = 'right';

  function triggerRanadBar(noteObj, handHint = null) {
    if (!noteObj) return;

    document.querySelectorAll('.ranad-bar-btn').forEach(btn => btn.classList.remove('active-bar'));
    const targetBtn = document.querySelector(`.ranad-bar-btn[data-note-id="${noteObj.id}"]`);
    if (targetBtn) {
      targetBtn.classList.add('active-bar');
      clearTimeout(targetBtn._glowTimer);
      targetBtn._glowTimer = setTimeout(() => targetBtn.classList.remove('active-bar'), 180);
    }

    const hand = handHint || alternateHand;
    alternateHand = hand === 'right' ? 'left' : 'right';

    const leftBadge = document.getElementById('leftHandBadge');
    const rightBadge = document.getElementById('rightHandBadge');

    leftBadge.classList.toggle('striking', hand === 'left');
    rightBadge.classList.toggle('striking', hand === 'right');
    leftBadge.textContent = hand === 'left' ? `มือซ้าย: ตี ${noteObj.id}` : 'มือซ้าย: รอจังหวะ';
    rightBadge.textContent = hand === 'right' ? `มือขวา: ตี ${noteObj.id}` : 'มือขวา: รอจังหวะ';

    document.getElementById('currentNoteDisplay').textContent = `ลูกระนาด: ${noteObj.name}`;
    ranadAudio.strikeBar(noteObj.freq);
  }

  noteSteps.forEach((bar, idx) => {
    const btn = document.createElement('button');
    btn.className = `ranad-bar-btn oct-${bar.oct}`;
    btn.dataset.noteId = bar.id;
    btn.title = bar.name;

    const heightPx = Math.round(146 - (idx * 2.4));
    btn.style.height = `${heightPx}px`;

    btn.innerHTML = `
      <span class="bar-cord"></span>
      <span class="bar-note-label">${bar.char}</span>
      <span class="bar-index-num">${bar.barNum}</span>
    `;

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const naturalHand = bar.barNum <= 10 ? 'left' : 'right';
      triggerRanadBar(bar, naturalHand);
    });

    ranadBarsGrid.appendChild(btn);
  });

  const keyMap = { a: 'ด', s: 'ร', d: 'ม', f: 'ฟ', g: 'ซ', h: 'ล', j: 'ท', k: 'ดํ', l: 'รํ', ';': 'มํ' };
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const mappedId = keyMap[e.key.toLowerCase()];
    if (mappedId) {
      const found = noteSteps.find(n => n.id === mappedId);
      if (found) triggerRanadBar(found);
    }
  });

  // ==========================================================================
  // 4. ระบบควบคุมความเร็ว (เริ่มต้น 3.0x = เร็วกว่าเดิม 3 เท่า, ปรับสดขณะเล่นได้)
  // ==========================================================================
  const BASE_BEAT_MS = 210; // ความเร็วฐาน 1.0x = 210ms -> 3.0x = 70ms ต่อจังหวะย่อย
  let speedMultiplier = 3.0;
  let songTimer = null;
  let beatPointer = 0;

  const speedSlider = document.getElementById('speedSlider');
  const speedMultiplierLabel = document.getElementById('speedMultiplierLabel');
  const playSongBtn = document.getElementById('playSongBtn');

  function getBeatIntervalMs() {
    return Math.max(35, Math.round(BASE_BEAT_MS / speedMultiplier));
  }

  function setSpeedMultiplier(newSpeed) {
    speedMultiplier = Math.max(0.5, Math.min(4.5, Math.round(newSpeed * 100) / 100));
    speedSlider.value = speedMultiplier;
    speedMultiplierLabel.textContent = `${speedMultiplier.toFixed(speedMultiplier % 1 === 0 ? 1 : 2)}x`;

    // อัปเดตไฮไลต์ปุ่ม Preset 1x / 2x / 3x / 4x
    document.querySelectorAll('.preset-speed-btn').forEach(btn => {
      const pVal = parseFloat(btn.dataset.speed);
      btn.classList.toggle('active', Math.abs(pVal - speedMultiplier) < 0.01);
    });

    if (songTimer) {
      // หากกำลังตีเพลงอยู่ ให้รีสตาร์ทตัวจับเวลาด้วยความเร็วใหม่ทันทีโดยไม่สะดุด
      clearInterval(songTimer);
      songTimer = setInterval(tickSongBeat, getBeatIntervalMs());
      playSongBtn.textContent = `⏸ กำลังตี (${speedMultiplier.toFixed(1)}x)...`;
    } else {
      playSongBtn.textContent = `▶ ตีเพลงอัตโนมัติ (${speedMultiplier.toFixed(1)}x)`;
    }
  }

  speedSlider.addEventListener('input', (e) => {
    setSpeedMultiplier(parseFloat(e.target.value));
  });

  document.getElementById('slowerBtn').addEventListener('click', () => {
    setSpeedMultiplier(speedMultiplier - 0.25);
  });

  document.getElementById('fasterBtn').addEventListener('click', () => {
    setSpeedMultiplier(speedMultiplier + 0.25);
  });

  document.querySelectorAll('.preset-speed-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setSpeedMultiplier(parseFloat(btn.dataset.speed));
    });
  });

  // ==========================================================================
  // 5. โน้ตเพลงเชิดต่อตัว (ทางระนาดเอก)
  // ==========================================================================
  const choetTorTuaSections = [
    {
      title: 'เที่ยวที่ ๑ (ขึ้นทำนองเชิดต่อตัว)',
      rows: [
        [ ['-', 'ซ', 'ซ', 'ซ'], ['-', 'ซ', 'ล', 'ดํ'], ['-', 'รํ', 'ดํ', 'ล'], ['ซ', 'ล', 'ดํ', 'รํ'], ['-', 'มํ', 'รํ', 'ดํ'], ['ล', 'ดํ', 'รํ', 'มํ'], ['-', 'ซํ', 'มํ', 'รํ'], ['ดํ', 'ล', 'ซ', 'ม'] ],
        [ ['-', 'ร', 'ม', 'ซ'], ['-', 'ล', 'ซ', 'ม'], ['-', 'ร', 'ด', 'ร'], ['ม', 'ซ', 'ล', 'ดํ'], ['-', 'รํ', 'ดํ', 'ล'], ['ซ', 'ม', 'ร', 'ด'], ['-', 'ร', 'ม', 'ซ'], ['-', 'ล', '-', 'ซ'] ]
      ]
    },
    {
      title: 'เที่ยวที่ ๒ (ทางเก็บกระชับ — สลับมือซ้ายขวา)',
      rows: [
        [ ['ซ', 'ล', 'ดํ', 'รํ'], ['มํ', 'รํ', 'ดํ', 'ล'], ['ซ', 'ม', 'ร', 'ม'], ['ซ', 'ล', 'ดํ', 'รํ'], ['มํ', 'ซํ', 'มํ', 'รํ'], ['ดํ', 'ล', 'ซ', 'ม'], ['ร', 'ม', 'ซ', 'ล'], ['ดํ', 'ล', 'ซ', 'ม'] ],
        [ ['ร', 'ม', 'ซ', 'ล'], ['ซ', 'ม', 'ร', 'ด'], ['ลฺ', 'ด', 'ร', 'ม'], ['ซ', 'ล', 'ดํ', 'รํ'], ['ดํ', 'ล', 'ซ', 'ม'], ['ร', 'ด', 'ลฺ', 'ซฺ'], ['ลฺ', 'ด', 'ร', 'ม'], ['-', 'ซ', '-', 'ซ'] ]
      ]
    },
    {
      title: 'ลูกจบ / ท่อนส่ง (เชิดรัวลงลูกตก)',
      rows: [
        [ ['-', 'ดํ', 'ล', 'ซ'], ['-', 'ม', 'ร', 'ด'], ['-', 'ร', 'ม', 'ซ'], ['ล', 'ดํ', 'รํ', 'มํ'], ['รํ', 'ดํ', 'ล', 'ซ'], ['ม', 'ร', 'ด', 'ลฺ'], ['ด', 'ร', 'ม', 'ซ'], ['-', 'ด', '-', 'ด'] ]
      ]
    }
  ];

  const songSheetGrid = document.getElementById('songSheetGrid');
  const timelineBeats = [];

  choetTorTuaSections.forEach(section => {
    const pill = document.createElement('div');
    pill.className = 'section-pill';
    pill.textContent = section.title;
    songSheetGrid.appendChild(pill);

    section.rows.forEach(rowMeasures => {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'sheet-row';

      rowMeasures.forEach(measureBeats => {
        const measureEl = document.createElement('div');
        measureEl.className = 'measure-cell';

        measureBeats.forEach((symbol, beatIdx) => {
          const span = document.createElement('span');
          const isRest = symbol === '-';
          const noteObj = isRest ? null : noteSteps.find(n => n.id === symbol);

          span.className = 'beat-char'
            + (isRest ? ' is-rest' : '')
            + (noteObj ? ` oct-${noteObj.oct}` : '');
          span.textContent = isRest ? '-' : noteObj.char;

          measureEl.appendChild(span);
          const preferredHand = beatIdx % 2 === 0 ? 'left' : 'right';
          timelineBeats.push({ charEl: span, measureEl, note: noteObj, isRest, preferredHand });
        });

        measureEl.addEventListener('click', () => {
          stopAutoSong();
          const startIdx = timelineBeats.findIndex(b => b.measureEl === measureEl);
          if (startIdx === -1) return;

          let step = 0;
          const runStep = () => {
            document.querySelectorAll('.beat-char').forEach(el => el.classList.remove('active-beat'));
            document.querySelectorAll('.measure-cell').forEach(el => el.classList.remove('active-measure'));

            if (step >= 4) {
              clearInterval(previewTimer);
              return;
            }

            const item = timelineBeats[startIdx + step];
            if (item) {
              item.measureEl.classList.add('active-measure');
              item.charEl.classList.add('active-beat');
              if (item.note) {
                triggerRanadBar(item.note, item.preferredHand);
              }
            }
            step++;
          };

          runStep();
          const previewTimer = setInterval(runStep, getBeatIntervalMs());
        });

        rowDiv.appendChild(measureEl);
      });

      songSheetGrid.appendChild(rowDiv);
    });
  });

  // ==========================================================================
  // 6. ระบบตีเพลงอัตโนมัติ (Auto-Play ความเร็ว 3 เท่า)
  // ==========================================================================
  function stopAutoSong() {
    if (songTimer) {
      clearInterval(songTimer);
      songTimer = null;
    }
    document.querySelectorAll('.beat-char').forEach(el => el.classList.remove('active-beat'));
    document.querySelectorAll('.measure-cell').forEach(el => el.classList.remove('active-measure'));
    document.getElementById('leftHandBadge').classList.remove('striking');
    document.getElementById('rightHandBadge').classList.remove('striking');
    playSongBtn.textContent = `▶ ตีเพลงอัตโนมัติ (${speedMultiplier.toFixed(1)}x)`;
  }

  function tickSongBeat() {
    if (beatPointer >= timelineBeats.length) {
      stopAutoSong();
      return;
    }

    document.querySelectorAll('.beat-char').forEach(el => el.classList.remove('active-beat'));
    document.querySelectorAll('.measure-cell').forEach(el => el.classList.remove('active-measure'));

    const b = timelineBeats[beatPointer];
    b.measureEl.classList.add('active-measure');
    b.charEl.classList.add('active-beat');

    if (b.note) {
      triggerRanadBar(b.note, b.preferredHand);
    }

    beatPointer++;
  }

  playSongBtn.addEventListener('click', () => {
    if (songTimer) {
      stopAutoSong();
      return;
    }

    playSongBtn.textContent = `⏸ กำลังตี (${speedMultiplier.toFixed(1)}x)...`;
    beatPointer = 0;

    tickSongBeat();
    songTimer = setInterval(tickSongBeat, getBeatIntervalMs());
  });

  document.getElementById('stopSongBtn').addEventListener('click', stopAutoSong);
});
