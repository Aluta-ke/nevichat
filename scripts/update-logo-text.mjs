import sharp from 'sharp';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync, copyFileSync } from 'fs';

function isOrange(r, g, b) {
  return r > 180 && g > 50 && g < 170 && b < 90;
}

function isWhite(r, g, b) {
  return r > 210 && g > 210 && b > 210;
}

function isDarkTextPixel(r, g, b) {
  return r < 70 && g < 70 && b < 70;
}

function isBadgeGreen(r, g, b) {
  return g > 100 && g >= r - 10 && b > 70 && b < 220 && r < 180 && !isOrange(r, g, b);
}

async function updateLogoPng(inputFile) {
  const pngBuffer = await sharp(inputFile).png().toBuffer();
  const image = await loadImage(pngBuffer);
  const canvas = createCanvas(image.width, image.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);

  const imageData = ctx.getImageData(0, 0, image.width, image.height);
  const { data, width, height } = imageData;

  let ominx = width;
  let omaxx = 0;
  let ominy = height;
  let omaxy = 0;
  let orangeCount = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (isOrange(data[i], data[i + 1], data[i + 2])) {
        orangeCount += 1;
        if (x < ominx) ominx = x;
        if (x > omaxx) omaxx = x;
        if (y < ominy) ominy = y;
        if (y > omaxy) omaxy = y;
      }
    }
  }
  if (orangeCount < 50) {
    throw new Error(`Could not find .Site text in ${inputFile}`);
  }

  const bandTop = Math.max(0, ominy - 10);
  const bandBot = Math.min(height - 1, omaxy + 10);
  const darkRight = Math.max(0, ominx + 2);

  let dminx = width;
  let dmaxx = 0;
  let dminy = height;
  let dmaxy = 0;
  let darkCount = 0;
  for (let y = bandTop; y <= bandBot; y++) {
    for (let x = 0; x < darkRight; x++) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (isOrange(r, g, b) || isWhite(r, g, b)) continue;
      if (isDarkTextPixel(r, g, b)) {
        darkCount += 1;
        if (x < dminx) dminx = x;
        if (x > dmaxx) dmaxx = x;
        if (y < dminy) dminy = y;
        if (y > dmaxy) dmaxy = y;
      }
    }
  }
  if (darkCount < 50) {
    throw new Error(`Could not find brand text in ${inputFile}`);
  }

  const padX = 2;
  const padY = 3;
  const eraseLeft = Math.max(0, dminx - padX);
  const eraseRight = Math.min(width - 1, dmaxx + padX);
  const eraseTop = Math.max(0, dminy - padY);
  const eraseBot = Math.min(height - 1, dmaxy + padY);
  const aboveY = Math.max(0, dminy - 5);
  const colAbove = new Array(width);
  for (let x = eraseLeft; x <= eraseRight; x++) {
    const ia = (aboveY * width + x) * 4;
    const above = [data[ia], data[ia + 1], data[ia + 2]];
    colAbove[x] = isBadgeGreen(above[0], above[1], above[2]) ? above : null;
  }
  for (let y = eraseTop; y <= eraseBot; y++) {
    for (let x = eraseLeft; x <= eraseRight; x++) {
      const i = (y * width + x) * 4;
      if (isOrange(data[i], data[i + 1], data[i + 2])) continue;
      const a = colAbove[x];
      if (!a) continue;
      data[i] = a[0];
      data[i + 1] = a[1];
      data[i + 2] = a[2];
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  const boxH = dmaxy - dminy + 1;
  const boxW = dmaxx - dminx + 1;
  let fontSize = Math.round(boxH * 0.86);
  ctx.fillStyle = '#111111';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  let metrics;
  do {
    ctx.font = `bold ${fontSize}px Arial, Helvetica, sans-serif`;
    metrics = ctx.measureText('NeviChat');
    if (metrics.width <= boxW * 1.02) break;
    fontSize -= 1;
  } while (fontSize > 12);

  const baseline = dmaxy - Math.max(1, Math.round(boxH * 0.08));
  ctx.fillText('NeviChat', dmaxx, baseline);

  const output = canvas.toBuffer('image/png');
  console.log(
    `Updated ${inputFile} ${width}x${height} orange=${ominx},${ominy}-${omaxx},${omaxy} dark=${dminx},${dminy}-${dmaxx},${dmaxy} font=${fontSize}`
  );
  return output;
}

const logoPng = await updateLogoPng('denichat-logo.webp');
const logoWebp = await sharp(logoPng).webp({ quality: 92 }).toBuffer();
writeFileSync('denichat-logo.webp', logoWebp);
copyFileSync('denichat-logo.webp', 'assets/denichat-logo-CnMczFfq.webp');
console.log('Wrote denichat-logo.webp and assets/denichat-logo-CnMczFfq.webp');

const favPng = await updateLogoPng('favicon-512.png');
writeFileSync('favicon-512.png', favPng);
for (const [file, size] of [
  ['favicon-192.png', 192],
  ['favicon-48.png', 48],
]) {
  writeFileSync(file, await sharp(favPng).resize(size, size).png().toBuffer());
  console.log(`Wrote ${file}`);
}
writeFileSync('favicon.ico', await sharp(favPng).resize(48, 48).png().toBuffer());
console.log('Wrote favicon.ico');
