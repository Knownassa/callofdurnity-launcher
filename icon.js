// Original twin chevrons on a rounded indigo tile.
const { PNG } = require('pngjs')
const tile = new PNG({ width: 512, height: 512 })
for (let y = 0; y < 512; y++) {
  for (let x = 0; x < 512; x++) {
    const dx = Math.max(0, Math.abs(x - 256) - 152)
    const dy = Math.max(0, Math.abs(y - 256) - 152)
    const offset = y - Math.abs(x - 256) * .64
    const stripe = Math.abs(x - 256) < 150 &&
      ((offset > 96 && offset < 176) || (offset > 228 && offset < 308))
    tile.data.set(stripe ? [99, 249, 196, 255] :
      [18, 22, 43, Math.hypot(dx, dy) <= 104 ? 255 : 0], (512 * y + x) * 4)
  }
}
require('node:fs').writeFileSync('app/icon.png', PNG.sync.write(tile))
