import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const KITE_COOKIE = "mt_kite_session";

type KiteSession = {
  access_token: string;
  user_id?: string;
  user_name?: string;
};

function getEncryptionKey() {
  const secret = process.env.KITE_SESSION_SECRET || process.env.KITE_API_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Set KITE_SESSION_SECRET (or KITE_API_SECRET) to a secret of at least 32 characters.");
  }
  return createHash("sha256").update(secret).digest();
}

export function sealKiteSession(value: KiteSession) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

export function openKiteSession(value: string): KiteSession | null {
  try {
    const packed = Buffer.from(value, "base64url");
    if (packed.length < 29) return null;
    const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), packed.subarray(0, 12));
    decipher.setAuthTag(packed.subarray(12, 28));
    const plain = Buffer.concat([decipher.update(packed.subarray(28)), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(plain) as KiteSession;
    return typeof parsed.access_token === "string" ? parsed : null;
  } catch {
    return null;
  }
}
