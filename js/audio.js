/**
 * 梅岡 3D 校園互動音訊引擎（基於 Tone.js 程式化即時合成，零外部音檔依賴）
 * 提供：
 * 1. 經典西敏寺四音校園鐘聲（Westminster Chimes）
 * 2. 梅岡環境音景（微風粉紅噪音濾波 + 隨機清脆鳥鳴合成）
 * 3. 建築選取和弦、人物揮手互動音效、學生專車進站提示音、UI 微回饋音效
 */

export class CampusAudioEngine {
  constructor() {
    this.enabled = false;
    this.initialized = false;
    this.Tone = null;
    this.bellSynth = null;
    this.uiSynth = null;
    this.voiceSynth = null;
    this.windNoise = null;
    this.windFilter = null;
    this.birdTimer = null;
  }

  async init() {
    if (this.initialized) return true;
    const Tone = window.Tone;
    if (!Tone) {
      console.warn("Tone.js 尚未載入，略過音訊初始化");
      return false;
    }
    this.Tone = Tone;
    await Tone.start();

    const masterLimiter = new Tone.Limiter(-3).toDestination();
    const reverb = new Tone.Reverb({ decay: 2.8, wet: 0.35 }).connect(masterLimiter);

    // 1. 校園銅鐘合成器
    this.bellSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle8" },
      envelope: { attack: 0.015, decay: 1.4, sustain: 0.15, release: 2.2 },
      volume: -10,
    }).connect(reverb);

    // 2. UI 與導覽和弦合成器
    this.uiSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "sine" },
      envelope: { attack: 0.008, decay: 0.22, sustain: 0.04, release: 0.35 },
      volume: -14,
    }).connect(reverb);

    // 3. 人物互動清脆合成器
    this.voiceSynth = new Tone.FMSynth({
      harmonicity: 2.5,
      modulationIndex: 4,
      oscillator: { type: "sine" },
      envelope: { attack: 0.01, decay: 0.18, sustain: 0.05, release: 0.25 },
      volume: -13,
    }).connect(reverb);

    // 4. 梅岡台地微風環境音
    this.windFilter = new Tone.AutoFilter({
      frequency: 0.18,
      baseFrequency: 180,
      octaves: 2.2,
    })
      .connect(masterLimiter)
      .start();

    this.windNoise = new Tone.Noise({
      type: "pink",
      volume: -34,
    }).connect(this.windFilter);

    this.initialized = true;
    return true;
  }

  async toggle() {
    if (!this.initialized) {
      const ok = await this.init();
      if (!ok) return false;
    }
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.windNoise?.start();
      this._startAmbientBirds();
      this.playFocusZone("admin_center");
    } else {
      this.windNoise?.stop();
      this._stopAmbientBirds();
    }
    return this.enabled;
  }

  _startAmbientBirds() {
    this._stopAmbientBirds();
    this.birdTimer = window.setInterval(() => {
      if (!this.enabled || !this.Tone || document.hidden) return;
      if (Math.random() > 0.55) return;
      const now = this.Tone.now();
      const notes = ["E6", "G6", "A6", "B6", "D7"];
      const n1 = notes[Math.floor(Math.random() * notes.length)];
      const n2 = notes[Math.floor(Math.random() * notes.length)];
      this.uiSynth.triggerAttackRelease(n1, "32n", now, 0.18);
      this.uiSynth.triggerAttackRelease(n2, "32n", now + 0.09, 0.15);
    }, 5200);
  }

  _stopAmbientBirds() {
    if (this.birdTimer) {
      clearInterval(this.birdTimer);
      this.birdTimer = null;
    }
  }

  playClick() {
    if (!this.enabled || !this.Tone) return;
    this.uiSynth.triggerAttackRelease("C6", "32n", this.Tone.now(), 0.25);
  }

  playFocusZone(zoneId) {
    if (!this.enabled || !this.Tone) return;
    const chordMap = {
      gate_transport: ["D4", "A4", "F#5"],
      admin_center: ["C4", "G4", "E5"],
      student_health: ["F4", "A4", "C5", "E5"],
      library_counseling: ["A3", "E4", "C5", "G5"],
      tech_workshop: ["E4", "B4", "G#5"],
      sports_honor: ["G4", "B4", "D5", "G5"],
    };
    const chord = chordMap[zoneId] || ["C4", "E4", "G4"];
    const now = this.Tone.now();
    chord.forEach((note, idx) => {
      this.uiSynth.triggerAttackRelease(note, "8n", now + idx * 0.055, 0.35);
    });
  }

  playCharacterGreet(pitchOffset = 0) {
    if (!this.enabled || !this.Tone) return;
    const base = ["C5", "E5", "G5", "A5"];
    const shift = Math.abs(pitchOffset) % 2;
    const now = this.Tone.now();
    this.voiceSynth.triggerAttackRelease(base[0 + shift], "16n", now, 0.5);
    this.voiceSynth.triggerAttackRelease(base[2 + shift], "12n", now + 0.11, 0.6);
  }

  playBusHorn() {
    if (!this.enabled || !this.Tone) return;
    const now = this.Tone.now();
    this.bellSynth.triggerAttackRelease(["F3", "A3"], "16n", now, 0.45);
    this.bellSynth.triggerAttackRelease(["F3", "A3"], "8n", now + 0.16, 0.5);
  }

  async playSchoolChime() {
    if (!this.initialized) {
      const ok = await this.init();
      if (!ok) return;
      this.enabled = true;
      this.windNoise?.start();
      this._startAmbientBirds();
    }
    if (!this.Tone) return;
    // 經典台灣校園西敏寺鐘聲前奏：Mi - Do - Re - Sol(低) | Sol(低) - Re - Mi - Do
    const melody = [
      { note: "E5", time: 0.0, dur: "4n" },
      { note: "C5", time: 0.42, dur: "4n" },
      { note: "D5", time: 0.84, dur: "4n" },
      { note: "G4", time: 1.26, dur: "2n" },
      { note: "G4", time: 2.1, dur: "4n" },
      { note: "D5", time: 2.52, dur: "4n" },
      { note: "E5", time: 2.94, dur: "4n" },
      { note: "C5", time: 3.36, dur: "2n" },
    ];
    const now = this.Tone.now();
    for (const step of melody) {
      this.bellSynth.triggerAttackRelease(step.note, step.dur, now + step.time, 0.65);
    }
  }
}
