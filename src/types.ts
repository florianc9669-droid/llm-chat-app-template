/**
 * Configuration de l'agent IA personnel.
 */
export interface Env {
  AI: Ai;
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
  TAVILY_API_KEY: string;
  APP_PASSWORD: string;
  MEMORY: KVNamespace;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}
