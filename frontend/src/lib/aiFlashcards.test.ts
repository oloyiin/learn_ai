/// <reference types="vitest" />

import { describe, expect, test, vi, beforeEach, afterEach } from "vitest";
import {
  previewAiFlashcardEndpoint,
  requestAiFlashcards,
  AiFlashcardRequestError,
  type AiFlashcardResponse,
} from "./aiFlashcards";

const originalEnv = { ...import.meta.env };

describe("aiFlashcards backend resolution", () => {
  beforeEach(() => {
    // reset env between tests
    (import.meta as any).env = { ...originalEnv };
  });

  test("uses default /api/ai/flashcards in dev with no env", () => {
    (import.meta as any).env.DEV = true;
    (import.meta as any).env.VITE_BACKEND_URL = "";

    const { endpoint, strategy } = previewAiFlashcardEndpoint();

    expect(endpoint).toBe("/api/ai/flashcards");
    expect(strategy).toBe("same-origin-proxy");
  });

  test("uses same-origin proxy even when VITE_BACKEND_URL is set", () => {
    (import.meta as any).env.DEV = false;
    (import.meta as any).env.VITE_BACKEND_URL = "https://api.example.com";

    const { endpoint, strategy } = previewAiFlashcardEndpoint();

    // This matches your current resolveBackend behaviour
    expect(endpoint).toBe("/api/ai/flashcards");
    expect(strategy).toBe("same-origin-proxy");
  });
});

describe("requestAiFlashcards", () => {
  const payload = { noteTitle: "Title", noteContent: "Content", maxFlashcards: 3 };

  beforeEach(() => {
    (import.meta as any).env = { ...originalEnv, DEV: false };
    vi.spyOn(global, "fetch");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("sends POST and returns data on success", async () => {
    const fakeResponse: AiFlashcardResponse = {
      suggestedFolderName: "My deck",
      flashcards: [
        { question: "Q1", answer: "A1" },
        { question: "Q2", answer: "A2" },
      ],
    };

    (fetch as any).mockResolvedValueOnce({
      ok: true,
      status: 200,
      statusText: "OK",
      json: async () => fakeResponse,
    } as Response);

    const { data, debug } = await requestAiFlashcards(payload);

    expect(fetch).toHaveBeenCalledWith(
      "/api/ai/flashcards",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
          "X-Debug-Backend-Strategy": expect.any(String),
        }),
        body: JSON.stringify(payload),
      }),
    );

    expect(data).toEqual(fakeResponse);
    expect(debug.phase).toBe("success");
    expect(debug.status).toBe(200);
  });

  test("throws AiFlashcardRequestError on HTTP error", async () => {
    (fetch as any).mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: "Server Error",
      json: async () => ({ message: "Something went wrong" }),
    } as Response);

    const error = await requestAiFlashcards(payload).catch(
      (e) => e as AiFlashcardRequestError,
    );

    expect(error).toBeInstanceOf(AiFlashcardRequestError);
    expect(error.debug.phase).toBe("http-error");
    expect(error.debug.status).toBe(500);
  });

  test("throws AiFlashcardRequestError on network error", async () => {
    (fetch as any).mockRejectedValueOnce(new Error("Network down"));

    const error = await requestAiFlashcards(payload).catch(
      (e) => e as AiFlashcardRequestError,
    );

    expect(error).toBeInstanceOf(AiFlashcardRequestError);
    expect(error.debug.phase).toBe("network-error");
    expect(error.debug.note).toContain("Network down");
  });

  test("throws if backend returns no flashcards", async () => {
    (fetch as any).mockResolvedValueOnce({
      ok: true,
      status: 200,
      statusText: "OK",
      json: async () => ({ suggestedFolderName: "X", flashcards: null }),
    } as Response);

    const error = await requestAiFlashcards(payload).catch(
      (e) => e as AiFlashcardRequestError,
    );

    expect(error).toBeInstanceOf(AiFlashcardRequestError);
    expect(error.debug.phase).toBe("http-error");
    expect(error.debug.note).toContain("did not return any flashcards");
  });
});