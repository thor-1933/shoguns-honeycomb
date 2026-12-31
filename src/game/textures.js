import * as THREE from 'three';

function makeTex(size, drawFn, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

export function createHoneycombFloorTexture() {
  return makeTex(512, (ctx, s) => {
    // Bright warm Japanese Tatami / sunlit wooden deck planks
    ctx.fillStyle = '#e8c98e';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? 'rgba(210, 165, 95, 0.25)' : 'rgba(255, 240, 200, 0.22)';
      ctx.fillRect(0, y, s, 30);
      ctx.fillStyle = 'rgba(130, 88, 42, 0.28)';
      ctx.fillRect(0, y + 30, s, 2);
    }
    // Subtle wood grain streaks
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = 'rgba(155, 108, 52, 0.12)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 45, 2);
    }
  }, 2, 2);
}

export function createHoneycombWallTexture() {
  return makeTex(512, (ctx, s) => {
    // Rich sunlit Shogun Castle golden-amber honeycomb wall panels!
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, '#f7c948');
    grad.addColorStop(0.65, '#e2a328');
    grad.addColorStop(1, '#c4831a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    // True geometric 6-sided golden honeycomb grid (crisp hexagons, never stretched ovals!)
    const r = 34;
    const dx = r * 1.732;
    const dy = r * 1.5;
    ctx.lineWidth = 4;
    for (let row = -1; row < s / dy + 2; row++) {
      for (let col = -1; col < s / dx + 2; col++) {
        const cx = col * dx + (row % 2 === 0 ? 0 : dx / 2);
        const cy = row * dy;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = ((60 * k - 30) * Math.PI) / 180;
          const hx = cx + Math.cos(a) * (r - 2);
          const hy = cy + Math.sin(a) * (r - 2);
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fillStyle = (row + col) % 2 === 0 ? 'rgba(255, 240, 175, 0.14)' : 'rgba(155, 92, 10, 0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(138, 76, 8, 0.34)';
        ctx.stroke();
      }
    }

    // Ornate Japanese crimson lacquer ceiling beam + rich dark-wood wainscot baseboard!
    ctx.fillStyle = '#94211b';
    ctx.fillRect(0, 0, s, 36);
    ctx.fillStyle = '#f6c445';
    ctx.fillRect(0, 36, s, 7);
    ctx.fillStyle = '#3b1e0e';
    ctx.fillRect(0, 43, s, 8);

    // Lower wooden wainscot paneling
    ctx.fillStyle = '#5c2d16';
    ctx.fillRect(0, s - 82, s, 82);
    ctx.fillStyle = '#3b1b0c';
    ctx.fillRect(0, s - 88, s, 8);
    ctx.fillStyle = '#d99a26';
    ctx.fillRect(0, s - 78, s, 4);
    for (let x = 24; x < s; x += 64) {
      ctx.strokeStyle = 'rgba(255, 210, 120, 0.2)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, s - 66, 44, 50);
    }
  });
}

export function createShojiDoorTexture(isGold = false) {
  return makeTex(512, (ctx, s) => {
    // Rich translucent warm Japanese Shoji paper gradient
    const bg = ctx.createLinearGradient(0, 0, 0, s);
    if (isGold) {
      bg.addColorStop(0, '#fff4b8');
      bg.addColorStop(1, '#ffd24d');
    } else {
      bg.addColorStop(0, '#fffdf5');
      bg.addColorStop(1, '#f2e4c4');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    // Subtle paper fiber grain
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = 'rgba(180, 145, 95, 0.08)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 26, 2);
    }

    // Crisp lacquered wooden outer frame & shoji lattice muntins
    const frameCol = isGold ? '#b56c10' : '#6e3d1e';
    const trimCol = isGold ? '#ffe375' : '#9c5c30';
    ctx.strokeStyle = frameCol;
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, s - 22, s - 22);

    ctx.lineWidth = 9;
    for (let i = 1; i < 4; i++) {
      const x = (s * i) / 4;
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x, s - 120);
      ctx.stroke();
    }
    for (let j = 1; j < 5; j++) {
      const y = ((s - 120) * j) / 5;
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(s - 16, y);
      ctx.stroke();
    }

    // Lower lacquered wooden kickboard with Japanese hexagon crest!
    ctx.fillStyle = isGold ? '#c97b12' : '#7a4422';
    ctx.fillRect(16, s - 124, s - 32, 108);
    ctx.strokeStyle = trimCol;
    ctx.lineWidth = 5;
    ctx.strokeRect(24, s - 116, s - 48, 92);

    // Painted honeycomb emblem in kickboard center
    ctx.strokeStyle = isGold ? '#fff2a6' : '#f2c14e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const hx = s / 2 + Math.cos(a) * 28;
      const hy = s - 70 + Math.sin(a) * 28;
      if (k === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();

    // Bold unmissable "EXIT · 出口" Golden Sign Plaque on the Golden Exit Door!
    if (isGold) {
      ctx.fillStyle = '#9e1919';
      ctx.fillRect(46, 130, s - 92, 146);
      ctx.strokeStyle = '#fff08a';
      ctx.lineWidth = 10;
      ctx.strokeRect(46, 130, s - 92, 146);

      ctx.fillStyle = '#fff5a8';
      ctx.font = '900 84px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EXIT', s / 2, 186);

      ctx.fillStyle = '#ffd24d';
      ctx.font = '900 40px system-ui, sans-serif';
      ctx.fillText('出口 · GOAL', s / 2, 246);
    }
  });
}

export function createBibTexture(numberText = '42') {
  return makeTex(256, (ctx, s) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#e63946';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, s - 20, s - 20);
    ctx.fillStyle = '#1d2233';
    ctx.font = '900 132px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numberText, s / 2, s / 2 + 8);
  });
}

export function createMudTexture() {
  return makeTex(256, (ctx, s) => {
    ctx.fillStyle = '#5c3c20';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(110, 74, 42, 0.45)' : 'rgba(46, 28, 12, 0.45)';
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 8 + Math.random() * 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 8, 8);
}

export function createGrassTexture() {
  return makeTex(256, (ctx, s) => {
    ctx.fillStyle = '#48a846';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(98, 186, 76, 0.35)' : 'rgba(48, 124, 48, 0.35)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 4, 10);
    }
  }, 16, 16);
}
