import { resolveBackend } from "./aiFlashcards";

export type NoteSummaryPayload = {
  noteTitle: string;
  noteContent: string;
  maxSentences?: number;
};

export type NoteSummaryResponse = {
  summary: string;
  keyPoints?: string[];
};

export type NoteSummaryRequestDebug = {
  id: string;
  endpoint: string;
  strategy: ReturnType<typeof resolveBackend>["strategy"];
  rawEnvValue: string;
  startedAtMs: number;
  durationMs: number | null;
  phase: "start" | "network-error" | "http-error" | "success";
  status?: number;
  statusText?: string;
  note?: string;
};

export type NoteSummaryRequestResult = {
  data: NoteSummaryResponse;
  debug: NoteSummaryRequestDebug;
};

export class NoteSummaryRequestError extends Error {
  public readonly debug: NoteSummaryRequestDebug;

  constructor(message: string, debug: NoteSummaryRequestDebug) {
    super(message);
    this.name = "NoteSummaryRequestError";
    this.debug = debug;
  }
}

function nowMs(): number {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

let requestCounter = 0;
function nextRequestId(): string {
  requestCounter = (requestCounter + 1) % Number.MAX_SAFE_INTEGER;
  return `${Date.now().toString(36)}-${requestCounter.toString(36)}`;
}

export async function requestNoteSummary(
  payload: NoteSummaryPayload
): Promise<NoteSummaryRequestResult> {
  const backend = resolveBackend();
  const endpoint =
    backend.baseUrl.length > 0 ? `${backend.baseUrl}/api/ai/summary` : "/api/ai/summary";

  const debug: NoteSummaryRequestDebug = {
    id: nextRequestId(),
    endpoint,
    strategy: backend.strategy,
    rawEnvValue: backend.rawEnvValue,
    startedAtMs: nowMs(),
    durationMs: null,
    phase: "start"
  };

  const debugLabel = `[aiSummary#${debug.id}] POST ${endpoint} (strategy=${backend.strategy}${
    backend.rawEnvValue ? `, env=${backend.rawEnvValue}` : ""
  })`;

  if (import.meta.env.DEV) {
    console.info(debugLabel);
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Debug-Backend-Strategy": backend.strategy
      },
      body: JSON.stringify(payload)
    });
  } catch (networkError) {
    debug.durationMs = nowMs() - debug.startedAtMs;
    debug.phase = "network-error";
    debug.note = networkError instanceof Error ? networkError.message : String(networkError);
    throw new NoteSummaryRequestError(
      `${debugLabel} failed before reaching the backend: ${debug.note}`,
      debug
    );
  }

  debug.durationMs = nowMs() - debug.startedAtMs;
  debug.status = response.status;
  debug.statusText = response.statusText;

  if (!response.ok) {
    debug.phase = "http-error";
    debug.note = `${response.status} ${response.statusText}`;
    throw new NoteSummaryRequestError(
      `${debugLabel} failed: the backend returned ${response.status} ${response.statusText}`,
      debug
    );
  }

  const data = (await response.json()) as NoteSummaryResponse;
  debug.phase = "success";
  return { data, debug };
}
