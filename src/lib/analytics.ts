import crypto from "node:crypto";

export interface ParsedClientInfo {
  deviceType: "mobile" | "tablet" | "desktop" | "unknown";
  browser: string;
  os: string;
}

export function parseUserAgent(userAgent: string | null): ParsedClientInfo {
  if (!userAgent) {
    return { deviceType: "unknown", browser: "Unknown", os: "Unknown" };
  }

  const ua = userAgent.toLowerCase();

  let deviceType: ParsedClientInfo["deviceType"] = "desktop";
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(userAgent)) {
    deviceType = "tablet";
  } else if (
    /mobile|iphone|ipod|android|blackberry|opera mini|iemobile|wpdesktop/i.test(
      userAgent
    )
  ) {
    deviceType = "mobile";
  }

  let browser = "Other";
  if (ua.includes("edg/")) browser = "Edge";
  else if (ua.includes("opr/") || ua.includes("opera")) browser = "Opera";
  else if (ua.includes("chrome") && !ua.includes("edg")) browser = "Chrome";
  else if (ua.includes("safari") && !ua.includes("chrome")) browser = "Safari";
  else if (ua.includes("firefox")) browser = "Firefox";

  let os = "Other";
  if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ios")) os = "iOS";
  else if (ua.includes("android")) os = "Android";
  else if (ua.includes("windows")) os = "Windows";
  else if (ua.includes("mac os") || ua.includes("macintosh")) os = "macOS";
  else if (ua.includes("linux")) os = "Linux";

  return { deviceType, browser, os };
}

/**
 * Generates a daily-rotating privacy-preserving visitor hash.
 * Raw IP addresses are never stored in the database.
 */
export function buildVisitorHash(
  ipAddress: string,
  userAgent: string
): string {
  const day = new Date().toISOString().slice(0, 10);
  const salt = process.env.ANALYTICS_HASH_SALT || "nfc-code-daily-salt";
  return crypto
    .createHash("sha256")
    .update(`${day}:${salt}:${ipAddress}:${userAgent}`)
    .digest("hex")
    .slice(0, 24);
}

/**
 * Determines traffic source strictly from explicit tracking markers.
 * Never fabricates a distinction between QR and NFC when identical URLs are opened.
 */
export function resolveTrafficSource(
  srcParam: string | null | undefined
): "qr" | "nfc" | "direct" {
  const clean = srcParam?.trim().toLowerCase();
  if (clean === "nfc") return "nfc";
  if (clean === "qr") return "qr";
  return "direct";
}

export function hashActivationToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function generateRawActivationToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}
