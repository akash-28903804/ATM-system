import { extractDemoCardDetails } from '../../../shared/cardOcr.mjs';

export async function scanDemoCardImage(image, onProgress) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger(message) {
      onProgress?.({
        status: message.status,
        progress: Number.isFinite(message.progress) ? message.progress : 0
      });
    }
  });

  try {
    const { data } = await worker.recognize(image);
    return extractDemoCardDetails(data);
  } finally {
    await worker.terminate();
  }
}
