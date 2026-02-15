/**
 * Generate a mask image (same size as original): black background, white spots at points.
 * Returns a Blob (PNG) for upload.
 * Spot radius matches canvas display size for consistency.
 */

const SPOT_RADIUS = 8;

export function generateMaskBlob(width, height, spots) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  for (const { x, y } of spots) {
    ctx.beginPath();
    ctx.arc(Math.round(x), Math.round(y), SPOT_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Mask export failed'))),
      'image/png',
      1
    );
  });
}
