import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: ["127.0.0.1"],
  reactStrictMode: false,
  poweredByHeader: false,
  async headers() {
    const headers = [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    if (process.env.NODE_ENV === "production") {
      headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" });
    }
    return [{ source: "/:path*", headers }];
  },
};

/**
 * Upload de source maps para o PostHog Error Tracking. Só liga no build que recebe
 * POSTHOG_API_KEY (chave pessoal, segredo) e POSTHOG_PROJECT_ID; sem elas, build normal.
 *
 * `@posthog/nextjs-config` NÃO fica no package.json: a instalação dele baixa um binário
 * da PostHog e quebraria `npm ci` em ambientes sem internet aberta (CI, agentes).
 * O Dockerfile instala o pacote só quando o segredo existe.
 */
export default async function config(fase: string, contexto: { defaultConfig: NextConfig }): Promise<NextConfig> {
  const personalApiKey = process.env.POSTHOG_API_KEY;
  const projectId = process.env.POSTHOG_PROJECT_ID;
  if (!personalApiKey || !projectId) return nextConfig;

  const pacote = "@posthog/nextjs-config";
  const { withPostHogConfig } = await import(pacote);
  // A API fica em us/eu.posthog.com; o host público de captura é us.i/eu.i.posthog.com.
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.replace(".i.posthog.com", ".posthog.com");
  const envolvida = withPostHogConfig(nextConfig, {
    personalApiKey,
    projectId,
    host,
    sourcemaps: { enabled: true, releaseName: "fechou-app", deleteAfterUpload: true },
  });
  return typeof envolvida === "function" ? envolvida(fase, contexto) : envolvida;
}
