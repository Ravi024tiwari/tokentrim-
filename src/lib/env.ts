import { z } from "zod";

const optionalEnvString = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().min(1).optional(),
);

const optionalEnvUrl = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().url().optional(),
);

const serverEnvSchema = z.object({
  DATABASE_URL: optionalEnvString,
  GOOGLE_GENERATIVE_AI_API_KEY: optionalEnvString,
  GEMINI_API_KEY: optionalEnvString,
  RESEND_API_KEY: optionalEnvString,
  RESEND_FROM_EMAIL: optionalEnvString,
  RATE_LIMIT_SALT: optionalEnvString,
  NEXT_PUBLIC_APP_URL: optionalEnvUrl,
});

export type ServerEnv = z.infer<typeof serverEnvSchema> & {
  geminiApiKey: string | undefined;
};

export function getServerEnv(): ServerEnv {
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      `Invalid server environment configuration: ${parsed.error.message}`,
    );
  }

  return {
    ...parsed.data,
    geminiApiKey:
      parsed.data.GOOGLE_GENERATIVE_AI_API_KEY ?? parsed.data.GEMINI_API_KEY,
  };
}

export function requireDatabaseUrl(): string {
  const { DATABASE_URL } = getServerEnv();
  if (!DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured on the server.");
  }
  return DATABASE_URL;
}
