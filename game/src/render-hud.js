'use strict';
/* render-hud.js — top run bar (timer/steps/gems/hearts), the side panel with
   minimap, exit compass and tools, and every overlay screen. */
(function (root) {
  const world = () => root.EMBER.renderWorld;
  function pluralSteps(count) {
    return count + (count === 1 ? ' step' : ' steps');
  }
  function formatRunTime(seconds) {
    const whole = Math.floor(seconds);
    const m = Math.floor(whole / 60), s = whole % 60;
    return m + ':' + String(s).padStart(2, '0');
  }
  function panel(ctx, x, y, w, h, fill) {
    ctx.fillStyle = fill || '#f7ead0';
    world().roundedRect(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 2.5;
    world().roundedRect(ctx, x, y, w, h, 12); ctx.stroke();
  }
  function addButton(state, id, x, y, w, h) {
    state.buttons.push({ id, x, y, w, h });
  }
  function drawButton(ctx, state, id, x, y, w, h, label, primary) {
    ctx.fillStyle = primary ? '#147d74' : '#efe0ba';
    world().roundedRect(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = primary ? '#0d5c55' : '#8a6a35'; ctx.lineWidth = 2.5;
    world().roundedRect(ctx, x, y, w, h, 10); ctx.stroke();
    ctx.fillStyle = primary ? '#fff8e6' : '#5c3d02';
    ctx.font = 'bold ' + Math.min(21, h * 0.44) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + Math.min(21, h * 0.44) * 0.36);
    addButton(state, id, x, y, w, h);
  }
  function drawHeartIcon(ctx, cx, cy, s, filled) {
    ctx.fillStyle = filled ? '#e63950' : 'rgba(120,90,60,0.35)';
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.42);
    ctx.bezierCurveTo(cx - s * 0.62, cy - s * 0.05, cx - s * 0.34, cy - s * 0.52, cx, cy - s * 0.18);
    ctx.bezierCurveTo(cx + s * 0.34, cy - s * 0.52, cx + s * 0.62, cy - s * 0.05, cx, cy + s * 0.42);
    ctx.fill();
  }
  function statBlock(ctx, x, label, value, valueColor) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fd8cb';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(label, x, 26);
    ctx.fillStyle = valueColor || '#fff8e6';
    ctx.font = 'bold 27px Georgia, serif';
    ctx.fillText(value, x, 56);
  }
  function drawTopRunBar(ctx, state) {
    ctx.fillStyle = '#173f3a';
    ctx.fillRect(0, 0, 1280, 70);
    ctx.fillStyle = '#d9930d';
    ctx.fillRect(0, 70, 1280, 4);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 27px Georgia, serif';
    ctx.fillText('EMBERDEEP', 22, 36);
    ctx.fillStyle = '#cfe8df';
    ctx.font = '16px Georgia, serif';
    ctx.fillText('Level ' + (state.levelIndex + 1) + ' · ' + state.definition.name, 22, 59);
    const explorer = state.explorer;
    statBlock(ctx, 330, 'TIME', formatRunTime(state.elapsedSeconds));
    statBlock(ctx, 455, 'STEPS', String(explorer.steps));
    world().drawGem(ctx, 575, 38, 34, state.timeSeconds);
    statBlock(ctx, 600, 'GEMS', explorer.gems + '/' + state.gemTotal, '#ffd23f');
    statBlock(ctx, 715, 'SCORE', String(explorer.score), '#ffd23f');
    ctx.fillStyle = '#9fd8cb';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('HEARTS', 845, 26);
    for (let i = 0; i < explorer.maxHearts; i++) {
      drawHeartIcon(ctx, 862 + i * 34, 44, 30, i < explorer.hearts);
    }
    drawButton(ctx, state, 'map', 1052, 14, 86, 42, 'MAP  M', false);
    drawButton(ctx, state, 'mute', 1150, 14, 52, 42, state.audio.isMuted() ? 'OFF' : '♪', false);
    drawButton(ctx, state, 'pause', 1212, 14, 52, 42, '❚❚', false);
  }
  function drawExitCompass(ctx, state, cx, cy, radius) {
    const dx = state.maze.exit.x - state.explorer.x;
    const dy = state.maze.exit.y - state.explorer.y;
    const angle = Math.atan2(dy, dx);
    ctx.fillStyle = '#173f3a';
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#d9930d'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#9fd8cb';
    ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('N', cx, cy - radius + 15);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(radius * 0.72, 0); ctx.lineTo(-radius * 0.34, -radius * 0.3);
    ctx.lineTo(-radius * 0.12, 0); ctx.lineTo(-radius * 0.34, radius * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fff8e6';
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 6.29); ctx.fill();
  }
  function drawSidePanel(ctx, state) {
    const side = world().LAYOUT.sideRect;
    panel(ctx, side.x, side.y, side.w, side.h);
    const x = side.x + 18;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#173f3a';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText('MAP — FILLS AS YOU WALK', x, side.y + 32);
    const mapRect = { x, y: side.y + 44, w: side.w - 36, h: 192 };
    state.minimapRect = mapRect;
    root.EMBER.minimap.drawFogMap(ctx, state, mapRect.x, mapRect.y, mapRect.w, mapRect.h,
      { frame: true });
    addButton(state, 'minimap', mapRect.x, mapRect.y, mapRect.w, mapRect.h);
    ctx.fillStyle = '#7a5a20';
    ctx.font = '16px Georgia, serif';
    ctx.fillText(root.EMBER.minimap.exploredPercent(state) +
      '% explored · click map or press M', x, mapRect.y + mapRect.h + 24);
    // compass + objective row
    const rowY = mapRect.y + mapRect.h + 62;
    drawExitCompass(ctx, state, x + 42, rowY + 30, 40);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#173f3a';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText('EXIT COMPASS', x + 96, rowY + 18);
    ctx.font = '17px Georgia, serif';
    ctx.fillStyle = '#5c3d02';
    const dist = state.exitDistance;
    ctx.fillText(dist === null || dist === undefined
      ? 'A locked door bars the way'
      : dist === 0 ? 'At the gold portal!'
      : pluralSteps(dist) + ' to the gold portal', x + 96, rowY + 44);
    ctx.fillText('Par ' + formatRunTime(state.definition.parSeconds) +
      ' · grade S pace', x + 96, rowY + 68);
    // tools that change the route
    const toolsY = rowY + 104;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#173f3a';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText('TOOLS CHANGE YOUR ROUTE', x, toolsY);
    const explorer = state.explorer;
    let tx = x;
    for (const color of root.EMBER.levels.DOOR_COLORS) {
      const held = explorer.keys.has(color.id);
      ctx.globalAlpha = held ? 1 : 0.28;
      world().drawKey(ctx, tx + 16, toolsY + 34, 32, color, state.timeSeconds);
      ctx.globalAlpha = 1;
      tx += 38;
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5c3d02';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('Keys open doors', tx + 8, toolsY + 42);
    world().drawItem(ctx, { kind: 'charge' }, x + 20, toolsY + 80, 42, state.timeSeconds);
    ctx.textAlign = 'left';
    ctx.fillText('Wall charges ×' + explorer.charges + ' — SPACE blasts', x + 48, toolsY + 88);
    world().drawItem(ctx, { kind: 'torch' }, x + 20, toolsY + 118, 42, state.timeSeconds);
    ctx.textAlign = 'left';
    ctx.fillText(explorer.torchLevel > 0
      ? 'Torch lit — wider reveal ×' + explorer.torchLevel
      : 'Find a torch — wider reveal', x + 48, toolsY + 126);
    world().drawItem(ctx, { kind: 'boots' }, x + 20, toolsY + 156, 42, state.timeSeconds);
    ctx.textAlign = 'left';
    ctx.fillText(explorer.bootsFor > 0
      ? 'Swift boots! ' + Math.ceil(explorer.bootsFor) + 's of speed'
      : 'Swift boots — burst of speed', x + 48, toolsY + 164);
    // level select
    const levelY = side.y + side.h - 58;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#173f3a';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('DEPTH', x, levelY + 26);
    for (let i = 0; i < 6; i++) {
      const bx = x + 62 + i * 38;
      const current = i === state.levelIndex;
      const cleared = state.clearedLevels.has(i);
      ctx.fillStyle = current ? '#147d74' : (cleared ? '#ffd23f' : '#efe0ba');
      world().roundedRect(ctx, bx, levelY, 34, 38, 8); ctx.fill();
      ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 2;
      world().roundedRect(ctx, bx, levelY, 34, 38, 8); ctx.stroke();
      ctx.fillStyle = current ? '#fff8e6' : '#5c3d02';
      ctx.font = 'bold 19px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(cleared && !current ? '✓' : String(i + 1), bx + 17, levelY + 26);
      ctx.textAlign = 'left';
      addButton(state, 'level-' + i, bx, levelY, 34, 38);
    }
  }
  function drawBottomHintBar(ctx, state) {
    ctx.fillStyle = '#173f3a';
    ctx.fillRect(0, 762, 1280, 38);
    ctx.fillStyle = '#cfe8df';
    ctx.font = '17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.hintText ||
      'WASD / arrows to walk · click a corridor to pathfind · SPACE wall-charge · M big map · avoid sentries & spikes',
      640, 787);
  }
  function overlayPanel(ctx, w, h) {
    ctx.fillStyle = 'rgba(14,43,39,0.48)';
    ctx.fillRect(0, 0, 1280, 800);
    const x = (1280 - w) / 2, y = (800 - h) / 2;
    panel(ctx, x, y, w, h);
    return { x, y };
  }
  function drawTitleScreen(ctx, state) {
    const { x, y } = overlayPanel(ctx, 720, 520);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#173f3a';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('EMBERDEEP', 640, y + 96);
    ctx.fillStyle = '#b5760a';
    ctx.font = 'italic 27px Georgia, serif';
    ctx.fillText('— The Sunken Maze —', 640, y + 138);
    ctx.fillStyle = '#5c3d02';
    ctx.font = '21px Georgia, serif';
    const lines = [
      'Six seeded mazes sink deeper: bigger halls, more sentries,',
      'more locked doors. Your map fills in as you walk —',
      'follow the gold compass to the exit portal.',
      '',
      'Keys open matching doors · wall-charges blast shortcuts',
      'Torches widen your reveal · dead ends hide the best gems',
      'Wrong turns cost hearts. The run is timed and counted.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, y + 190 + i * 31));
    drawButton(ctx, state, 'play', 640 - 150, y + 428, 300, 58,
      '▶  ENTER THE MAZE', true);
    void x;
  }
  function resultStat(ctx, x, y, label, value) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7a5a20';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = '#173f3a';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(value, x, y + 40);
  }
  function drawLevelComplete(ctx, state) {
    const result = state.result;
    const { y } = overlayPanel(ctx, 700, 462);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b5760a';
    ctx.font = 'bold 48px Georgia, serif';
    ctx.fillText('★ LEVEL COMPLETE ★', 640, y + 74);
    ctx.fillStyle = '#5c3d02';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText(state.definition.name + ' cleared — the portal sings', 640, y + 110);
    // grade medallion
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.arc(640, y + 182, 46, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#8a5c05'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#5c3d02';
    ctx.font = 'bold 56px Georgia, serif';
    ctx.fillText(result.grade, 640, y + 202);
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('GRADE', 640, y + 248);
    resultStat(ctx, 400, y + 292, 'TIME', formatRunTime(result.seconds));
    resultStat(ctx, 550, y + 292, 'STEPS', String(result.steps));
    resultStat(ctx, 700, y + 292, 'GEMS', result.gems + '/' + result.gemTotal);
    resultStat(ctx, 850, y + 292, 'SCORE', String(result.score));
    ctx.fillStyle = '#7a5a20';
    ctx.font = '18px Georgia, serif';
    ctx.fillText('Map explored ' + result.explored + '% · ' +
      (result.hearts === 1 ? '1 heart' : result.hearts + ' hearts') +
      ' left · par ' + formatRunTime(state.definition.parSeconds), 640, y + 366);
    const last = state.levelIndex >= 5;
    drawButton(ctx, state, last ? 'campaign' : 'next', 640 - 290, y + 388, 272, 54,
      last ? '★ CLAIM THE HEART' : 'NEXT DEPTH  ▶', true);
    drawButton(ctx, state, 'replay', 640 + 18, y + 388, 272, 54, 'REPLAY LEVEL', false);
  }
  function drawGameOver(ctx, state) {
    const { y } = overlayPanel(ctx, 680, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a11f36';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('THE DEEP KEEPS YOU', 640, y + 100);
    ctx.fillStyle = '#5c3d02';
    ctx.font = '22px Georgia, serif';
    ctx.fillText('Sentries and spikes took your last heart in', 640, y + 150);
    ctx.fillText(state.definition.name + ' after ' + formatRunTime(state.elapsedSeconds) +
      ' and ' + state.explorer.steps + ' steps.', 640, y + 184);
    ctx.fillText('Gems gathered: ' + state.explorer.gems + '/' + state.gemTotal +
      ' · map explored ' + root.EMBER.minimap.exploredPercent(state) + '%', 640, y + 228);
    drawButton(ctx, state, 'retry', 640 - 290, y + 300, 270, 56, '↻  TRY AGAIN', true);
    drawButton(ctx, state, 'menu', 640 + 20, y + 300, 270, 56, 'TITLE SCREEN', false);
  }
  function drawCampaignWin(ctx, state) {
    const { y } = overlayPanel(ctx, 780, 500);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b5760a';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('★ HEART OF EMBERDEEP ★', 640, y + 92);
    ctx.fillStyle = '#5c3d02';
    ctx.font = '23px Georgia, serif';
    ctx.fillText(state.clearedLevels.size >= 6
      ? 'You walked every sunken hall and came back with the ember.'
      : 'The deepest hall is yours — ' + state.clearedLevels.size +
        ' of 6 depths cleared so far.', 640, y + 142);
    resultStat(ctx, 430, y + 210, 'CAMPAIGN SCORE', String(state.campaignScore));
    resultStat(ctx, 640, y + 210, 'DEPTHS CLEARED', state.clearedLevels.size + '/6');
    resultStat(ctx, 850, y + 210, 'FINAL GRADE', state.result ? state.result.grade : 'S');
    ctx.font = '20px Georgia, serif';
    ctx.fillText('Replay any depth from the DEPTH buttons to chase grade S', 640, y + 330);
    ctx.fillText('and every last dead-end gem.', 640, y + 362);
    drawButton(ctx, state, 'menu', 640 - 150, y + 404, 300, 56, 'TITLE SCREEN', true);
  }
  function drawPauseOverlay(ctx, state) {
    const { y } = overlayPanel(ctx, 520, 340);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#173f3a';
    ctx.font = 'bold 48px Georgia, serif';
    ctx.fillText('PAUSED', 640, y + 96);
    ctx.fillStyle = '#5c3d02';
    ctx.font = '20px Georgia, serif';
    ctx.fillText('The sentries hold their breath…', 640, y + 140);
    drawButton(ctx, state, 'resume', 640 - 140, y + 190, 280, 54, '▶  RESUME', true);
    drawButton(ctx, state, 'menu', 640 - 140, y + 258, 280, 54, 'TITLE SCREEN', false);
  }
  function drawHud(ctx, state) {
    state.buttons = [];
    drawTopRunBar(ctx, state);
    drawSidePanel(ctx, state);
    drawBottomHintBar(ctx, state);
    if (state.screen === 'title') drawTitleScreen(ctx, state);
    else if (state.screen === 'complete') drawLevelComplete(ctx, state);
    else if (state.screen === 'gameover') drawGameOver(ctx, state);
    else if (state.screen === 'campaign') drawCampaignWin(ctx, state);
    else if (state.screen === 'paused') drawPauseOverlay(ctx, state);
    if (state.showBigMap && state.screen === 'playing') {
      root.EMBER.minimap.drawBigMapOverlay(ctx, state, state.timeSeconds);
    }
  }
  const api = { drawHud, formatRunTime, drawButton };
  root.EMBER = root.EMBER || {};
  root.EMBER.hud = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
