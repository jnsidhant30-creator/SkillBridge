/**
 * SkillBridge Observability & Resilient Client Utilities
 * Provides structured telemetry, logging, and exponential backoff retry mechanics.
 */

export interface TelemetryEvent {
  eventName: string;
  category: 'AUTH' | 'MATCHING' | 'RECRUITMENT' | 'ASSESSMENT' | 'SECURITY' | 'API';
  userId?: string;
  role?: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

class ObservabilityService {
  private logBuffer: TelemetryEvent[] = [];
  private readonly maxBufferSize = 100;

  /**
   * Log an application telemetry or security event.
   */
  public logEvent(
    category: TelemetryEvent['category'],
    eventName: string,
    metadata?: Record<string, any>,
    userId?: string,
    role?: string
  ) {
    const event: TelemetryEvent = {
      category,
      eventName,
      userId,
      role,
      timestamp: new Date().toISOString(),
      metadata,
    };

    this.logBuffer.push(event);
    if (this.logBuffer.length > this.maxBufferSize) {
      this.logBuffer.shift();
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Observability:${category}] ${eventName}`, metadata || '');
    }
  }

  /**
   * Retrieve recent in-memory telemetry events for debugging and health inspection.
   */
  public getRecentEvents(): TelemetryEvent[] {
    return [...this.logBuffer];
  }

  /**
   * Execute an async action with exponential backoff and jitter.
   */
  public async withRetry<T>(
    fn: () => Promise<T>,
    options: { maxRetries?: number; initialDelayMs?: number; maxDelayMs?: number; contextName?: string } = {}
  ): Promise<T> {
    const { maxRetries = 3, initialDelayMs = 300, maxDelayMs = 3000, contextName = 'Operation' } = options;
    let attempt = 0;
    let currentDelay = initialDelayMs;

    while (attempt < maxRetries) {
      try {
        return await fn();
      } catch (err: any) {
        attempt++;
        if (attempt >= maxRetries) {
          this.logEvent('API', 'RETRY_EXHAUSTED', {
            contextName,
            attempt,
            maxRetries,
            error: err?.message || String(err),
          });
          throw err;
        }

        const jitter = Math.random() * 0.3 + 0.85; // 0.85 - 1.15 jitter
        const sleepTime = Math.min(currentDelay * jitter, maxDelayMs);

        this.logEvent('API', 'RETRY_ATTEMPT', {
          contextName,
          attempt,
          delayMs: Math.round(sleepTime),
        });

        await new Promise((resolve) => setTimeout(resolve, sleepTime));
        currentDelay *= 2;
      }
    }

    throw new Error(`${contextName} failed after ${maxRetries} attempts`);
  }
}

export const Observability = new ObservabilityService();
