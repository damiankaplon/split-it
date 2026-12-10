const LONGEST_SIDE_OPENAI_READS = 2048
const SHRINKABLE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const JPEG_QUALITY = 0.9

export async function shrinkPhotoForRecognition(file: File): Promise<File> {
  if (!SHRINKABLE_TYPES.has(file.type)) return file
  const photo = await createImageBitmap(file, {imageOrientation: 'from-image'}).catch(() => null)
  if (!photo) return file
  try {
    const scale = LONGEST_SIDE_OPENAI_READS / Math.max(photo.width, photo.height)
    if (scale >= 1) return file
    const shrunk = await encodeJpeg(photo, Math.round(photo.width * scale), Math.round(photo.height * scale))
    if (!shrunk || shrunk.size >= file.size) return file
    return new File([shrunk], `${file.name.replace(/\.[^.]*$/, '')}.jpg`, {type: 'image/jpeg'})
  } finally {
    photo.close()
  }
}

function encodeJpeg(photo: ImageBitmap, width: number, height: number): Promise<Blob | null> {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return Promise.resolve(null)
  drawOnWhiteBackground(context, photo, width, height)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY))
}

function drawOnWhiteBackground(context: CanvasRenderingContext2D, photo: ImageBitmap, width: number, height: number) {
  context.fillStyle = 'white'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(photo, 0, 0, width, height)
}
