import { createGroq } from "@ai-sdk/groq";

export function createGroqCandidate({ apiKey, modelId }) {
  const groq = createGroq({ apiKey });
  return {
    name: "groq",
    model: groq(modelId),
  };
}
