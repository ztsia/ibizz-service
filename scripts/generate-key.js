#!/usr/bin/env node

/**
 * Generate a secure 32-byte encryption key for AES-256-GCM
 * Usage: node scripts/generate-key.js
 */

import crypto from 'crypto';

console.log('\n=== Encryption Key Generator ===\n');
console.log('Generated 32-byte encryption key:\n');

const keyBuffer = crypto.randomBytes(32);

console.log('Base64 format:');
console.log(keyBuffer.toString('base64'));

console.log('\nHex format:');
console.log(keyBuffer.toString('hex'));

console.log('\nAdd one of these to your .env file as:');
console.log('DATA_ENCRYPTION_KEY=<key>\n');

