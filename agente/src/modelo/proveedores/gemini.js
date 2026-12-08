import { createGoogle } from "@ai-sdk/google";

export function createGeminiCandidate({ apiKey, modelId }) {
  const google = createGoogle({ apiKey });
  return {
    name: "gemini",
    model: google(modelId),
  };
}
