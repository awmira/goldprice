// Verify the Cloudflare Access JWT before returning administrative data.
// Configure CF_ACCESS_TEAM_DOMAIN (for example: team-name.cloudflareaccess.com)
// and CF_ACCESS_AUD as Pages environment variables.
let cachedJwks = null;
let cachedJwksAt = 0;

function decodeBase64Url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

function decodeJsonPart(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function getJwks(url) {
  const now = Date.now();
  if (cachedJwks && now - cachedJwksAt < 10 * 60 * 1000) return cachedJwks;
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("Could not retrieve Access signing keys");
  cachedJwks = await response.json();
  cachedJwksAt = now;
  return cachedJwks;
}

export async function requireAdmin(request, env) {
  const teamDomain = String(env.CF_ACCESS_TEAM_DOMAIN || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
  const audience = String(env.CF_ACCESS_AUD || "");
  if (!teamDomain || !audience) {
    return { ok: false, response: Response.json({ error: "تنظیمات احراز هویت مدیر کامل نیست." }, { status: 503 }) };
  }

  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) {
    return { ok: false, response: Response.json({ error: "دسترسی غیرمجاز." }, { status: 401 }) };
  }

  try {
    const parts = token.split(".");
    if (parts.length !== 3) throw new Error("Malformed token");
    const header = decodeJsonPart(parts[0]);
    const claims = decodeJsonPart(parts[1]);
    if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported token");

    const issuer = `https://${teamDomain}`;
    const now = Math.floor(Date.now() / 1000);
    if (claims.iss !== issuer || !Array.isArray(claims.aud) || !claims.aud.includes(audience)) throw new Error("Invalid issuer or audience");
    if (typeof claims.exp !== "number" || claims.exp <= now) throw new Error("Expired token");
    if (typeof claims.iat === "number" && claims.iat > now + 60) throw new Error("Invalid issue time");

    const jwks = await getJwks(`${issuer}/cdn-cgi/access/certs`);
    const jwk = (jwks.keys || []).find(key => key.kid === header.kid);
    if (!jwk) throw new Error("Unknown signing key");

    const publicKey = await crypto.subtle.importKey(
      "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
    );
    const signedContent = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = decodeBase64Url(parts[2]);
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, signature, signedContent);
    if (!valid) throw new Error("Invalid signature");

    return { ok: true, email: typeof claims.email === "string" ? claims.email : "مدیر" };
  } catch {
    return { ok: false, response: Response.json({ error: "اعتبار دسترسی مدیر تأیید نشد." }, { status: 401 }) };
  }
}
