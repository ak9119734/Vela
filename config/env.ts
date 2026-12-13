/**
 * Server-side runtime environment configuration.
 * Reads directly from hosting-service environment variables (no .env file needed).
 * Keep usage strictly server-side so secrets are never bundled into client code.
 */

export interface ServerEnv {
  geminiApiKey: string;
  appUrl: string;
}

export function getServerEnv(): ServerEnv {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;

  return {
    geminiApiKey: env?.GEMINI_API_KEY ?? '',
    appUrl: env?.APP_URL ?? '',
  };
}
