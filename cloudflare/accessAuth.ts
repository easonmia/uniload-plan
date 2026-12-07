export interface AccessEnv { TEAM_DOMAIN: string; POLICY_AUD: string }

type JwtHeader = { alg?: string; kid?: string };
type JwtClaims = { iss?: string; aud?: string | string[]; exp?: number; nbf?: number; email?: string };
type JwkSet = { keys: Array<JsonWebKey & { kid?: string; alg?: string }> };
const cached = new Map<string, { until: number; keys: JwkSet }>();

function decode(part: string): unknown {
  const binary = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}
async function keysFor(domain: string): Promise<JwkSet> {
  const previous = cached.get(domain);
  if (previous && previous.until > Date.now()) return previous.keys;
  const response = await fetch(`${domain}/cdn-cgi/access/certs`);
  if (!response.ok) throw new Error("Access signing keys unavailable");
  const keys = await response.json() as JwkSet;
  if (!Array.isArray(keys.keys)) throw new Error("Invalid Access signing keys");
  cached.set(domain, { until: Date.now() + 5 * 60_000, keys });
  return keys;
}

export async function verifiedAccessEmail(request: Request, env: AccessEnv): Promise<string | null> {
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.TEAM_DOMAIN) || !env.POLICY_AUD) return null;
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = decode(parts[0]) as JwtHeader;
    const claims = decode(parts[1]) as JwtClaims;
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== "RS256" || !header.kid || claims.iss !== env.TEAM_DOMAIN ||
      !(Array.isArray(claims.aud) ? claims.aud.includes(env.POLICY_AUD) : claims.aud === env.POLICY_AUD) ||
      typeof claims.exp !== "number" || claims.exp <= now ||
      (claims.nbf !== undefined && (typeof claims.nbf !== "number" || claims.nbf > now)) ||
      typeof claims.email !== "string" || !claims.email.includes("@")) return null;
    const jwks = await keysFor(env.TEAM_DOMAIN);
    const jwk = jwks.keys.find(key => key.kid === header.kid && (!key.alg || key.alg === "RS256") && key.kty === "RSA");
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const signature = Uint8Array.from(atob(parts[2].replace(/-/g, "+").replace(/_/g, "/")), char => char.charCodeAt(0));
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    return valid ? claims.email.trim().toLowerCase() : null;
  } catch { return null; }
}
