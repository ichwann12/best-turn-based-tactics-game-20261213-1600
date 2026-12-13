/* input.js — mouse and keyboard: every way to command a captain. */
"use strict";
var GC = window.GC || (window.GC = {});

GC.Input = {
  canvasPoint: function (event) {
    var rect = GC.Game.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (1280 / rect.width),
      y: (event.clientY - rect.top) * (720 / rect.height)
    };
  },

  tileAtPoint: function (point) {
    var tx = Math.floor((point.x - GC.BOARD_X) / GC.TILE);
    var ty = Math.floor((point.y - GC.BOARD_Y) / GC.TILE);
    if (GC.inBounds(tx, ty)) return { x: tx, y: ty };
    return null;
  },

  buttonAtPoint: function (point) {
    for (var i = GC.buttons.length - 1; i >= 0; i--) {
      var b = GC.buttons[i];
      if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
        return b;
      }
    }
    return null;
  },

  onClick: function (event) {
    GC.Audio.ensure();
    var point = GC.Input.canvasPoint(event);
    var button = GC.Input.buttonAtPoint(point);
    if (button) {
      if (button.enabled) GC.Game.pressButton(button.id);
      return;
    }
    var tile = GC.Input.tileAtPoint(point);
    if (tile) GC.Game.clickTile(tile.x, tile.y);
  },

  onMove: function (event) {
    var point = GC.Input.canvasPoint(event);
    GC.Game.state.hover = GC.Input.tileAtPoint(point);
  },

  onKey: function (event) {
    var game = GC.Game, s = game.state;
    var key = event.key;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Tab"].indexOf(key) >= 0) {
      event.preventDefault();
    }
    GC.Audio.ensure();
    if (key === "m" || key === "M") { game.pressButton("mute"); return; }
    if (key === "h" || key === "H") { s.help = !s.help; return; }
    if (s.help) {
      if (key === "Escape" || key === "Enter") s.help = false;
      return;
    }
    if (s.screen === "title") {
      if (key >= "1" && key <= "3") game.pressButton("mission" + (+key - 1));
      return;
    }
    if (s.screen === "boon") {
      if (key >= "1" && key <= "3") game.pressButton("boon" + (+key - 1));
      return;
    }
    if (s.screen === "victory" || s.screen === "defeat") {
      if (key === "Enter") game.pressButton(s.screen === "defeat" ? "retry" : "title");
      return;
    }
    if (s.screen !== "battle") return;

    var cursor = s.cursor || { x: 0, y: 0 };
    if (key === "ArrowLeft") cursor.x = Math.max(0, cursor.x - 1);
    else if (key === "ArrowRight") cursor.x = Math.min(GC.COLS - 1, cursor.x + 1);
    else if (key === "ArrowUp") cursor.y = Math.max(0, cursor.y - 1);
    else if (key === "ArrowDown") cursor.y = Math.min(GC.ROWS - 1, cursor.y + 1);
    else if (key === "Enter" || key === " ") {
      if (s.mode === "forecast") game.confirmForecast();
      else game.clickTile(cursor.x, cursor.y);
    }
    else if (key === "Escape") {
      s.mode = "idle"; s.forecast = null; s.abilityTiles = null;
    }
    else if (key === "Tab") game.selectNextCaptain();
    else if (key === "u" || key === "U") game.undoMove();
    else if (key === "w" || key === "W") game.waitUnit();
    else if (key === "e" || key === "E") game.endTurn();
    else if (key === "a" || key === "A" || key === "f" || key === "F") game.beginAbility();
    else if (key >= "1" && key <= "5") {
      var crew = s.units.filter(function (u) { return u.team === "player" && u.hp > 0; });
      var pick = crew[+key - 1];
      if (pick && !pick.acted) { game.selectUnit(pick); GC.Audio.select(); }
    }
    s.hover = { x: cursor.x, y: cursor.y };
  },

  attach: function () {
    var canvas = GC.Game.canvas;
    canvas.addEventListener("click", GC.Input.onClick);
    canvas.addEventListener("mousemove", GC.Input.onMove);
    canvas.addEventListener("touchstart", function (event) {
      if (event.touches.length) {
        GC.Input.onMove(event.touches[0]);
        GC.Input.onClick(event.touches[0]);
      }
      event.preventDefault();
    }, { passive: false });
    window.addEventListener("keydown", GC.Input.onKey);
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", function () { GC.Input.attach(); });
} else {
  GC.Input.attach();
}
