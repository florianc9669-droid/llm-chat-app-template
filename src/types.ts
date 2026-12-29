/**
 * Type definitions for the LLM chat application.
 */

export interface Env {
  AI: Ai;
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  TAVILY_API_KEY: string;
MEMORY: KVNamespace;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}
