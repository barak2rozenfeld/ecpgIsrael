const MAX_EDGE = 480;
const MAX_DATA_URL_LENGTH = 700_000;

export async function fileToBrandLogo(file: File): Promise<string> {
  if (file.type !== "image/png" && file.type !== "image/jpeg") {
    throw new Error("אפשר להעלות רק קובץ PNG או JPEG");
  }

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("לא ניתן לפתוח את הקובץ. אפשר לבחור תמונה אחרת");
  });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("לא ניתן לעבד את תמונת הלוגו");
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const png = canvas.toDataURL("image/png");
  if (png.length <= MAX_DATA_URL_LENGTH) return png;

  const jpeg = canvas.toDataURL("image/jpeg", 0.86);
  if (jpeg.length <= MAX_DATA_URL_LENGTH) return jpeg;

  throw new Error("קובץ הלוגו גדול מדי. אפשר לבחור תמונה קטנה יותר");
}
