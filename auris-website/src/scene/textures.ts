import * as THREE from 'three';

export interface DynamicCanvasTex {
  texture: THREE.CanvasTexture;
  redraw: (...args: string[]) => void;
}

export function createDraftCanvasTexture(
  sentence: string,
  statusBadge: string,
  accentColor: string,
  bgHex = '#0c1118',
): DynamicCanvasTex {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const redraw = (nextText: string, nextBadge: string, nextAccent: string) => {
    if (!ctx) return;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 2048, 1024);

    ctx.strokeStyle = 'rgba(168, 176, 189, 0.14)';
    ctx.lineWidth = 2;
    for (let x = 128; x < 2048; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1024);
      ctx.stroke();
    }
    for (let y = 128; y < 1024; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(2048, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(78, 143, 247, 0.36)';
    ctx.lineWidth = 3;
    ctx.strokeRect(88, 120, 1872, 784);

    ctx.fillStyle = nextAccent;
    ctx.font = '600 32px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(nextBadge.toUpperCase(), 1024, 300);

    ctx.fillStyle = '#F4F4F5';
    ctx.font = '500 68px sans-serif';
    const words = nextText.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > 1520 && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);

    const startY = 480 - ((lines.length - 1) * 92) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, 1024, startY + idx * 92);
    });

    ctx.fillStyle = 'rgba(168, 176, 189, 0.72)';
    ctx.font = '400 28px monospace';
    ctx.fillText('ILLUSTRATIVE DEMO · LOCAL PROCESSING CONCEPT', 1024, 790);
    texture.needsUpdate = true;
  };

  redraw(sentence, statusBadge, accentColor);
  return { texture, redraw };
}

export function createEtchedLabelTexture(
  eyebrow: string,
  title: string,
  detail: string,
  accentHex = '#4E8FF7',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0d121a';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 988, 476);

    ctx.fillStyle = accentHex;
    ctx.font = '600 28px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(eyebrow.toUpperCase(), 64, 118);

    ctx.fillStyle = '#F4F4F5';
    ctx.font = '500 54px sans-serif';
    ctx.fillText(title, 64, 212);

    ctx.fillStyle = '#A8B0BD';
    ctx.font = '400 32px sans-serif';
    const words = detail.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(next).width > 880 && cur) {
        lines.push(cur);
        cur = w;
      } else cur = next;
    }
    if (cur) lines.push(cur);
    lines.slice(0, 3).forEach((ln, i) => ctx.fillText(ln, 64, 298 + i * 48));
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createLivingBookLeftSummaryTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1260;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0D131D';
    ctx.fillRect(0, 0, 1024, 1260);
    ctx.strokeStyle = 'rgba(78, 143, 247, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(44, 44, 936, 1172);

    ctx.fillStyle = '#4E8FF7';
    ctx.font = '600 24px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('FICTIONAL AGGREGATE · MON–FRI', 96, 130);

    ctx.fillStyle = '#F4F4F5';
    ctx.font = '500 44px sans-serif';
    ctx.fillText('Consented Moment Counts', 96, 206);

    // Accurate fictional dataset bar illustration matching 3D morph values
    const days = [
      { label: 'Mon', val: 3 },
      { label: 'Tue', val: 1 },
      { label: 'Wed', val: 4 },
      { label: 'Thu', val: 2 },
      { label: 'Fri', val: 0 },
    ];
    const baseY = 740;
    const maxH = 380;
    ctx.strokeStyle = 'rgba(168, 176, 189, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(110, baseY);
    ctx.lineTo(910, baseY);
    ctx.stroke();

    days.forEach((d, idx) => {
      const bx = 150 + idx * 150;
      const bh = (d.val / 4) * maxH;
      ctx.fillStyle = d.val > 0 ? '#4E8FF7' : '#262C36';
      ctx.fillRect(bx, baseY - Math.max(8, bh), 84, Math.max(8, bh));
      ctx.fillStyle = '#AECFFF';
      ctx.font = '600 28px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(d.val), bx + 42, baseY - Math.max(8, bh) - 22);
      ctx.fillStyle = '#A8B0BD';
      ctx.fillText(d.label, bx + 42, baseY + 46);
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = '#A8B0BD';
    ctx.font = '400 28px sans-serif';
    ctx.fillText('Topic suggestion uses coarse counts only—', 96, 920);
    ctx.fillText('raw message wording is never archived.', 96, 964);
    ctx.fillStyle = '#4FD6A0';
    ctx.font = '500 24px monospace';
    ctx.fillText('SHARE PROGRESS, NOT PRIVATE CONVERSATIONS', 96, 1120);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createLivingBookPageTexture(
  choice: 'none' | 'ask' | 'leave',
): { texture: THREE.CanvasTexture; redraw: (nextChoice: 'none' | 'ask' | 'leave') => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const redraw = (nextChoice: 'none' | 'ask' | 'leave') => {
    if (!ctx) return;
    // Porcelain paper ground
    ctx.fillStyle = '#F2F3F6';
    ctx.fillRect(0, 0, 1280, 960);

    // Architectural margin & subtle spine shadow
    const grad = ctx.createLinearGradient(0, 0, 80, 0);
    grad.addColorStop(0, 'rgba(8, 9, 11, 0.16)');
    grad.addColorStop(1, 'rgba(8, 9, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 80, 960);

    ctx.strokeStyle = 'rgba(38, 44, 54, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 56, 1168, 848);

    // Original hand-drawn style ink sketch paths (Lusion Storybook-inspired blend)
    ctx.save();
    ctx.strokeStyle = '#15171C';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(120, 310);
    ctx.bezierCurveTo(280, 210, 480, 220, 640, 290);
    ctx.bezierCurveTo(800, 360, 980, 220, 1140, 270);
    ctx.stroke();

    // Two expressive concentric acoustic rings in ink + signature blue accent
    ctx.strokeStyle = '#3291FF';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(330, 235, 58, Math.PI * 0.85, Math.PI * 2.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(330, 235, 30, Math.PI * 0.85, Math.PI * 2.15);
    ctx.stroke();

    if (nextChoice === 'ask') {
      // Converging bridge stroke in blue ink
      ctx.strokeStyle = '#3291FF';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(390, 235);
      ctx.quadraticCurveTo(640, 160, 910, 235);
      ctx.stroke();
    } else if (nextChoice === 'leave') {
      // Quiet dotted exit arc
      ctx.setLineDash([12, 14]);
      ctx.strokeStyle = '#262C36';
      ctx.beginPath();
      ctx.moveTo(640, 290);
      ctx.quadraticCurveTo(900, 380, 1140, 340);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    ctx.fillStyle = '#3291FF';
    ctx.font = '600 24px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ILLUSTRATIVE STORY FRAGMENT · GRADE 7', 110, 130);

    ctx.fillStyle = '#08090B';
    ctx.font = '500 44px sans-serif';
    ctx.fillText('After the Group Message', 110, 420);

    const bodyText =
      nextChoice === 'ask'
        ? 'Choice: "Ask what happened" — Your friend explains the deadline stress, and both of you reset the plan calmly.'
        : nextChoice === 'leave'
          ? 'Choice: "Leave the group" — You step back from escalating tension and ask a trusted classmate later.'
          : 'A sharp comment hangs in the project thread. Every word can either escalate tension or open a conversation.';

    ctx.fillStyle = '#262C36';
    ctx.font = '400 34px sans-serif';
    const words = bodyText.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(next).width > 1020 && cur) {
        lines.push(cur);
        cur = w;
      } else cur = next;
    }
    if (cur) lines.push(cur);
    lines.forEach((ln, idx) => ctx.fillText(ln, 110, 505 + idx * 52));

    ctx.fillStyle = '#66666E';
    ctx.font = '400 22px monospace';
    ctx.fillText('RECOMMENDED TOPIC EXAMPLE: RESPECTFUL COMMUNICATION (DEPENDS ON CONSENTED ACTIVITY)', 110, 842);

    texture.needsUpdate = true;
  };

  redraw(choice);
  return { texture, redraw };
}
