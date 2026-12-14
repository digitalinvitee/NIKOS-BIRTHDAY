// ==========================================
// MUSIC BOX
// An original music-box waltz written for this invitation and played live with Web Audio,
// so there is no audio file to download and no licence to worry about.
// ==========================================

(() => {
  const BEAT = 60 / 104;          // waltz tempo, seconds per beat
  const VOLUME = 0.32;

  // melody: [midi note, beats]; 3 beats a bar, 16 bars
  const MELODY = [
    [76, 1], [79, 1], [84, 1],          // C
    [83, 2], [79, 1],                   // G
    [81, 1], [84, 1], [88, 1],          // Am
    [86, 2], [83, 1],                   // Em
    [84, 1], [81, 1], [77, 1],          // F
    [79, 1], [76, 1], [84, 1],          // C
    [77, 1], [81, 1], [86, 1],          // Dm
    [83, 2], [79, 0.5], [81, 0.5],      // G
    [76, 1], [79, 1], [84, 1],          // C
    [83, 2], [86, 1],                   // G
    [88, 2], [84, 1],                   // Am
    [81, 2], [79, 1],                   // F
    [81, 1], [79, 1], [77, 1],          // F
    [76, 1], [79, 1], [84, 1],          // C
    [83, 1], [86, 1], [83, 1],          // G
    [84, 3]                             // C
  ];

  // one chord per bar: bass note, then two soft chord tones on beats 2 and 3
  const CHORDS = [
    [48, 64, 67], [43, 62, 67], [45, 64, 69], [40, 64, 67],
    [41, 65, 69], [48, 64, 67], [50, 65, 69], [43, 62, 65],
    [48, 64, 67], [43, 62, 67], [45, 64, 69], [41, 65, 69],
    [41, 65, 69], [48, 64, 67], [43, 62, 65], [48, 64, 67]
  ];

  const LOOP_BEATS = CHORDS.length * 3;

  let ctx = null;
  let master = null;
  let reverb = null;
  let timer = null;
  let loopStart = 0;
  let nextBeat = 0;
  let events = [];
  let playing = false;

  const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  // every note of one loop, as {beat, midi, gain}
  function buildEvents() {
    const list = [];
    let beat = 0;
    MELODY.forEach(([midi, beats]) => {
      list.push({ beat, midi, gain: 0.34 });
      beat += beats;
    });
    CHORDS.forEach(([bass, a, b], bar) => {
      const start = bar * 3;
      list.push({ beat: start, midi: bass + 12, gain: 0.2 });
      [a, b].forEach((midi) => {
        list.push({ beat: start + 1, midi, gain: 0.07 });
        list.push({ beat: start + 2, midi, gain: 0.06 });
      });
    });
    return list.sort((x, y) => x.beat - y.beat);
  }

  // a small hall made from decaying noise
  function makeReverb() {
    const seconds = 2.2;
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = impulse;
    return conv;
  }

  // a music-box tine: a bright attack that rings out, plus a faint metallic partial
  function tine(time, midi, gain) {
    const f = freq(midi);
    const out = ctx.createGain();
    out.gain.value = gain;
    out.connect(master);
    out.connect(reverb);

    const partials = [
      [1, 1, 1.9],
      [2, 0.22, 0.7],
      [5.4, 0.05, 0.12]
    ];

    partials.forEach(([ratio, amp, decay]) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f * ratio;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.exponentialRampToValueAtTime(amp, time + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, time + decay);
      osc.connect(env).connect(out);
      osc.start(time);
      osc.stop(time + decay + 0.05);
    });
  }

  // look a little ahead and schedule whatever falls inside that window
  function schedule() {
    const ahead = ctx.currentTime + 0.25;
    while (true) {
      const loop = Math.floor(nextBeat / events.length);
      const ev = events[nextBeat % events.length];
      const time = loopStart + (loop * LOOP_BEATS + ev.beat) * BEAT;
      if (time > ahead) break;
      if (time >= ctx.currentTime - 0.05) {
        // tiny timing and level variation so it sounds played, not printed
        tine(time + Math.random() * 0.012, ev.midi, ev.gain * (0.9 + Math.random() * 0.2));
      }
      nextBeat++;
    }
  }

  function init() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;

    // iOS: play even when the ring/silent switch is on
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch (e) { /* not supported */ }

    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    reverb = makeReverb();
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    reverb.connect(wet).connect(ctx.destination);

    events = buildEvents();
    return true;
  }

  function fadeTo(value, seconds) {
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(value, now + seconds);
  }

  function play() {
    if (!ctx && !init()) return false;
    ctx.resume();
    if (!timer) {
      loopStart = ctx.currentTime + 0.15;
      nextBeat = 0;
      schedule();
      timer = setInterval(schedule, 60);
    }
    fadeTo(VOLUME, 1.2);
    playing = true;
    return true;
  }

  function pause() {
    if (!ctx) return;
    playing = false;
    fadeTo(0, 0.4);
    setTimeout(() => {
      if (playing) return;
      clearInterval(timer);
      timer = null;
      ctx.suspend();
    }, 450);
  }

  // stop in a background tab, carry on when the guest comes back
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !playing) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });

  window.NikoMusic = {
    play,
    pause,
    get playing() { return playing; }
  };
})();
