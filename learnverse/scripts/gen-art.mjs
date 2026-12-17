/**
 * Generates all 55 hand-drawn SVG stickers into scripts/art/ and converts
 * each one to the exact 512x512 transparent PNG path the manifest expects.
 *
 * Style: transparent background, 512x512 viewBox, thick #1E1B3A navy outline,
 * #F4A261 orange offset shadow, simple flat colors, friendly for kids.
 *
 * Run: npm run gen:art
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const ART_DIR = path.join(ROOT, 'scripts', 'art');
const ASSETS = path.join(ROOT, 'assets');
const NAVY = '#1E1B3A';
const ORANGE = '#F4A261';
const SHADOW = 10;
const STROKE = 14;

fs.mkdirSync(ART_DIR, { recursive: true });

const SVG_NS = 'http://www.w3.org/2000/svg';

function openSvg() {
  return `<svg xmlns="${SVG_NS}" width="512" height="512" viewBox="0 0 512 512">`;
}
function closeSvg() {
  return '</svg>';
}
function circle(cx, cy, r, fill) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
}
function rect(x, y, w, h, fill, rx = 0) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${rx ? ` rx="${rx}"` : ''}/>`;
}
function ellipse(cx, cy, rx, ry, fill) {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
}
function svgPath(d, fill) {
  return `<path d="${d}" fill="${fill}"/>`;
}
function line(x1, y1, x2, y2, stroke = NAVY, sw = 6) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>`;
}
function group(transform, children) {
  return `<g transform="${transform}">${children}</g>`;
}

/**
 * Draw an orange offset shadow, then the real shape with a thick navy outline.
 * `shadow` and `real` are already-built element strings. Entries may pass just
 * one string (shadow and shape built together), so every part is kept.
 */
function sticker(...parts) {
  return parts.filter((part) => part !== undefined && part !== null).join('');
}

async function make(entry) {
  const { path: p, svg } = entry;
  const svgPath = path.join(ART_DIR, p.replace(/\.png$/, '.svg').replace(/^\w+\//, ''));
  fs.mkdirSync(path.dirname(svgPath), { recursive: true });
  fs.writeFileSync(svgPath, svg);

  const dest = path.join(ASSETS, p);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  await sharp(svgPath)
    .resize(512, 512, { fit: 'fill', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(dest);
  console.log('  png', p);
}

const entries = [];

/* ============================================================
   WORD STICKERS (g2)
   ============================================================ */

// bat
entries.push({
  path: 'images/g2/bat.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        ellipse(256, 290, 110, 60, ORANGE) +
        svgPath('M160,300 Q110,240 210,260', ORANGE) +
        svgPath('M352,300 Q402,240 302,260', ORANGE) +
        circle(256, 250, 40, ORANGE) +
        circle(240, 240, 14, ORANGE) +
        circle(272, 240, 14, ORANGE)
      ) +
      ellipse(256, 290, 110, 60, '#FFE066') +
      svgPath('M160,300 Q110,240 210,260', '#FFF1BF') +
      svgPath('M352,300 Q402,240 302,260', '#FFF1BF') +
      circle(256, 250, 40, '#FFF1BF') +
      circle(240, 240, 14, NAVY) +
      circle(272, 240, 14, NAVY) +
      line(226, 230, 200, 200) +
      line(286, 230, 312, 200) +
      line(246, 266, 256, 286)
    ) +
    closeSvg()
});

// bed
entries.push({
  path: 'images/g2/bed.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(80, 250, 352, 190, ORANGE, 20) +
        rect(90, 200, 332, 70, ORANGE, 15) +
        rect(110, 270, 292, 120, ORANGE, 12)
      ) +
      rect(80, 250, 352, 190, '#FFB8DA', 20) +
      rect(90, 200, 332, 70, '#FFF1BF', 15) +
      rect(110, 270, 292, 120, '#FFE066', 12)
    ) +
    closeSvg()
});

// bee
entries.push({
  path: 'images/g2/bee.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        ellipse(256, 270, 100, 70, ORANGE) +
        svgPath('M170,240 Q256,200 342,240 Q256,300 170,240', ORANGE) +
        circle(256, 220, 30, ORANGE) +
        svgPath('M150,280 Q130,250 170,280', ORANGE) +
        svgPath('M354,280 Q374,250 334,280', ORANGE)
      ) +
      ellipse(256, 270, 100, 70, '#FFE066') +
      svgPath('M170,240 Q256,200 342,240 Q256,300 170,240', '#1E1B3A') +
      circle(256, 220, 30, '#1E1B3A') +
      svgPath('M150,280 Q130,250 170,280', '#1E1B3A') +
      svgPath('M354,280 Q374,250 334,280', '#1E1B3A') +
      line(196, 276, 216, 296) +
      line(316, 276, 296, 296) +
      line(232, 246, 232, 270, NAVY, 5) +
      line(280, 246, 280, 270, NAVY, 5)
    ) +
    closeSvg()
});

// bell
entries.push({
  path: 'images/g2/bell.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M216,320 Q256,240 296,320 Q296,360 256,380 Q216,360 216,320', ORANGE) +
        svgPath('M240,380 Q256,400 272,380', ORANGE) +
        line(256, 230, 256, 190, ORANGE, 10) +
        circle(256, 180, 16, ORANGE)
      ) +
      svgPath('M216,320 Q256,240 296,320 Q296,360 256,380 Q216,360 216,320', '#FFE066') +
      svgPath('M240,380 Q256,400 272,380', '#FFF1BF') +
      line(256, 230, 256, 190, NAVY, 10) +
      circle(256, 180, 16, '#FFF1BF') +
      line(236, 300, 276, 300, NAVY, 5) +
      line(236, 320, 276, 320, NAVY, 5) +
      line(236, 340, 276, 340, NAVY, 5)
    ) +
    closeSvg()
});

// box
entries.push({
  path: 'images/g2/box.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(150, 240, 212, 190, ORANGE, 10) +
        svgPath('M150,240 L256,190 L362,240 L362,330 L256,380 L150,330 Z', ORANGE) +
        rect(220, 290, 72, 40, ORANGE, 6)
      ) +
      rect(150, 240, 212, 190, '#FFE066', 10) +
      svgPath('M150,240 L256,190 L362,240 L362,330 L256,380 L150,330 Z', '#FFF1BF') +
      rect(220, 290, 72, 40, '#1E1B3A', 6) +
      line(256, 310, 256, 330, NAVY, 4)
    ) +
    closeSvg()
});

// bug / ladybug
entries.push({
  path: 'images/g2/bug.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        circle(256, 280, 80, ORANGE) +
        svgPath('M196,280 Q256,220 316,280 Q256,340 196,280', ORANGE) +
        circle(236, 250, 30, ORANGE) +
        line(226, 260, 226, 270, NAVY, 5) +
        line(236, 250, 236, 266, NAVY, 5) +
        line(246, 260, 246, 270, NAVY, 5)
      ) +
      circle(256, 280, 80, '#FF4444') +
      svgPath('M196,280 Q256,220 316,280 Q256,340 196,280', '#1E1B3A') +
      circle(236, 250, 30, '#1E1B3A') +
      circle(200, 260, 12, '#1E1B3A') +
      circle(212, 260, 12, '#1E1B3A') +
      circle(300, 260, 12, '#1E1B3A') +
      circle(312, 260, 12, '#1E1B3A') +
      line(226, 260, 226, 270, NAVY, 5) +
      line(236, 250, 236, 266, NAVY, 5) +
      line(246, 260, 246, 270, NAVY, 5)
    ) +
    closeSvg()
});

// bun
entries.push({
  path: 'images/g2/bun.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M190,300 Q256,200 322,300 Q256,380 190,300', ORANGE) +
        line(256, 300, 256, 380, ORANGE, 6)
      ) +
      svgPath('M190,300 Q256,200 322,300 Q256,380 190,300', '#FFE066') +
      line(256, 300, 256, 380, '#CDA34D', 6) +
      line(220, 310, 256, 340, NAVY, 5) +
      line(292, 310, 256, 340, NAVY, 5)
    ) +
    closeSvg()
});

// bus
entries.push({
  path: 'images/g2/bus.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(80, 250, 352, 140, ORANGE, 20) +
        rect(110, 210, 292, 50, ORANGE, 10) +
        circle(140, 400, 34, ORANGE) +
        circle(372, 400, 34, ORANGE)
      ) +
      rect(80, 250, 352, 140, '#FFE066', 20) +
      rect(110, 210, 292, 50, '#1E1B3A', 10) +
      circle(140, 400, 34, '#1E1B3A') +
      circle(372, 400, 34, '#1E1B3A') +
      circle(140, 400, 16, '#FFF1BF') +
      circle(372, 400, 16, '#FFF1BF') +
      rect(130, 270, 44, 40, '#1E1B3A', 6) +
      rect(200, 270, 44, 40, '#1E1B3A', 6) +
      rect(270, 270, 44, 40, '#1E1B3A', 6) +
      rect(340, 270, 44, 40, '#1E1B3A', 6)
    ) +
    closeSvg()
});

// can
entries.push({
  path: 'images/g2/can.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(200, 230, 112, 210, ORANGE, 10) +
        ellipse(256, 230, 56, 22, ORANGE) +
        ellipse(256, 440, 56, 22, ORANGE) +
        rect(210, 300, 92, 60, ORANGE, 6)
      ) +
      rect(200, 230, 112, 210, '#FFE066', 10) +
      ellipse(256, 230, 56, 22, '#1E1B3A') +
      ellipse(256, 440, 56, 22, '#FFF1BF') +
      rect(210, 300, 92, 60, '#FFF1BF', 6)
    ) +
    closeSvg()
});

// car
entries.push({
  path: 'images/g2/car.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(110, 280, 292, 100, ORANGE, 18) +
        rect(150, 210, 212, 90, ORANGE, 12) +
        circle(160, 390, 30, ORANGE) +
        circle(352, 390, 30, ORANGE)
      ) +
      rect(110, 280, 292, 100, '#FFE066', 18) +
      rect(150, 210, 212, 90, '#1E1B3A', 12) +
      circle(160, 390, 30, '#1E1B3A') +
      circle(352, 390, 30, '#1E1B3A') +
      circle(160, 390, 14, '#FFF1BF') +
      circle(352, 390, 14, '#FFF1BF') +
      rect(180, 240, 64, 50, '#1E1B3A', 6) +
      rect(268, 240, 64, 50, '#1E1B3A', 6)
    ) +
    closeSvg()
});

// cat
entries.push({
  path: 'images/g2/cat.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        ellipse(256, 300, 90, 70, ORANGE) +
        circle(256, 220, 50, ORANGE) +
        circle(230, 205, 20, ORANGE) +
        circle(282, 205, 20, ORANGE) +
        svgPath('M190,320 Q256,420 322,320', ORANGE)
      ) +
      ellipse(256, 300, 90, 70, '#FFE066') +
      circle(256, 220, 50, '#FFF1BF') +
      circle(230, 205, 20, '#FFF1BF') +
      circle(282, 205, 20, '#FFF1BF') +
      svgPath('M190,320 Q256,420 322,320', '#FFF1BF') +
      circle(240, 215, 8, NAVY) +
      circle(272, 215, 8, NAVY) +
      line(210, 226, 170, 230, NAVY, 4) +
      line(302, 226, 342, 230, NAVY, 4)
    ) +
    closeSvg()
});

// cot
entries.push({
  path: 'images/g2/cot.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(100, 260, 312, 180, ORANGE, 16) +
        rect(110, 270, 292, 140, ORANGE, 12) +
        line(100, 260, 100, 400, ORANGE, 10) +
        line(412, 260, 412, 400, ORANGE, 10)
      ) +
      rect(100, 260, 312, 180, '#FFB8DA', 16) +
      rect(110, 270, 292, 140, '#FFF1BF', 12) +
      line(100, 260, 100, 400, NAVY, 10) +
      line(412, 260, 412, 400, NAVY, 10)
    ) +
    closeSvg()
});

// cow
entries.push({
  path: 'images/g2/cow.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        ellipse(256, 300, 100, 70, ORANGE) +
        circle(256, 210, 45, ORANGE) +
        circle(232, 195, 18, ORANGE) +
        circle(280, 195, 18, ORANGE) +
        circle(190, 290, 28, ORANGE) +
        circle(322, 290, 28, ORANGE)
      ) +
      ellipse(256, 300, 100, 70, '#FFF1BF') +
      circle(256, 210, 45, '#FFF1BF') +
      circle(232, 195, 18, '#FFF1BF') +
      circle(280, 195, 18, '#FFF1BF') +
      circle(190, 290, 28, '#1E1B3A') +
      circle(322, 290, 28, '#1E1B3A') +
      circle(246, 200, 7, NAVY) +
      circle(266, 200, 7, NAVY)
    ) +
    closeSvg()
});

// cup
entries.push({
  path: 'images/g2/cup.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(200, 260, 112, 200, ORANGE, 12) +
        ellipse(256, 260, 56, 18, ORANGE) +
        svgPath('M292,300 L320,290 Q360,280 360,260 Q320,250 292,300 Z', ORANGE)
      ) +
      rect(200, 260, 112, 200, '#FFB8DA', 12) +
      ellipse(256, 260, 56, 18, '#FFF1BF') +
      svgPath('M292,300 L320,290 Q360,280 360,260 Q320,250 292,300 Z', '#FFF1BF')
    ) +
    closeSvg()
});

// dog
entries.push({
  path: 'images/g2/dog.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        ellipse(256, 310, 95, 70, ORANGE) +
        circle(256, 220, 55, ORANGE) +
        ellipse(200, 250, 34, 50, ORANGE) +
        ellipse(312, 250, 34, 50, ORANGE) +
        svgPath('M200,330 Q256,430 312,330', ORANGE)
      ) +
      ellipse(256, 310, 95, 70, '#FFE066') +
      circle(256, 220, 55, '#FFF1BF') +
      ellipse(200, 250, 34, 50, '#FFF1BF') +
      ellipse(312, 250, 34, 50, '#FFF1BF') +
      svgPath('M200,330 Q256,430 312,330', '#FFF1BF') +
      circle(240, 212, 8, NAVY) +
      circle(272, 212, 8, NAVY) +
      circle(256, 240, 10, NAVY)
    ) +
    closeSvg()
});

// dot
entries.push({
  path: 'images/g2/dot.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        circle(256, 256, 110, ORANGE) +
        circle(210, 210, 22, ORANGE) +
        circle(302, 302, 22, ORANGE) +
        circle(210, 302, 22, ORANGE) +
        circle(302, 210, 22, ORANGE)
      ) +
      circle(256, 256, 110, '#FFE066') +
      circle(210, 210, 22, '#FFF1BF') +
      circle(302, 302, 22, '#FFF1BF') +
      circle(210, 302, 22, '#FFF1BF') +
      circle(302, 210, 22, '#FFF1BF')
    ) +
    closeSvg()
});

// egg
entries.push({
  path: 'images/g2/egg.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M190,300 Q256,180 322,300 Q256,380 190,300', ORANGE) +
        svgPath('M220,260 Q256,240 292,260', ORANGE) +
        line(230, 280, 230, 300, ORANGE, 5) +
        line(256, 270, 256, 300, ORANGE, 5) +
        line(282, 280, 282, 300, ORANGE, 5)
      ) +
      svgPath('M190,300 Q256,180 322,300 Q256,380 190,300', '#FFF1BF') +
      svgPath('M220,260 Q256,240 292,260', '#1E1B3A') +
      line(230, 280, 230, 300, '#1E1B3A', 5) +
      line(256, 270, 256, 300, '#1E1B3A', 5) +
      line(282, 280, 282, 300, '#1E1B3A', 5)
    ) +
    closeSvg()
});

// fan
entries.push({
  path: 'images/g2/fan.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(242, 240, 28, 130, ORANGE, 6) +
        rect(242, 390, 28, 60, ORANGE, 8) +
        circle(256, 240, 20, ORANGE) +
        svgPath('M256,240 L180,240 L210,210 Z', ORANGE) +
        svgPath('M256,240 L332,240 L302,210 Z', ORANGE) +
        svgPath('M256,240 L256,180 L286,210 Z', ORANGE) +
        svgPath('M256,240 L256,300 L226,210 Z', ORANGE)
      ) +
      rect(242, 240, 28, 130, '#1E1B3A', 6) +
      rect(242, 390, 28, 60, '#FFE066', 8) +
      circle(256, 240, 20, '#FFF1BF') +
      svgPath('M256,240 L180,240 L210,210 Z', '#FFE066') +
      svgPath('M256,240 L332,240 L302,210 Z', '#FFE066') +
      svgPath('M256,240 L256,180 L286,210 Z', '#FFE066') +
      svgPath('M256,240 L256,300 L226,210 Z', '#FFE066')
    ) +
    closeSvg()
});

// fish
entries.push({
  path: 'images/g2/fish.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        ellipse(256, 270, 110, 70, ORANGE) +
        svgPath('M160,270 L120,220 L120,320 Z', ORANGE) +
        ellipse(220, 245, 24, 16, ORANGE) +
        circle(290, 250, 12, ORANGE)
      ) +
      ellipse(256, 270, 110, 70, '#FF4444') +
      svgPath('M160,270 L120,220 L120,320 Z', '#FFF1BF') +
      ellipse(220, 245, 24, 16, '#FFF1BF') +
      circle(290, 250, 12, '#1E1B3A') +
      circle(292, 248, 5, '#1E1B3A')
    ) +
    closeSvg()
});

// frog
entries.push({
  path: 'images/g2/frog.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        ellipse(256, 310, 100, 70, ORANGE) +
        circle(256, 220, 55, ORANGE) +
        circle(210, 200, 22, ORANGE) +
        circle(302, 200, 22, ORANGE) +
        circle(210, 200, 10, ORANGE) +
        circle(302, 200, 10, ORANGE)
      ) +
      ellipse(256, 310, 100, 70, '#8EE3D0') +
      circle(256, 220, 55, '#8EE3D0') +
      circle(210, 200, 22, '#8EE3D0') +
      circle(302, 200, 22, '#8EE3D0') +
      circle(210, 200, 10, '#1E1B3A') +
      circle(302, 200, 10, '#1E1B3A') +
      line(230, 240, 230, 260, NAVY, 5) +
      line(282, 240, 282, 260, NAVY, 5)
    ) +
    closeSvg()
});

// hat
entries.push({
  path: 'images/g2/hat.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(150, 280, 212, 60, ORANGE, 12) +
        rect(190, 200, 132, 90, ORANGE, 12) +
        rect(226, 240, 60, 40, ORANGE, 6)
      ) +
      rect(150, 280, 212, 60, '#FFE066', 12) +
      rect(190, 200, 132, 90, '#FFB8DA', 12) +
      rect(226, 240, 60, 40, '#FFF1BF', 6)
    ) +
    closeSvg()
});

// hen
entries.push({
  path: 'images/g2/hen.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        ellipse(256, 300, 95, 70, ORANGE) +
        circle(256, 210, 45, ORANGE) +
        svgPath('M256,190 Q270,150 290,180 Q256,190 222,180 Q242,150 256,190', ORANGE) +
        svgPath('M280,310 L320,360 L310,350 Z', ORANGE)
      ) +
      ellipse(256, 300, 95, 70, '#FFE066') +
      circle(256, 210, 45, '#FFF1BF') +
      svgPath('M256,190 Q270,150 290,180 Q256,190 222,180 Q242,150 256,190', '#FF4444') +
      svgPath('M280,310 L320,360 L310,350 Z', '#FFE066') +
      circle(248, 202, 7, NAVY)
    ) +
    closeSvg()
});

// key
entries.push({
  path: 'images/g2/key.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        circle(180, 256, 34, ORANGE) +
        rect(180, 242, 140, 28, ORANGE, 10) +
        rect(306, 242, 30, 28, ORANGE, 8) +
        rect(322, 242, 30, 28, ORANGE, 8)
      ) +
      circle(180, 256, 34, '#FFE066') +
      rect(180, 242, 140, 28, '#1E1B3A', 10) +
      rect(306, 242, 30, 28, '#1E1B3A', 8) +
      rect(322, 242, 30, 28, '#1E1B3A', 8)
    ) +
    closeSvg()
});

// kit
entries.push({
  path: 'images/g2/kit.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(170, 230, 172, 180, ORANGE, 14) +
        rect(240, 300, 32, 40, ORANGE, 6) +
        line(256, 230, 256, 410, ORANGE, 6) +
        line(170, 320, 342, 320, ORANGE, 6)
      ) +
      rect(170, 230, 172, 180, '#FFE066', 14) +
      rect(240, 300, 32, 40, '#FF4444', 6) +
      line(256, 230, 256, 410, '#1E1B3A', 6) +
      line(170, 320, 342, 320, '#1E1B3A', 6)
    ) +
    closeSvg()
});

// lip
entries.push({
  path: 'images/g2/lip.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M190,280 Q256,240 322,280 Q256,300 190,280', ORANGE) +
        svgPath('M190,280 Q256,320 322,280 Q256,260 190,280', ORANGE)
      ) +
      svgPath('M190,280 Q256,240 322,280 Q256,300 190,280', '#FF4444') +
      svgPath('M190,280 Q256,320 322,280 Q256,260 190,280', '#FF4444')
    ) +
    closeSvg()
});

// log
entries.push({
  path: 'images/g2/log.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(90, 230, 332, 100, ORANGE, 20) +
        ellipse(90, 280, 20, 50, ORANGE) +
        ellipse(422, 280, 20, 50, ORANGE) +
        line(130, 240, 130, 320, ORANGE, 5) +
        line(210, 240, 210, 320, ORANGE, 5) +
        line(290, 240, 290, 320, ORANGE, 5) +
        line(370, 240, 370, 320, ORANGE, 5)
      ) +
      rect(90, 230, 332, 100, '#CDA34D', 20) +
      ellipse(90, 280, 20, 50, '#1E1B3A') +
      ellipse(422, 280, 20, 50, '#1E1B3A') +
      line(130, 240, 130, 320, '#1E1B3A', 5) +
      line(210, 240, 210, 320, '#1E1B3A', 5) +
      line(290, 240, 290, 320, '#1E1B3A', 5) +
      line(370, 240, 370, 320, '#1E1B3A', 5)
    ) +
    closeSvg()
});

// mop
entries.push({
  path: 'images/g2/mop.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        line(256, 220, 256, 420, ORANGE, 14) +
        rect(190, 400, 132, 40, ORANGE, 10) +
        rect(236, 420, 40, 60, ORANGE, 10)
      ) +
      line(256, 220, 256, 420, '#CDA34D', 14) +
      rect(190, 400, 132, 40, '#FFF1BF', 10) +
      rect(236, 420, 40, 60, '#FFF1BF', 10)
    ) +
    closeSvg()
});

// mug
entries.push({
  path: 'images/g2/mug.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(190, 260, 132, 200, ORANGE, 14) +
        ellipse(256, 260, 66, 18, ORANGE) +
        svgPath('M322,300 Q350,300 350,360 Q350,420 322,420 Z', ORANGE)
      ) +
      rect(190, 260, 132, 200, '#FFB8DA', 14) +
      ellipse(256, 260, 66, 18, '#FFF1BF') +
      svgPath('M322,300 Q350,300 350,360 Q350,420 322,420 Z', '#FFF1BF')
    ) +
    closeSvg()
});

// pan
entries.push({
  path: 'images/g2/pan.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(170, 250, 172, 110, ORANGE, 16) +
        ellipse(256, 250, 86, 40, ORANGE) +
        svgPath('M342,300 Q380,300 380,380 Q342,380 Z', ORANGE)
      ) +
      rect(170, 250, 172, 110, '#CDA34D', 16) +
      ellipse(256, 250, 86, 40, '#1E1B3A') +
      svgPath('M342,300 Q380,300 380,380 Q342,380 Z', '#CDA34D')
    ) +
    closeSvg()
});

// pen
entries.push({
  path: 'images/g2/pen.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(170, 230, 172, 40, ORANGE, 10) +
        rect(320, 220, 22, 60, ORANGE, 10) +
        rect(320, 260, 40, 20, ORANGE, 8) +
        rect(332, 270, 18, 20, ORANGE, 6)
      ) +
      rect(170, 230, 172, 40, '#FFE066', 10) +
      rect(320, 220, 22, 60, '#1E1B3A', 10) +
      rect(320, 260, 40, 20, '#1E1B3A', 8) +
      rect(332, 270, 18, 20, '#FFF1BF', 6)
    ) +
    closeSvg()
});

// pig
entries.push({
  path: 'images/g2/pig.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        ellipse(256, 310, 100, 70, ORANGE) +
        circle(256, 210, 50, ORANGE) +
        ellipse(230, 240, 30, 24, ORANGE) +
        svgPath('M290,360 Q310,400 320,380 Q300,360 290,360', ORANGE) +
        circle(240, 200, 10, ORANGE) +
        circle(272, 200, 10, ORANGE)
      ) +
      ellipse(256, 310, 100, 70, '#FFB8DA') +
      circle(256, 210, 50, '#FFB8DA') +
      ellipse(230, 240, 30, 24, '#FF4444') +
      svgPath('M290,360 Q310,400 320,380 Q300,360 290,360', '#FFB8DA') +
      circle(240, 200, 10, NAVY) +
      circle(272, 200, 10, NAVY)
    ) +
    closeSvg()
});

// pot
entries.push({
  path: 'images/g2/pot.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(190, 260, 132, 160, ORANGE, 14) +
        ellipse(256, 260, 66, 18, ORANGE) +
        svgPath('M170,300 Q150,300 150,360 Q150,400 170,400 Z', ORANGE) +
        svgPath('M342,300 Q362,300 362,360 Q362,400 342,400 Z', ORANGE)
      ) +
      rect(190, 260, 132, 160, '#CDA34D', 14) +
      ellipse(256, 260, 66, 18, '#1E1B3A') +
      svgPath('M170,300 Q150,300 150,360 Q150,400 170,400 Z', '#CDA34D') +
      svgPath('M342,300 Q362,300 362,360 Q362,400 342,400 Z', '#CDA34D')
    ) +
    closeSvg()
});

// rug
entries.push({
  path: 'images/g2/rug.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(90, 200, 332, 220, ORANGE, 12) +
        rect(110, 220, 292, 40, ORANGE, 6) +
        rect(110, 300, 292, 40, ORANGE, 6) +
        rect(110, 380, 292, 40, ORANGE, 6)
      ) +
      rect(90, 200, 332, 220, '#FFB8DA', 12) +
      rect(110, 220, 292, 40, '#FFF1BF', 6) +
      rect(110, 300, 292, 40, '#FFF1BF', 6) +
      rect(110, 380, 292, 40, '#FFF1BF', 6)
    ) +
    closeSvg()
});

// ship
entries.push({
  path: 'images/g2/ship.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M160,320 Q256,260 352,320 Q352,360 256,380 Q160,360 160,320', ORANGE) +
        rect(246, 200, 20, 120, ORANGE, 6) +
        svgPath('M256,200 L200,260 L312,260 Z', ORANGE)
      ) +
      svgPath('M160,320 Q256,260 352,320 Q352,360 256,380 Q160,360 160,320', '#CDA34D') +
      rect(246, 200, 20, 120, '#1E1B3A', 6) +
      svgPath('M256,200 L200,260 L312,260 Z', '#FFE066')
    ) +
    closeSvg()
});

// sled
entries.push({
  path: 'images/g2/sled.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M150,340 Q256,300 362,340 L362,400 Q256,420 150,400 Z', ORANGE) +
        rect(190, 280, 132, 70, ORANGE, 10) +
        line(150, 340, 150, 400, ORANGE, 8) +
        line(362, 340, 362, 400, ORANGE, 8)
      ) +
      svgPath('M150,340 Q256,300 362,340 L362,400 Q256,420 150,400 Z', '#CDA34D') +
      rect(190, 280, 132, 70, '#FFF1BF', 10) +
      line(150, 340, 150, 400, '#1E1B3A', 8) +
      line(362, 340, 362, 400, '#1E1B3A', 8)
    ) +
    closeSvg()
});

// sun
entries.push({
  path: 'images/g2/sun.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        circle(256, 256, 80, ORANGE) +
        line(256, 150, 256, 120, ORANGE, 10) +
        line(256, 384, 256, 414, ORANGE, 10) +
        line(150, 256, 120, 256, ORANGE, 10) +
        line(384, 256, 414, 256, ORANGE, 10) +
        line(172, 172, 142, 142, ORANGE, 8) +
        line(370, 172, 400, 142, ORANGE, 8) +
        line(172, 370, 142, 400, ORANGE, 8) +
        line(370, 370, 400, 400, ORANGE, 8)
      ) +
      circle(256, 256, 80, '#FFE066') +
      line(256, 150, 256, 120, '#FFB8DA', 10) +
      line(256, 384, 256, 414, '#FFB8DA', 10) +
      line(150, 256, 120, 256, '#FFB8DA', 10) +
      line(384, 256, 414, 256, '#FFB8DA', 10) +
      line(172, 172, 142, 142, '#FFB8DA', 8) +
      line(370, 172, 400, 142, '#FFB8DA', 8) +
      line(172, 370, 142, 400, '#FFB8DA', 8) +
      line(370, 370, 400, 400, '#FFB8DA', 8)
    ) +
    closeSvg()
});

// top
entries.push({
  path: 'images/g2/top.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M256,200 L330,320 L182,320 Z', ORANGE) +
        rect(246, 170, 20, 40, ORANGE, 6) +
        circle(256, 330, 16, ORANGE)
      ) +
      svgPath('M256,200 L330,320 L182,320 Z', '#FFE066') +
      rect(246, 170, 20, 40, '#CDA34D', 6) +
      circle(256, 330, 16, '#FFF1BF') +
      line(220, 250, 256, 280, NAVY, 5) +
      line(292, 250, 256, 280, NAVY, 5)
    ) +
    closeSvg()
});

// wig
entries.push({
  path: 'images/g2/wig.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M190,260 Q256,180 322,260 Q256,320 190,260', ORANGE) +
        rect(200, 280, 112, 60, ORANGE, 14)
      ) +
      svgPath('M190,260 Q256,180 322,260 Q256,320 190,260', '#FFF1BF') +
      rect(200, 280, 112, 60, '#1E1B3A', 14)
    ) +
    closeSvg()
});

// zip
entries.push({
  path: 'images/g2/zip.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(150, 230, 212, 180, ORANGE, 14) +
        rect(240, 220, 32, 40, ORANGE, 10) +
        line(256, 230, 256, 410, ORANGE, 6) +
        circle(240, 240, 14, ORANGE)
      ) +
      rect(150, 230, 212, 180, '#FFB8DA', 14) +
      rect(240, 220, 32, 40, '#FFF1BF', 10) +
      line(256, 230, 256, 410, '#1E1B3A', 6) +
      circle(240, 240, 14, '#1E1B3A')
    ) +
    closeSvg()
});

/* ============================================================
   WORD STICKERS (g2) - Word Sort food and animal words
   ============================================================ */

// apple
entries.push({
  path: 'images/g2/apple.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        ellipse(256, 300, 112, 102, ORANGE) +
        line(256, 210, 256, 160, ORANGE, 12) +
        ellipse(300, 176, 42, 22, ORANGE)
      ) +
      ellipse(256, 300, 112, 102, '#FF4444') +
      line(256, 210, 256, 160, NAVY, 12) +
      ellipse(300, 176, 42, 22, '#8EE3D0') +
      ellipse(206, 268, 24, 34, '#FFF1BF')
    ) +
    closeSvg()
});

// bean
entries.push({
  path: 'images/g2/bean.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        ellipse(222, 310, 74, 92, ORANGE) +
        ellipse(292, 286, 66, 82, ORANGE)
      ) +
      ellipse(222, 310, 74, 92, '#8EE3D0') +
      ellipse(292, 286, 66, 82, '#8EE3D0') +
      ellipse(200, 262, 30, 20, '#FFF1BF') +
      line(256, 246, 268, 300, NAVY, 6) +
      line(268, 300, 256, 360, NAVY, 6)
    ) +
    closeSvg()
});

// bear
entries.push({
  path: 'images/g2/bear.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        circle(180, 200, 42, ORANGE) +
        circle(332, 200, 42, ORANGE) +
        circle(256, 300, 120, ORANGE)
      ) +
      circle(180, 200, 42, '#CDA34D') +
      circle(332, 200, 42, '#CDA34D') +
      circle(256, 300, 120, '#CDA34D') +
      ellipse(256, 330, 64, 48, '#FFF1BF') +
      circle(216, 286, 12, NAVY) +
      circle(296, 286, 12, NAVY) +
      ellipse(256, 318, 20, 14, NAVY) +
      svgPath('M238,344 Q256,362 274,344 Q256,352 238,344', NAVY)
    ) +
    closeSvg()
});

// bird
entries.push({
  path: 'images/g2/bird.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M150,320 L96,280 L140,270 Z', ORANGE) +
        ellipse(240, 300, 110, 80, ORANGE) +
        circle(330, 226, 54, ORANGE)
      ) +
      ellipse(240, 300, 110, 80, '#8EE3D0') +
      circle(330, 226, 54, '#8EE3D0') +
      svgPath('M382,226 L432,246 L382,262 Z', '#FFE066') +
      circle(342, 212, 11, NAVY) +
      ellipse(232, 302, 52, 32, '#FFF1BF') +
      line(216, 378, 216, 402, NAVY, 8) +
      line(264, 376, 264, 400, NAVY, 8)
    ) +
    closeSvg()
});

// cake
entries.push({
  path: 'images/g2/cake.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(140, 250, 232, 150, ORANGE, 16) +
        rect(140, 220, 232, 50, ORANGE, 14) +
        circle(180, 262, 18, ORANGE) +
        circle(256, 266, 18, ORANGE) +
        circle(332, 262, 18, ORANGE) +
        rect(246, 160, 20, 60, ORANGE, 6) +
        circle(256, 146, 14, ORANGE)
      ) +
      rect(140, 250, 232, 150, '#FFB8DA', 16) +
      rect(140, 220, 232, 50, '#FFF1BF', 14) +
      circle(180, 262, 18, '#FFF1BF') +
      circle(256, 266, 18, '#FFF1BF') +
      circle(332, 262, 18, '#FFF1BF') +
      rect(246, 160, 20, 60, '#8EE3D0', 6) +
      circle(256, 146, 14, '#FFE066') +
      line(180, 332, 332, 332, '#FFF1BF', 8)
    ) +
    closeSvg()
});

// duck
entries.push({
  path: 'images/g2/duck.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        ellipse(236, 326, 122, 76, ORANGE) +
        circle(330, 230, 60, ORANGE) +
        svgPath('M386,230 L432,216 L432,250 Z', ORANGE)
      ) +
      ellipse(236, 326, 122, 76, '#FFE066') +
      circle(330, 230, 60, '#FFE066') +
      svgPath('M386,230 L432,216 L432,250 Z', '#FFB8DA') +
      circle(342, 214, 11, NAVY) +
      ellipse(226, 330, 58, 34, '#FFF1BF') +
      line(202, 398, 198, 418, NAVY, 8) +
      line(264, 398, 268, 418, NAVY, 8)
    ) +
    closeSvg()
});

// kiwi
entries.push({
  path: 'images/g2/kiwi.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        circle(256, 290, 122, ORANGE)
      ) +
      circle(256, 290, 122, '#8EE3D0') +
      circle(256, 290, 84, '#FFF1BF') +
      circle(256, 290, 24, '#FFE066') +
      circle(256, 200, 10, NAVY) +
      circle(320, 236, 10, NAVY) +
      circle(320, 344, 10, NAVY) +
      circle(256, 380, 10, NAVY) +
      circle(192, 344, 10, NAVY) +
      circle(192, 236, 10, NAVY)
    ) +
    closeSvg()
});

// lime
entries.push({
  path: 'images/g2/lime.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        circle(256, 300, 112, ORANGE) +
        ellipse(310, 196, 44, 22, ORANGE)
      ) +
      circle(256, 300, 112, '#8EE3D0') +
      circle(256, 300, 78, '#FFF1BF') +
      line(256, 222, 256, 378, '#8EE3D0', 6) +
      line(178, 300, 334, 300, '#8EE3D0', 6) +
      ellipse(310, 196, 44, 22, '#8EE3D0')
    ) +
    closeSvg()
});

// milk
entries.push({
  path: 'images/g2/milk.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M180,200 L256,146 L332,200 Z', ORANGE) +
        rect(180, 200, 152, 212, ORANGE, 12)
      ) +
      svgPath('M180,200 L256,146 L332,200 Z', '#8EE3D0') +
      rect(180, 200, 152, 212, '#FFF1BF', 12) +
      rect(202, 274, 108, 64, '#FFB8DA', 10) +
      circle(256, 306, 18, '#FFF1BF')
    ) +
    closeSvg()
});

// pea
entries.push({
  path: 'images/g2/pea.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M132,296 Q256,190 380,296 Q256,384 132,296', ORANGE) +
        circle(188, 300, 24, ORANGE) +
        circle(256, 290, 24, ORANGE) +
        circle(324, 300, 24, ORANGE)
      ) +
      svgPath('M132,296 Q256,190 380,296 Q256,384 132,296', '#8EE3D0') +
      circle(188, 300, 24, '#FFE066') +
      circle(256, 290, 24, '#FFE066') +
      circle(324, 300, 24, '#FFE066')
    ) +
    closeSvg()
});

// pear
entries.push({
  path: 'images/g2/pear.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M256,196 C300,196 308,248 322,274 C350,318 322,394 256,394 C190,394 162,318 190,274 C204,248 212,196 256,196', ORANGE) +
        line(256, 196, 256, 152, ORANGE, 12) +
        ellipse(304, 174, 40, 20, ORANGE)
      ) +
      svgPath('M256,196 C300,196 308,248 322,274 C350,318 322,394 256,394 C190,394 162,318 190,274 C204,248 212,196 256,196', '#FFE066') +
      line(256, 196, 256, 152, NAVY, 12) +
      ellipse(304, 174, 40, 20, '#8EE3D0') +
      ellipse(210, 330, 18, 26, '#FFF1BF')
    ) +
    closeSvg()
});

// pie
entries.push({
  path: 'images/g2/pie.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M150,306 L362,306 L336,396 L176,396 Z', ORANGE) +
        ellipse(256, 306, 116, 26, ORANGE)
      ) +
      svgPath('M150,306 L362,306 L336,396 L176,396 Z', '#CDA34D') +
      ellipse(256, 306, 116, 26, '#FFF1BF') +
      ellipse(256, 302, 86, 18, '#FFE066') +
      line(180, 302, 332, 302, '#CDA34D', 6) +
      line(212, 288, 212, 316, '#CDA34D', 6) +
      line(256, 284, 256, 320, '#CDA34D', 6) +
      line(300, 288, 300, 316, '#CDA34D', 6)
    ) +
    closeSvg()
});

// rice
entries.push({
  path: 'images/g2/rice.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        svgPath('M140,290 L372,290 Q372,400 256,400 Q140,400 140,290', ORANGE) +
        ellipse(256, 288, 106, 48, ORANGE)
      ) +
      svgPath('M140,290 L372,290 Q372,400 256,400 Q140,400 140,290', '#FFB8DA') +
      ellipse(256, 288, 106, 48, '#FFF1BF') +
      circle(212, 280, 8, NAVY) +
      circle(256, 268, 8, NAVY) +
      circle(300, 282, 8, NAVY) +
      line(256, 220, 268, 196, NAVY, 6) +
      line(300, 224, 312, 200, NAVY, 6)
    ) +
    closeSvg()
});

/* ============================================================
   SCENE STICKERS (g3)
   ============================================================ */

entries.push({
  path: 'images/g3/scene_apple_basket.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(150, 280, 212, 140, ORANGE, 16) +
        ellipse(256, 280, 106, 20, ORANGE) +
        circle(220, 270, 24, ORANGE) +
        circle(256, 260, 24, ORANGE) +
        circle(292, 270, 24, ORANGE) +
        circle(220, 310, 24, ORANGE) +
        circle(292, 310, 24, ORANGE) +
        line(256, 260, 256, 210, ORANGE, 8)
      ) +
      rect(150, 280, 212, 140, '#CDA34D', 16) +
      ellipse(256, 280, 106, 20, '#1E1B3A') +
      circle(220, 270, 24, '#FF4444') +
      circle(256, 260, 24, '#FF4444') +
      circle(292, 270, 24, '#FF4444') +
      circle(220, 310, 24, '#FF4444') +
      circle(292, 310, 24, '#FF4444') +
      line(256, 260, 256, 210, '#1E1B3A', 8)
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/scene_boy_school.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(160, 200, 192, 220, ORANGE, 14) +
        rect(180, 170, 152, 40, ORANGE, 10) +
        circle(232, 170, 30, ORANGE) +
        rect(190, 290, 60, 40, ORANGE, 8) +
        rect(262, 290, 60, 40, ORANGE, 8)
      ) +
      rect(160, 200, 192, 220, '#8EE3D0', 14) +
      rect(180, 170, 152, 40, '#FFE066', 10) +
      circle(232, 170, 30, '#FFF1BF') +
      rect(190, 290, 60, 40, '#1E1B3A', 8) +
      rect(262, 290, 60, 40, '#1E1B3A', 8)
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/scene_cat_on_mat.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(130, 300, 252, 60, ORANGE, 12) +
        circle(256, 260, 45, ORANGE) +
        circle(232, 245, 18, ORANGE) +
        circle(280, 245, 18, ORANGE) +
        svgPath('M220,290 Q256,340 292,290', ORANGE)
      ) +
      rect(130, 300, 252, 60, '#FFE066', 12) +
      circle(256, 260, 45, '#FFF1BF') +
      circle(232, 245, 18, '#FFF1BF') +
      circle(280, 245, 18, '#FFF1BF') +
      svgPath('M220,290 Q256,340 292,290', '#FFF1BF') +
      circle(248, 250, 7, NAVY) +
      circle(264, 250, 7, NAVY)
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/scene_dogs_park.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(80, 300, 150, 120, ORANGE, 14) +
        rect(280, 300, 150, 120, ORANGE, 14) +
        circle(156, 280, 35, ORANGE) +
        circle(356, 280, 35, ORANGE) +
        rect(110, 360, 40, 30, ORANGE, 6) +
        rect(310, 360, 40, 30, ORANGE, 6)
      ) +
      rect(80, 300, 150, 120, '#FFE066', 14) +
      rect(280, 300, 150, 120, '#FFF1BF', 14) +
      circle(156, 280, 35, '#FFF1BF') +
      circle(356, 280, 35, '#FFF1BF') +
      rect(110, 360, 40, 30, '#1E1B3A', 6) +
      rect(310, 360, 40, 30, '#1E1B3A', 6)
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/scene_friend_cebu.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(160, 220, 192, 200, ORANGE, 14) +
        circle(256, 200, 34, ORANGE) +
        svgPath('M200,300 Q256,380 312,300', ORANGE) +
        line(180, 240, 180, 300, ORANGE, 8) +
        line(332, 240, 332, 300, ORANGE, 8) +
        ellipse(256, 320, 80, 60, ORANGE)
      ) +
      rect(160, 220, 192, 200, '#FFB8DA', 14) +
      circle(256, 200, 34, '#FFF1BF') +
      svgPath('M200,300 Q256,380 312,300', '#8EE3D0') +
      line(180, 240, 180, 300, '#1E1B3A', 8) +
      line(332, 240, 332, 300, '#1E1B3A', 8) +
      ellipse(256, 320, 80, 60, '#FFF1BF')
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/scene_grocery_bag.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(190, 220, 132, 220, ORANGE, 14) +
        svgPath('M190,220 L256,160 L322,220 Z', ORANGE) +
        circle(240, 250, 22, ORANGE) +
        circle(272, 250, 22, ORANGE) +
        circle(240, 290, 22, ORANGE)
      ) +
      rect(190, 220, 132, 220, '#FFF1BF', 14) +
      svgPath('M190,220 L256,160 L322,220 Z', '#CDA34D') +
      circle(240, 250, 22, '#FF4444') +
      circle(272, 250, 22, '#FF4444') +
      circle(240, 290, 22, '#FF4444')
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/scene_kids_park.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        circle(400, 160, 70, ORANGE) +
        rect(80, 260, 140, 160, ORANGE, 14) +
        rect(292, 260, 140, 160, ORANGE, 14) +
        circle(150, 240, 30, ORANGE) +
        circle(362, 240, 30, ORANGE) +
        rect(240, 180, 32, 100, ORANGE, 8)
      ) +
      circle(400, 160, 70, '#FFE066') +
      rect(80, 260, 140, 160, '#FFB8DA', 14) +
      rect(292, 260, 140, 160, '#8EE3D0', 14) +
      circle(150, 240, 30, '#FFF1BF') +
      circle(362, 240, 30, '#FFF1BF') +
      rect(240, 180, 32, 100, '#1E1B3A', 8)
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/scene_lost_bag.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(190, 260, 132, 180, ORANGE, 14) +
        rect(210, 220, 92, 50, ORANGE, 10) +
        line(256, 220, 256, 200, ORANGE, 8) +
        svgPath('M240,190 Q256,170 272,190', ORANGE) +
        line(230, 170, 260, 200, ORANGE, 5) +
        line(282, 170, 252, 200, ORANGE, 5)
      ) +
      rect(190, 260, 132, 180, '#CDA34D', 14) +
      rect(210, 220, 92, 50, '#1E1B3A', 10) +
      line(256, 220, 256, 200, '#1E1B3A', 8) +
      svgPath('M240,190 Q256,170 272,190', '#1E1B3A') +
      line(230, 170, 260, 200, '#1E1B3A', 5) +
      line(282, 170, 252, 200, '#1E1B3A', 5)
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/scene_market_stall.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(140, 280, 232, 160, ORANGE, 14) +
        svgPath('M140,280 L256,180 L372,280 Z', ORANGE) +
        rect(160, 300, 60, 80, ORANGE, 6) +
        rect(252, 300, 60, 80, ORANGE, 6) +
        rect(344, 300, 60, 80, ORANGE, 6)
      ) +
      rect(140, 280, 232, 160, '#CDA34D', 14) +
      svgPath('M140,280 L256,180 L372,280 Z', '#FFE066') +
      rect(160, 300, 60, 80, '#FF4444', 6) +
      rect(252, 300, 60, 80, '#8EE3D0', 6) +
      rect(344, 300, 60, 80, '#FFB8DA', 6)
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/scene_new_friend.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(160, 220, 160, 220, ORANGE, 14) +
        circle(240, 200, 32, ORANGE) +
        rect(300, 220, 160, 220, ORANGE, 14) +
        circle(380, 200, 32, ORANGE) +
        line(310, 290, 350, 330, ORANGE, 10) +
        line(350, 290, 310, 330, ORANGE, 10)
      ) +
      rect(160, 220, 160, 220, '#FFB8DA', 14) +
      circle(240, 200, 32, '#FFF1BF') +
      rect(300, 220, 160, 220, '#8EE3D0', 14) +
      circle(380, 200, 32, '#FFF1BF') +
      line(310, 290, 350, 330, '#1E1B3A', 10) +
      line(350, 290, 310, 330, '#1E1B3A', 10)
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/scene_rainy_window.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(110, 110, 292, 340, ORANGE, 14) +
        rect(130, 130, 252, 300, '#8EE3D0', 10) +
        line(130, 280, 382, 280, '#1E1B3A', 6) +
        line(256, 130, 256, 430, '#1E1B3A', 6) +
        circle(170, 170, 12, ORANGE) +
        circle(340, 220, 12, ORANGE) +
        circle(220, 330, 12, ORANGE)
      ) +
      rect(110, 110, 292, 340, '#1E1B3A', 14) +
      rect(130, 130, 252, 300, '#FFF1BF', 10) +
      line(130, 280, 382, 280, '#CDA34D', 6) +
      line(256, 130, 256, 430, '#CDA34D', 6) +
      circle(170, 170, 12, '#1E1B3A') +
      circle(340, 220, 12, '#1E1B3A') +
      circle(220, 330, 12, '#1E1B3A')
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/scene_teacher_cruz.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(180, 200, 152, 240, ORANGE, 14) +
        circle(256, 180, 36, ORANGE) +
        rect(210, 300, 92, 60, ORANGE, 8) +
        rect(220, 380, 72, 60, ORANGE, 8) +
        svgPath('M220,320 Q256,360 292,320', ORANGE)
      ) +
      rect(180, 200, 152, 240, '#FFB8DA', 14) +
      circle(256, 180, 36, '#FFF1BF') +
      rect(210, 300, 92, 60, '#FFE066', 8) +
      rect(220, 380, 72, 60, '#CDA34D', 8) +
      svgPath('M220,320 Q256,360 292,320', '#FFF1BF')
    ) +
    closeSvg()
});

/* ============================================================
   ROBOT STICKERS (g3)
   ============================================================ */

entries.push({
  path: 'images/g3/robot_idle.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(180, 220, 152, 220, ORANGE, 16) +
        rect(200, 170, 112, 60, ORANGE, 12) +
        circle(256, 160, 32, ORANGE) +
        rect(220, 280, 72, 50, ORANGE, 8) +
        circle(232, 240, 14, ORANGE) +
        circle(280, 240, 14, ORANGE) +
        svgPath('M256,270 Q256,290 256,270', ORANGE)
      ) +
      rect(180, 220, 152, 220, '#8EE3D0', 16) +
      rect(200, 170, 112, 60, '#FFF1BF', 12) +
      circle(256, 160, 32, '#FFF1BF') +
      rect(220, 280, 72, 50, '#1E1B3A', 8) +
      circle(232, 240, 14, '#1E1B3A') +
      circle(280, 240, 14, '#1E1B3A')
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/robot_glitch.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(180, 220, 152, 220, ORANGE, 16) +
        rect(200, 170, 112, 60, ORANGE, 12) +
        circle(256, 160, 32, ORANGE) +
        rect(220, 280, 72, 50, ORANGE, 8) +
        line(220, 235, 240, 235, ORANGE, 8) +
        line(272, 235, 292, 235, ORANGE, 8) +
        line(242, 248, 270, 268, ORANGE, 8) +
        circle(256, 300, 20, ORANGE)
      ) +
      rect(180, 220, 152, 220, '#CDA34D', 16) +
      rect(200, 170, 112, 60, '#FFF1BF', 12) +
      circle(256, 160, 32, '#FFF1BF') +
      rect(220, 280, 72, 50, '#1E1B3A', 8) +
      line(220, 235, 240, 235, '#1E1B3A', 8) +
      line(272, 235, 292, 235, '#1E1B3A', 8) +
      line(242, 248, 270, 268, '#1E1B3A', 8) +
      circle(256, 300, 20, '#1E1B3A')
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/robot_fixed.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(180, 220, 152, 220, ORANGE, 16) +
        rect(200, 170, 112, 60, ORANGE, 12) +
        circle(256, 160, 32, ORANGE) +
        rect(220, 280, 72, 50, ORANGE, 8) +
        circle(232, 240, 14, ORANGE) +
        circle(280, 240, 14, ORANGE) +
        line(240, 270, 272, 270, ORANGE, 6) +
        circle(256, 310, 24, ORANGE)
      ) +
      rect(180, 220, 152, 220, '#8EE3D0', 16) +
      rect(200, 170, 112, 60, '#FFF1BF', 12) +
      circle(256, 160, 32, '#FFF1BF') +
      rect(220, 280, 72, 50, '#1E1B3A', 8) +
      circle(232, 240, 14, '#1E1B3A') +
      circle(280, 240, 14, '#1E1B3A') +
      line(240, 270, 272, 270, '#FFE066', 6) +
      circle(256, 310, 24, '#FFE066')
    ) +
    closeSvg()
});

entries.push({
  path: 'images/g3/robot_celebrate.png',
  svg: openSvg() +
    sticker(
      group(`translate(${SHADOW},${SHADOW})`,
        rect(180, 220, 152, 220, ORANGE, 16) +
        rect(200, 170, 112, 60, ORANGE, 12) +
        circle(256, 160, 32, ORANGE) +
        rect(220, 280, 72, 50, ORANGE, 8) +
        circle(232, 240, 14, ORANGE) +
        circle(280, 240, 14, ORANGE) +
        line(170, 240, 190, 200, ORANGE, 10) +
        line(342, 240, 322, 200, ORANGE, 10) +
        circle(256, 110, 18, ORANGE) +
        circle(300, 130, 16, ORANGE) +
        circle(212, 130, 16, ORANGE)
      ) +
      rect(180, 220, 152, 220, '#8EE3D0', 16) +
      rect(200, 170, 112, 60, '#FFF1BF', 12) +
      circle(256, 160, 32, '#FFF1BF') +
      rect(220, 280, 72, 50, '#1E1B3A', 8) +
      circle(232, 240, 14, '#1E1B3A') +
      circle(280, 240, 14, '#1E1B3A') +
      line(170, 240, 190, 200, '#FFE066', 10) +
      line(342, 240, 322, 200, '#FFE066', 10) +
      circle(256, 110, 18, '#FFE066') +
      circle(300, 130, 16, '#FFE066') +
      circle(212, 130, 16, '#FFE066')
    ) +
    closeSvg()
});

async function main() {
  for (const entry of entries) {
    await make(entry);
  }
  console.log(`Generated ${entries.length} PNG assets.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
