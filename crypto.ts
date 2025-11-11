import crypto from 'node:crypto';
import { config } from './config';

function getKey(): Buffer {
  const key = config.encryptionKey;
  if (!key) throw new Error('Missing DATA_ENCRYPTION_KEY');
  // Accept hex or base64 or raw string; normalize to 32-byte key.
  if (/^[0-9a-f]{64}$/i.test(key)) {
    return Buffer.from(key, 'hex');
  }
  try {
    const b64 = Buffer.from(key, 'base64');
    if (b64.length === 32) return b64;
  } catch {}
  const buf = Buffer.alloc(32);
  Buffer.from(key).copy(buf, 0, 0, Math.min(Buffer.byteLength(key), 32));
  return buf;
}

export interface EncryptedPayload {
  iv: string;
  tag: string;
  ciphertext: string;
}

export function encryptObject(obj: unknown): EncryptedPayload {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const json = JSON.stringify(obj);
  const enc = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: enc.toString('base64'),
  };
}

export function decryptObject(payload: EncryptedPayload): any {
  const iv = Buffer.from(payload.iv, 'base64');
  const tag = Buffer.from(payload.tag, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
  decipher.setAuthTag(tag);
  const dec = Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, 'base64')),
    decipher.final(),
  ]);
  return JSON.parse(dec.toString('utf8'));
}

// Safe variant that validates structure and catches crypto errors.
export function tryDecryptObject(
  payload: Partial<EncryptedPayload> | undefined | null,
): { ok: true; value: any } | { ok: false; error: string } {
  try {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, error: 'Invalid payload' };
    }
    const { iv, tag, ciphertext } = payload as EncryptedPayload;
    if (!iv || !tag || !ciphertext) {
      return { ok: false, error: 'Missing fields' };
    }
    // Basic length checks to avoid crypto throwing on bad inputs
    const ivBuf = Buffer.from(iv, 'base64');
    const tagBuf = Buffer.from(tag, 'base64');
    const ctBuf = Buffer.from(ciphertext, 'base64');
    if (ivBuf.length !== 12 || tagBuf.length !== 16 || ctBuf.length === 0) {
      return { ok: false, error: 'Invalid lengths' };
    }
    const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), ivBuf);
    decipher.setAuthTag(tagBuf);
    const dec = Buffer.concat([decipher.update(ctBuf), decipher.final()]);
    const json = dec.toString('utf8');
    try {
      const obj = JSON.parse(json);
      return { ok: true, value: obj };
    } catch (e) {
      return { ok: false, error: 'JSON parse failed' };
    }
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Decrypt failed' };
  }
}
