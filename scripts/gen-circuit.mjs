// Circuit diagrams. Vehicles V1 to V7 drive two ESCs; the bare gimbals g1 to g5 drive one. Pins as in include/config.h.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const RED = '#d62828', BLK = '#222', ORG = '#e8710a', BLU = '#2b4cf2', GRN = '#1f8a4c', PUR = '#7a4fd1';
const box = (x, y, w, h, title, sub = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#111" stroke-width="2"/><text x="${x + w / 2}" y="${y + 24}" text-anchor="middle" font-weight="700">${title}</text>${sub ? `<text x="${x + w / 2}" y="${y + 42}" text-anchor="middle" font-size="12">${sub}</text>` : ''}`;
const wire = (c, pts, width = 2.5) => `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="${width}"/>`;
const dot = (x, y, c) => `<circle cx="${x}" cy="${y}" r="4.5" fill="${c}"/>`;
const label = (x, y, s, anchor = 'start') => `<text x="${x}" y="${y}" font-size="13" text-anchor="${anchor}">${s}</text>`;

function diagram(name, single = false) {
  let s = '';
  // power
  s += box(40, 60, 170, 90, 'LiPo battery', '3S, XT60');
  s += box(300, 60, 130, 90, 'Power switch', 'or XT60 pull plug');
  s += wire(RED, '210,90 300,90', 5) + wire(RED, '430,90 1040,90', 5) + wire(BLK, '210,130 250,130 250,180 1040,180', 5);
  s += label(215, 82, '+') + label(215, 124, '−');
  // ESCs and motors
  (single ? [['ESC', 'Motor', 620]] : [['ESC upper', 'Motor upper (CCW)', 620], ['ESC lower', 'Motor lower (CW)', 860]]).forEach(([e, m, x]) => {
    s += box(x, 230, 150, 80, e, /^V[3-7]$/.test(name) ? '40 A' : '30 A');
    s += wire(RED, `${x + 40},90 ${x + 40},230`, 4) + dot(x + 40, 90, RED) + wire(BLK, `${x + 70},180 ${x + 70},230`, 4) + dot(x + 70, 180, BLK);
    s += box(x, 380, 150, 60, m);
    for (const dx of [45, 75, 105]) s += wire(BLK, `${x + dx},310 ${x + dx},380`, 2);
  });
  // BEC
  s += box(460, 230, 130, 80, 'BEC', '5 V, 3 A');
  s += wire(RED, '490,90 490,230', 3) + dot(490, 90, RED) + wire(BLK, '520,180 520,230', 3) + dot(520, 180, BLK);
  // ESP32
  s += box(380, 480, 250, 330, 'ESP32 DevKit', 'WROOM-32');
  const pin = (x, y, t, right) => dot(x, y, '#111') + label(right ? x - 10 : x + 10, y + 5, t, right ? 'end' : 'start');
  s += pin(380, 560, 'VIN') + pin(380, 600, 'GND') + pin(380, 650, 'GPIO34') + pin(380, 710, '3V3') + pin(380, 740, 'GPIO21 SDA') + pin(380, 770, 'GPIO22 SCL');
  s += pin(630, 560, 'GPIO25', true) + (single ? '' : pin(630, 600, 'GPIO14', true)) + pin(630, 660, 'GPIO26', true) + pin(630, 730, 'GPIO27', true);
  s += wire(RED, '545,310 545,350 340,350 340,560 380,560') + label(400, 344, '5 V') + wire(BLK, '570,310 570,330 360,330 360,600 380,600');
  // ESC signals
  s += wire(ORG, '630,560 776,560 776,270 770,270') + (single ? label(700, 553, 'ESC signal') : wire(ORG, '630,600 1032,600 1032,270 1010,270') + label(700, 553, 'upper signal') + label(700, 593, 'lower signal'));
  // servos
  s += box(820, 640, 200, 60, single ? 'Servo A' : 'Servo A, outer axis', 'MG90S') + box(820, 730, 200, 60, single ? 'Servo B' : 'Servo B, inner axis', 'MG90S');
  s += wire(BLU, '630,660 820,660') + wire(BLU, '630,730 700,730 700,750 820,750');
  s += wire(RED, '545,350 790,350 790,680 820,680') + wire(RED, '790,680 790,770 820,770') + dot(545, 350, RED) + dot(790, 680, RED);
  s += wire(BLK, '570,330 805,330 805,695 820,695') + wire(BLK, '805,695 805,785 820,785') + dot(570, 330, BLK) + dot(805, 695, BLK);
  // IMU
  s += box(40, 690, 180, 110, 'IMU', 'MPU-6050 / MPU-9250');
  s += wire(RED, '380,710 220,710') + wire(GRN, '380,740 220,740') + wire(PUR, '380,770 220,770') + wire(BLK, '380,600 300,600 300,788 220,788') + dot(380, 600, BLK);
  s += label(228, 704, 'VCC') + label(228, 734, 'SDA') + label(228, 764, 'SCL') + label(228, 806, 'GND');
  // battery divider
  s += wire(RED, '470,90 470,40 20,40 20,460 90,460') + dot(470, 90, RED);
  s += box(90, 435, 90, 50, '47 kΩ') + wire(BLU, '180,460 260,460 260,650 380,650') + dot(260, 520, BLU) + wire(BLU, '260,520 150,520 150,545');
  s += box(105, 545, 90, 50, '10 kΩ') + wire(BLK, '150,595 150,620 360,620 360,600') + dot(360, 600, BLK);
  const key = [[RED, 'battery + / 5 V / 3V3'], [BLK, 'ground and motor phases'], [ORG, 'ESC signal'], [BLU, 'servo signal, V sense'], [GRN, 'SDA'], [PUR, 'SCL']]
    .map(([c, t], i) => wire(c, `${40 + i * 170},860 ${70 + i * 170},860`, 5) + `<text x="${40 + i * 170}" y="882" font-size="12">${t}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1070 900" font-family="ui-monospace,Menlo,monospace" font-size="15" fill="#111"><rect width="100%" height="100%" fill="#fff"/><text x="40" y="26" font-size="18" font-weight="700">${name}: circuit</text>${s}${key}</svg>\n`;
}
const targets = [...['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7'].map((v) => [v, v.toUpperCase(), false]), ...[1, 2, 3, 4, 5].map((n) => ['gimbals/g' + n, 'Gimbal ' + n, true])];
for (const [path, name, single] of targets) {
  const dir = join(root, 'hardware', path, 'drawings');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'circuit.svg'), diagram(name, single));
}
console.log('circuit diagrams written');
