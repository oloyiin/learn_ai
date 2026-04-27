import { resolveBackend } from "@/lib/aiFlashcards";

export type PdfParseResponse = {
    text?: string;
    message?: string;
    filename?: string;
    error?: string;
};

async function handlePdfResponse(res: Response): Promise<PdfParseResponse> {
    const data = (await res.json()) as PdfParseResponse;

    if (!res.ok || data.error) {
        throw new Error(data.error || `Failed to parse PDF (status ${res.status})`);
    }

    return data;
}

export async function parsePdf(file: File): Promise<PdfParseResponse> {
    const backend = resolveBackend();
    const url = `${backend.baseUrl}/api/pdf/parse`;
    console.log(url);
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(url, {
        method: "POST",
        body: formData
    });

    return handlePdfResponse(res);
}