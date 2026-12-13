/* missions.js — three sky-island battles, escalating, plus boons. */
"use strict";
var GC = window.GC || (window.GC = {});

GC.MISSIONS = [
  {
    name: "Mission 1 — The Ropebridge Toll",
    short: "Ropebridge Toll",
    objective: "Defeat the Hollow Fleet toll-keepers",
    briefing: "Corsairs tax every bridge over the Shattered Sky. Five captains, one chart, no toll.",
    grid: [
      "..o...^...",
      "....~~....",
      ".^..~~..o.",
      "....==....",
      "..o.~~..*.",
      "....~~....",
      ".s..~~.^..",
      "...o....,."
    ],
    players: [[1, 6], [0, 4], [1, 3], [0, 6], [2, 5]],
    enemies: [
      ["corsair", 7, 3], ["corsair", 8, 5], ["sniper", 9, 1],
      ["acolyte", 7, 6], ["corsair", 6, 2]
    ],
    wind: { dir: 0, str: 1 }
  },
  {
    name: "Mission 2 — Vents of the Drifting Market",
    short: "Drifting Market",
    objective: "Rout the market raiders — mind the storm vents",
    briefing: "Storm vents shove anyone who ends a move on them. Shove raiders off the market isles.",
    grid: [
      ".^..~~..o.",
      "....~~....",
      "..*.==..^.",
      ".o..~~....",
      "....~~..o.",
      "..^.*=....",
      "....~~..s.",
      ".o..~~...."
    ],
    players: [[1, 4], [0, 2], [1, 6], [0, 5], [2, 3]],
    enemies: [
      ["corsair", 6, 3], ["sniper", 8, 2], ["brute", 7, 5],
      ["acolyte", 9, 4], ["corsair", 6, 6], ["sniper", 9, 0]
    ],
    wind: { dir: 0, str: 2 }
  },
  {
    name: "Mission 3 — The Tempest Warden's Crown",
    short: "Tempest Crown",
    objective: "Break the Tempest Warden — dodge the telegraphed tempest",
    briefing: "The Warden marks a 3×3 patch each round, then calls the storm down on it. Move, or fall.",
    grid: [
      "..^....^..",
      ".o..~~..o.",
      "....~~....",
      "..*.==.*..",
      "....~~....",
      ".^..~~..^.",
      "....~~..s.",
      "..o....o.."
    ],
    players: [[1, 5], [0, 3], [1, 2], [0, 6], [2, 4]],
    enemies: [
      ["wardenBoss", 8, 3], ["brute", 7, 5], ["sniper", 9, 1],
      ["acolyte", 7, 2], ["corsair", 6, 4], ["corsair", 8, 6]
    ],
    wind: { dir: 2, str: 2 }
  }
];

/* Between missions: pick one boon, keep it for the campaign. */
GC.BOONS = [
  { id: "hull", icon: "⛵", title: "Reinforced Hulls", text: "Every captain +4 max HP, healed 4 now." },
  { id: "sails", icon: "🌀", title: "Tailwind Sails", text: "Every captain +1 move. The sky approves." },
  { id: "charts", icon: "🧭", title: "True Galecharts", text: "Every captain +8% hit. Wind, read perfectly." },
  { id: "powder", icon: "✦", title: "Storm Powder", text: "Every captain +2 damage on every strike." },
  { id: "feast", icon: "🍲", title: "Skyport Feast", text: "Heal the whole crew to full before sailing on." },
  { id: "rigging", icon: "🪢", title: "Swift Rigging", text: "Abilities recharge 1 round faster (min 1)." }
];

GC.boonChoicesFor = function (missionIdx) {
  var start = (missionIdx * 2) % GC.BOONS.length;
  return [GC.BOONS[start], GC.BOONS[(start + 1) % GC.BOONS.length], GC.BOONS[(start + 3) % GC.BOONS.length]];
};
