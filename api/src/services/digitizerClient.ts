import axios, { AxiosInstance } from 'axios';
import { config } from '@/config';
import { logger } from '@/utils/logger';
import { AppError } from '@/middleware/errorHandler';
import type { JobSettings } from '@/types';

export interface DigitizerResult {
  dstBase64: string;
  previewBase64: string;
  stitchCount: number;
  threadColors: Array<{ hex: string; name: string; pixel_percentage: number }>;
  estimatedSewTimeMinutes: number;
  processingTimeMs: number;
}

export interface DigitizerProgress {
  type: 'progress';
  stage: string;
  progress: number;
  message: string;
}

export interface DigitizerStreamEvent {
  type: 'progress' | 'result' | 'error';
  stage?: string;
  progress?: number;
  message?: string;
  dstBase64?: string;
  previewBase64?: string;
  stitchCount?: number;
  threadColors?: Array<{ hex: string; name: string; pixel_percentage: number }>;
  estimatedSewTimeMinutes?: number;
  processingTimeMs?: number;
}

class DigitizerClient {
  private client: AxiosInstance;

  constructor() {
    const headers: Record<string, string> = {};
    const apiKey = process.env['DIGITIZER_API_KEY'];
    if (apiKey) {
      headers['X-API-Key'] = apiKey;
    }

    this.client = axios.create({
      baseURL: config.digitizerUrl,
      timeout: 180000, // 3 minutes
      maxContentLength: 100 * 1024 * 1024, // 100MB
      headers,
    });
  }

  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.client.get('/health', { timeout: 5000 });
      return response.status === 200;
    } catch {
      return false;
    }
  }

  async callDigitizer(
    imageBuffer: Buffer,
    filename: string,
    settings: JobSettings
  ): Promise<DigitizerResult> {
    try {
      const formData = new FormData();
      const ext = filename.split('.').pop()?.toLowerCase() ?? 'png';
      const mimeType = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/png';
      const blob = new Blob([imageBuffer], { type: mimeType });
      formData.append('image', blob, filename);
      formData.append('settings', JSON.stringify(settings));

      const response = await this.client.post<DigitizerResult>('/digitize', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      return response.data;
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status ?? 500;
        const message = err.response?.data?.error?.message ?? err.message;
        logger.error({ err, status, message }, 'Digitizer HTTP call failed');
        throw new AppError(
          `Digitizer service error: ${message}`,
          status,
          'DIGITIZER_ERROR'
        );
      }
      throw err;
    }
  }

  async callDigitizerStream(
    imageBuffer: Buffer,
    filename: string,
    settings: JobSettings,
    onProgress: (event: DigitizerProgress) => void
  ): Promise<DigitizerResult> {
    try {
      const formData = new FormData();
      const ext = filename.split('.').pop()?.toLowerCase() ?? 'png';
      const mimeType = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/png';
      const blob = new Blob([imageBuffer], { type: mimeType });
      formData.append('image', blob, filename);
      formData.append('settings', JSON.stringify(settings));

      const response = await this.client.post('/digitize', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Accept': 'application/x-ndjson',
        },
        responseType: 'stream',
        timeout: 180000,
      });

      return new Promise<DigitizerResult>((resolve, reject) => {
        const chunks: Buffer[] = [];
        const stream = response.data as AsyncIterable<Buffer>;

        (async () => {
          try {
            for await (const chunk of stream) {
              chunks.push(chunk);
              const text = chunk.toString('utf-8');
              const lines = text.split('\n').filter((l: string) => l.trim().length > 0);

              for (const line of lines) {
                try {
                  const event: DigitizerStreamEvent = JSON.parse(line);

                  if (event.type === 'progress') {
                    onProgress({
                      type: 'progress',
                      stage: event.stage ?? 'unknown',
                      progress: event.progress ?? 0,
                      message: event.message ?? '',
                    });
                  } else if (event.type === 'result') {
                    resolve({
                      dstBase64: event.dstBase64 ?? '',
                      previewBase64: event.previewBase64 ?? '',
                      stitchCount: event.stitchCount ?? 0,
                      threadColors: event.threadColors ?? [],
                      estimatedSewTimeMinutes: event.estimatedSewTimeMinutes ?? 0,
                      processingTimeMs: event.processingTimeMs ?? 0,
                    });
                    return;
                  } else if (event.type === 'error') {
                    reject(new AppError(event.message ?? 'Digitizer error', 500, 'DIGITIZER_ERROR'));
                    return;
                  }
                } catch {
                  // Skip invalid JSON lines
                }
              }
            }

            // If we get here without a result event, try to parse the whole response
            const fullResponse = Buffer.concat(chunks).toString('utf-8');
            const result: DigitizerResult = JSON.parse(fullResponse);
            resolve(result);
          } catch (err) {
            reject(err);
          }
        })();
      });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        throw new AppError(
          `Digitizer service error: ${err.message}`,
          err.response?.status ?? 500,
          'DIGITIZER_ERROR'
        );
      }
      throw err;
    }
  }
}

export const digitizerClient = new DigitizerClient();
