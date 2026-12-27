/**
 * Runs on-demand offline OCR on a pasted image using native macOS Apple Vision
 * (VNRecognizeTextRequest) via Tauri — zero idle RAM, zero cloud tokens.
 */
export async function ocrPastedImageBlob(blob: Blob): Promise<string> {
  const w =
    typeof window !== 'undefined'
      ? (window as unknown as {
          __TAURI__?: {
            core?: { invoke: <T>(cmd: string, args: Record<string, unknown>) => Promise<T> };
          };
        })
      : null;

  if (!w?.__TAURI__?.core) {
    throw new Error('Offline image OCR is available in the macOS Clarity desktop app.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read pasted image'));
    reader.readAsDataURL(blob);
  });

  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  return w.__TAURI__.core.invoke<string>('ocr_image_base64', { base64Image: base64 });
}
