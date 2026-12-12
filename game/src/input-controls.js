'use strict';
/* input-controls.js — keyboard + click-to-walk, translated into game intents. */
(function (root) {
  const KEY_TO_DIRECTION = {
    ArrowUp: 'north', KeyW: 'north', ArrowRight: 'east', KeyD: 'east',
    ArrowDown: 'south', KeyS: 'south', ArrowLeft: 'west', KeyA: 'west',
  };
  function createInputControls(canvas, handlers) {
    const heldDirections = [];
    function pressDirection(name) {
      if (!heldDirections.includes(name)) heldDirections.push(name);
      handlers.onDirectionIntent(name);
    }
    function releaseDirection(name) {
      const at = heldDirections.indexOf(name);
      if (at >= 0) heldDirections.splice(at, 1);
    }
    window.addEventListener('keydown', (event) => {
      const direction = KEY_TO_DIRECTION[event.code];
      if (direction) { event.preventDefault(); if (!event.repeat) pressDirection(direction); return; }
      if (event.code === 'Space') { event.preventDefault(); if (!event.repeat) handlers.onWallCharge(); }
      else if (event.code === 'KeyM') handlers.onToggleMap();
      else if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPauseToggle();
      else if (event.code === 'Enter') handlers.onConfirm();
      else if (/^Digit[1-6]$/.test(event.code)) handlers.onSelectLevel(Number(event.code.slice(5)) - 1);
    });
    window.addEventListener('keyup', (event) => {
      const direction = KEY_TO_DIRECTION[event.code];
      if (direction) releaseDirection(direction);
    });
    // Losing focus must not leave a direction stuck down (the keyup would
    // never arrive): clear held keys and let the game auto-pause.
    window.addEventListener('blur', () => {
      heldDirections.length = 0;
      if (handlers.onWindowBlur) handlers.onWindowBlur();
    });
    function canvasPoint(event) {
      const rect = canvas.getBoundingClientRect();
      return { x: (event.clientX - rect.left) * canvas.width / rect.width,
        y: (event.clientY - rect.top) * canvas.height / rect.height };
    }
    canvas.addEventListener('pointerdown', (event) => {
      handlers.onCanvasClick(canvasPoint(event));
    });
    return {
      // Most recently pressed direction wins, so turns feel instant.
      currentDirection() {
        return heldDirections.length ? heldDirections[heldDirections.length - 1] : null;
      },
      clearHeld() { heldDirections.length = 0; },
    };
  }
  const api = { createInputControls, KEY_TO_DIRECTION };
  root.EMBER = root.EMBER || {};
  root.EMBER.input = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
