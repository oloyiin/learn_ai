export type GeneratedFlashcard = {
  question: string;
  answer: string;
};

export type AiFlashcardResponse = {
  suggestedFolderName: string;
  flashcards: GeneratedFlashcard[];
};

type RequestPayload = {
  noteTitle: string;
  noteContent: string;
  maxFlashcards?: number;
};

const DEFAULT_BACKEND_URL = "http://localhost:8080";
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

type BackendResolution = {
  baseUrl: string;
  strategy: "same-origin-proxy" | "env-url" | "default-fallback";
  rawEnvValue: string;
};

export type AiFlashcardRequestDebug = {
  id: string;
  endpoint: string;
  strategy: BackendResolution["strategy"];
  rawEnvValue: string;
  startedAtMs: number;
  durationMs: number | null;
  status?: number;
  statusText?: string;
  phase: "start" | "network-error" | "http-error" | "success";
  note?: string;
};

export type AiFlashcardRequestResult = {
  data: AiFlashcardResponse;
  debug: AiFlashcardRequestDebug;
};

export class AiFlashcardRequestError extends Error {
  public readonly debug: AiFlashcardRequestDebug;

  constructor(message: string, debug: AiFlashcardRequestDebug) {
    super(message);
    this.name = "AiFlashcardRequestError";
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

function isBrowserLocalhost(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return LOCAL_HOSTNAMES.has(window.location.hostname);
}

function shouldUseSameOriginBackend(raw?: string): boolean {
  if (!raw || raw.trim().length === 0) {
    return import.meta.env.DEV;
  }

  try {
    const parsed = new URL(raw);
    const backendOnLocalhost = LOCAL_HOSTNAMES.has(parsed.hostname);
    return backendOnLocalhost && !isBrowserLocalhost();
  } catch {
    return false;
  }
}

function normalizeBaseUrl(raw: string): string {
  return raw.endsWith("/") ? raw.slice(0, -1) : raw;
}

export function resolveBackend(): BackendResolution {
  const raw = import.meta.env.VITE_BACKEND_URL?.trim() ?? "";
  const forceDirect =
    (import.meta.env.VITE_DEV_FORCE_DIRECT_BACKEND ?? "").toLowerCase() === "true";

  const parsedHost = (() => {
    try {
      return raw.length > 0 ? new URL(raw).hostname : "";
    } catch {
      return "";
    }
  })();

  const rawLooksLocal = parsedHost.length === 0 || LOCAL_HOSTNAMES.has(parsedHost);
  const devPreferProxy = import.meta.env.DEV && !forceDirect && isBrowserLocalhost() && rawLooksLocal;

  if (devPreferProxy || shouldUseSameOriginBackend(raw)) {
    return {
      baseUrl: "",
      strategy: "same-origin-proxy",
      rawEnvValue: raw
    };
  }

  if (raw.length > 0) {
    return {
      baseUrl: normalizeBaseUrl(raw),
      strategy: "env-url",
      rawEnvValue: raw
    };
  }

  if (import.meta.env.DEV) {
    return {
      baseUrl: "",
      strategy: "same-origin-proxy",
      rawEnvValue: raw
    };
  }

  return {
    baseUrl: DEFAULT_BACKEND_URL,
    strategy: "default-fallback",
    rawEnvValue: raw
  };
}

export function previewAiFlashcardEndpoint(): {
  endpoint: string;
  strategy: BackendResolution["strategy"];
  rawEnvValue: string;
} {
  const backend = resolveBackend();
  const endpoint = backend.baseUrl.length > 0 ? `${backend.baseUrl}/api/ai/flashcards` : "/api/ai/flashcards";
  return {
    endpoint,
    strategy: backend.strategy,
    rawEnvValue: backend.rawEnvValue
  };
}

export async function requestAiFlashcards(payload: RequestPayload): Promise<AiFlashcardRequestResult> {
  const backend = resolveBackend();
  const endpoint =
    backend.baseUrl.length > 0 ? `${backend.baseUrl}/api/ai/flashcards` : "/api/ai/flashcards";

  const debug: AiFlashcardRequestDebug = {
    id: nextRequestId(),
    endpoint,
    strategy: backend.strategy,
    rawEnvValue: backend.rawEnvValue,
    startedAtMs: nowMs(),
    durationMs: null,
    phase: "start"
  };

  const debugLabel = `[aiFlashcards#${debug.id}] POST ${endpoint} (strategy=${backend.strategy}${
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
    throw new AiFlashcardRequestError(
      `${debugLabel} failed before reaching the backend: ${debug.note}`,
      debug
    );
  }

  debug.durationMs = nowMs() - debug.startedAtMs;
  debug.status = response.status;
  debug.statusText = response.statusText;

  if (!response.ok) {
    let message = "AI flashcard generation failed.";
    try {
      const data = await response.json();
      if (typeof data?.message === "string") {
        message = data.message;
      } else if (typeof data?.error === "string") {
        message = data.error;
      }
    } catch {
      // Ignore – fallback to default message.
    }
    const statusLabel = `status ${response.status} ${response.statusText}`;
    debug.phase = "http-error";
    debug.note = `${message} (${statusLabel})`;
    throw new AiFlashcardRequestError(`${message} (${statusLabel}; ${debugLabel})`, debug);
  }

  const data = (await response.json()) as AiFlashcardResponse;
  if (!data.flashcards || !Array.isArray(data.flashcards)) {
    debug.phase = "http-error";
    debug.note = "AI did not return any flashcards.";
    throw new AiFlashcardRequestError("AI did not return any flashcards.", debug);
  }
  debug.phase = "success";
  if (import.meta.env.DEV) {
    const durationLabel =
      typeof debug.durationMs === "number" ? `${Math.round(debug.durationMs)}ms` : "unknown duration";
    console.info(
      `[aiFlashcards#${debug.id}] Received ${data.flashcards.length} flashcards in ${durationLabel} (status ${response.status})`
    );
  }
  return { data, debug };
}
