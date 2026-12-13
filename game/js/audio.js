/* audio.js — tiny WebAudio synth: no files, no network, mute with M. */
"use strict";
var GC = window.GC || (window.GC = {});

GC.Audio = {
  ctx: null,
  muted: false,

  ensure: function () {
    if (!this.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  },

  tone: function (freq, dur, type, gain, slideTo) {
    if (this.muted) return;
    var ctx = this.ensure();
    if (!ctx) return;
    var osc = ctx.createOscillator(), amp = ctx.createGain();
    var t = ctx.currentTime;
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    amp.gain.setValueAtTime(gain || 0.08, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp); amp.connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  },

  noise: function (dur, gain, filterFreq) {
    if (this.muted) return;
    var ctx = this.ensure();
    if (!ctx) return;
    var len = Math.floor(ctx.sampleRate * dur);
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = "bandpass"; filter.frequency.value = filterFreq || 900;
    var amp = ctx.createGain(); amp.gain.value = gain || 0.12;
    src.connect(filter); filter.connect(amp); amp.connect(ctx.destination);
    src.start();
  },

  select: function () { this.tone(660, 0.07, "triangle", 0.05); },
  move: function () { this.noise(0.16, 0.05, 500); this.tone(220, 0.12, "sine", 0.03, 330); },
  attack: function () { this.noise(0.14, 0.12, 1800); this.tone(520, 0.12, "sawtooth", 0.04, 180); },
  hit: function () { this.tone(140, 0.18, "square", 0.07, 70); this.noise(0.12, 0.1, 700); },
  miss: function () { this.noise(0.22, 0.07, 2400); },
  heal: function () { this.tone(523, 0.16, "sine", 0.06); this.tone(784, 0.22, "sine", 0.05); },
  lightning: function () { this.noise(0.3, 0.16, 3200); this.tone(90, 0.3, "sawtooth", 0.08, 45); },
  fall: function () { this.tone(700, 0.55, "sine", 0.07, 90); },
  turn: function () { this.tone(392, 0.12, "triangle", 0.06); this.tone(587, 0.16, "triangle", 0.05); },
  victory: function () {
    var notes = [523, 659, 784, 1047];
    for (var i = 0; i < notes.length; i++) {
      (function (self, f, d) { setTimeout(function () { self.tone(f, 0.28, "triangle", 0.07); }, d); })(this, notes[i], i * 130);
    }
  },
  defeat: function () { this.tone(330, 0.4, "triangle", 0.07, 196); }
};
