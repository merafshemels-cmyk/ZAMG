const MAX_FILE_BYTES = 12 * 1024 * 1024
const MAX_SIDE_PX = 1280
const KEEP_ORIGINAL_BYTES = 900_000
const JPEG_QUALITY = 0.82

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('The photo could not be read.'))
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.readAsDataURL(file)
  })
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onerror = () => reject(new Error('The photo could not be opened.'))
    image.onload = () => resolve(image)
    image.src = source
  })
}

/**
 * Turns a camera or gallery photo into a compact data URL. Photos are stored in
 * the browser alongside the workbook session, so huge originals would break
 * saving. Images stay recognisable at 1280 px and are converted to JPEG only
 * when they need to shrink.
 */
export async function photoFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a photo (an image file).')
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('That photo is larger than 12 MB. Please choose a smaller one.')
  }

  const original = await readFileAsDataUrl(file)
  const image = await loadImage(original)
  const longestSide = Math.max(image.naturalWidth, image.naturalHeight)
  const scale = Math.min(1, MAX_SIDE_PX / longestSide)

  if (scale >= 1 && original.length <= KEEP_ORIGINAL_BYTES) return original

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))

  const context = canvas.getContext('2d')
  if (!context) return original

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY)
}
