/// <reference types="vitest" />

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

vi.mock("./aiFlashcards", () => ({
  resolveBackend: () => ({
    baseUrl: "",
    strategy: "same-origin-proxy",
    rawEnvValue: ""
  })
}));

import { NoteSummaryRequestError, requestNoteSummary } from "./aiSummary";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("requestNoteSummary", () => {
  it("sends the note payload to the summary endpoint", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      json: () => Promise.resolve({ summary: "text", keyPoints: ["pt1"] })
    } as Response);

    const result = await requestNoteSummary({
      noteTitle: "Title",
      noteContent: "Body",
      maxSentences: 4
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/ai/summary", expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({ "Content-Type": "application/json" })
    }));
    expect(result.data.summary).toBe("text");
    expect(result.data.keyPoints).toEqual(["pt1"]);
    expect(result.debug.endpoint).toBe("/api/ai/summary");
    expect(result.debug.phase).toBe("success");
  });

  it("throws when the backend responds with an error status", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 503,
      statusText: "Service Unavailable",
      json: () => Promise.resolve({ message: "disabled" })
    } as Response);

    let error: NoteSummaryRequestError | undefined;
    await expect(requestNoteSummary({
      noteTitle: "Title",
      noteContent: "Body"
    }).catch((exception: unknown) => {
      error = exception as NoteSummaryRequestError;
      throw exception;
    })).rejects.toBeInstanceOf(NoteSummaryRequestError);

    if (!error) {
      throw new Error("Expected requestNoteSummary to throw.");
    }
    expect(error.debug.phase).toBe("http-error");
    expect(error.debug.status).toBe(503);
  });

  it("surfaces network failures with debug metadata", async () => {
    fetchMock.mockRejectedValue(new Error("boom"));

    let error: NoteSummaryRequestError | undefined;
    await expect(requestNoteSummary({
      noteTitle: "Title",
      noteContent: "Body"
    }).catch((exception: unknown) => {
      error = exception as NoteSummaryRequestError;
      throw exception;
    })).rejects.toBeInstanceOf(NoteSummaryRequestError);

    if (!error) {
      throw new Error("Expected requestNoteSummary to throw.");
    }
    expect(error.debug.phase).toBe("network-error");
    expect(error.debug.note).toBe("boom");
  });
});
