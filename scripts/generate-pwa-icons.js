#!/usr/bin/env node
/**
 * Generates the PWA manifest icons from a simple inline SVG lettermark,
 * since there's no existing high-resolution brand asset to derive them
 * from (public/favicon.ico only goes up to 32x32). Re-run this whenever
 * the brand mark changes: node scripts/generate-pwa-icons.js
 */

const sharp = require('sharp')
const path = require('path')
const fs = require('fs')

const OUT_DIR = path.join(__dirname, '..', 'public', 'icons')
const SIZES = [192, 512]

function svgIcon(size) {
  const fontSize = Math.round(size * 0.42)
  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#4f46e5" />
          <stop offset="100%" stop-color="#7c3aed" />
        </linearGradient>
      </defs>
      <rect width="${size}" height="${size}" fill="url(#g)" />
      <text
        x="50%" y="54%"
        font-family="Arial, sans-serif"
        font-weight="900"
        font-size="${fontSize}"
        fill="white"
        text-anchor="middle"
        dominant-baseline="middle"
      >TF</text>
    </svg>
  `)
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })

  for (const size of SIZES) {
    const outPath = path.join(OUT_DIR, `icon-${size}.png`)
    await sharp(svgIcon(size)).png().toFile(outPath)
    console.log(`Generated ${path.relative(process.cwd(), outPath)}`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
