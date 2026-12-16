/**
 * Prepare a visual before upload: cover-crop to the display ratio, resize and
 * compress to WebP (with a JPEG fallback) so the payload stays small enough for
 * the serverless API.
 *
 * Shop products are displayed in 16:10, projects in 16:9.
 */
export const PRODUCT_IMAGE_WIDTH = 1600;
export const PRODUCT_IMAGE_HEIGHT = 1000;
export const PRODUCT_IMAGE_RATIO = PRODUCT_IMAGE_WIDTH / PRODUCT_IMAGE_HEIGHT;
export const PROJECT_IMAGE_WIDTH = 1600;
export const PROJECT_IMAGE_HEIGHT = 900;
export const PROJECT_IMAGE_RATIO = PROJECT_IMAGE_WIDTH / PROJECT_IMAGE_HEIGHT;
export const MAX_SOURCE_IMAGE_BYTES = 15 * 1024 * 1024;

export function computeCoverCrop(width, height, targetRatio = PRODUCT_IMAGE_RATIO) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { sx: 0, sy: 0, sw: 0, sh: 0 };
  }

  if (width / height > targetRatio) {
    const sw = height * targetRatio;
    return { sx: (width - sw) / 2, sy: 0, sw, sh: height };
  }

  const sh = width / targetRatio;
  return { sx: 0, sy: (height - sh) / 2, sw: width, sh };
}

export function validateImageFile(file) {
  if (!file) return 'Aucun fichier sélectionné.';
  if (!String(file.type || '').startsWith('image/')) {
    return 'Choisissez un fichier image (JPG, PNG, WebP…).';
  }
  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    return 'L’image source dépasse 15 Mo.';
  }
  return '';
}

async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close?.(),
      };
    } catch {
      // Fall back to an <img> element below.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Image illisible ou format non pris en charge.'));
      img.src = url;
    });
    return {
      source: image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      close: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Lecture de l’image impossible.'));
    reader.readAsDataURL(blob);
  });
}

export async function prepareImage(
  file,
  { width = PRODUCT_IMAGE_WIDTH, height = PRODUCT_IMAGE_HEIGHT } = {}
) {
  const validationError = validateImageFile(file);
  if (validationError) throw new Error(validationError);

  const decoded = await decodeImage(file);
  try {
    const { sx, sy, sw, sh } = computeCoverCrop(decoded.width, decoded.height, width / height);
    if (!sw || !sh) throw new Error('Dimensions d’image invalides.');

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas indisponible dans ce navigateur.');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(decoded.source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    let blob = await canvasToBlob(canvas, 'image/webp', 0.86);
    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, 'image/jpeg', 0.88);
    }
    if (!blob) throw new Error('Conversion de l’image impossible.');

    const dataUrl = await blobToDataUrl(blob);
    return {
      dataUrl,
      blob,
      width,
      height,
      type: blob.type,
      size: blob.size,
    };
  } finally {
    decoded.close();
  }
}

export function prepareProductImage(file) {
  return prepareImage(file, {
    width: PRODUCT_IMAGE_WIDTH,
    height: PRODUCT_IMAGE_HEIGHT,
  });
}

export function prepareProjectImage(file) {
  return prepareImage(file, {
    width: PROJECT_IMAGE_WIDTH,
    height: PROJECT_IMAGE_HEIGHT,
  });
}
