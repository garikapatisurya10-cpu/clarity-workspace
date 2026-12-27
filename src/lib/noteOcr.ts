interface TauriCore {
  invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

function getTauriCore(): TauriCore | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { __TAURI__?: { core?: TauriCore } };
  return w.__TAURI__?.core ?? null;
}

/**
 * Reads an image directly from the native macOS clipboard (NSPasteboard PNG/TIFF)
 * and runs Apple Vision OCR (~120ms, 0 idle RAM). Returns null if clipboard has no image.
 */
export async function ocrMacClipboardImage(): Promise<string | null> {
  const core = getTauriCore();
  if (!core) return null;
  return core.invoke<string | null>('ocr_clipboard_image');
}

/**
 * Runs on-demand offline OCR on a pasted Blob image using native macOS Apple Vision
 * (VNRecognizeTextRequest) via Tauri — zero idle RAM, zero cloud tokens.
 */
export async function ocrPastedImageBlob(blob: Blob): Promise<string> {
  const core = getTauriCore();
  if (!core) {
    throw new Error('Offline image OCR is available in the macOS Clarity desktop app.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read pasted image'));
    reader.readAsDataURL(blob);
  });

  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  return core.invoke<string>('ocr_image_base64', { base64Image: base64 });
}
