import { createOpenAI } from "@ai-sdk/openai";
import { APICallError, jsonSchema, NoObjectGeneratedError, Output, streamText } from "ai";
import type { JSONSchema7 } from "ai";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";
const MODEL = "openai/gpt-6-astra";
const RUN_ID_HEADER = "X-Lovable-AIG-Run-ID";

function createRunIdFetch() {
  let runId: string | undefined;
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    if (runId && !headers.has(RUN_ID_HEADER)) headers.set(RUN_ID_HEADER, runId);
    const response = await fetch(input, { ...init, headers });
    runId ??= response.headers.get(RUN_ID_HEADER)?.trim() || undefined;
    return response;
  };
}

function friendlyError(error: unknown): Error {
  const status = APICallError.isInstance(error) ? error.statusCode : undefined;
  console.error("AI request failed", status, error);
  if (status === 402)
    return new Error("AI credits have run out for this workspace. Add credits to keep using AI features.");
  if (status === 429) return new Error("Too many AI requests right now. Please wait a moment and try again.");
  if (status === 403) return new Error("AI access is currently blocked for this workspace.");
  if (NoObjectGeneratedError.isInstance(error))
    return new Error("The AI couldn't produce a usable answer. Try rephrasing or adding more detail.");
  return new Error("The AI service is unavailable right now. Please try again shortly.");
}

/** Streams a structured response from Lovable AI and returns the final parsed object. */
export async function generateStructured<T>(opts: {
  instructions: string;
  prompt: string;
  schema: JSONSchema7;
}): Promise<T> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("AI is not configured for this app yet.");

  const provider = createOpenAI({
    baseURL: GATEWAY_URL,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: createRunIdFetch(),
  });

  try {
    const result = streamText({
      model: provider.responses(MODEL),
      instructions: opts.instructions,
      prompt: opts.prompt,
      output: Output.object({ schema: jsonSchema<T>(opts.schema) }),
      providerOptions: {
        openai: {
          forceReasoning: true,
          reasoningEffort: "low",
          reasoningSummary: "auto",
          store: false,
          include: ["reasoning.encrypted_content"],
        },
      },
    });
    return (await result.output) as T;
  } catch (error) {
    throw friendlyError(error);
  }
}
