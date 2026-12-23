import {fileURLToPath} from 'node:url'
import sharp from 'sharp'
import {mkdir, writeFile} from 'node:fs/promises'

await mkdir('out/icons', {recursive: true})
const source = new URL('./electron-icon.svg', import.meta.url)
const sizes = [16, 24, 32, 48, 64, 128, 256]
const images = await Promise.all(sizes.map(size =>
  sharp(fileURLToPath(source)).resize(size).png().toBuffer()
))
const header = Buffer.alloc(6 + 16 * sizes.length)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(sizes.length, 4)
let offset = header.length
images.forEach((image, i) => {
  const pos = 6 + i * 16
  header[pos] = header[pos + 1] = sizes[i] % 256
  header.writeUInt16LE(1, pos + 4)
  header.writeUInt16LE(32, pos + 6)
  header.writeUInt32LE(image.length, pos + 8)
  header.writeUInt32LE(offset, pos + 12)
  offset += image.length
})
await writeFile('out/icons/icon.ico', Buffer.concat([header, ...images]))
await writeFile('out/icons/icon.png', images.at(-1))
