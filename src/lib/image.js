const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif'];

/**
 * Reads an uploaded image and normalises it to a PNG data URL (keeps transparency),
 * downscaled so it stays small enough for LocalStorage. Returns { dataUrl, width, height }.
 */
export async function processImageFile(file, { maxSize = 800, maxBytes = 4 * 1024 * 1024 } = {}) {
  if (!file) throw new Error('No file selected.');
  if (!ACCEPTED.includes(file.type)) throw new Error('Please upload a PNG, JPG, WEBP or SVG image.');
  if (file.size > maxBytes) throw new Error('Image is too large. Please use a file under 4 MB.');

  const src = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Could not read the file.'));
    r.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('This image could not be opened.'));
    i.src = src;
  });

  let w = img.naturalWidth || img.width || 600;
  let h = img.naturalHeight || img.height || 200;
  const scale = Math.min(1, maxSize / Math.max(w, h));
  w = Math.max(1, Math.round(w * scale));
  h = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  return { dataUrl: canvas.toDataURL('image/png'), width: w, height: h };
}
