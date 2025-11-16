// Crypto has been disabled; payloads are now treated as plain JSON objects.

/**
 * Previously encrypted data; now just returns the object as-is.
 * @param {any} obj
 * @returns {any}
 */
export function encryptObject(obj) {
  return obj;
}

/**
 * Previously decrypted data; now just returns the payload as-is.
 * @param {any} payload
 * @returns {any}
 */
export function decryptObject(payload) {
  return payload;
}

/**
 * Safe variant that always treats the payload as already "decrypted".
 * @param {any} payload
 * @returns {{ ok: true, value: any } | { ok: false, error: string }}
 */
export function tryDecryptObject(payload) {
  if (payload == null) {
    return { ok: false, error: 'Invalid payload' };
  }
  return { ok: true, value: payload };
}
