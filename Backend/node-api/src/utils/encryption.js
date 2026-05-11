import crypto from 'crypto';

const AES_SECRET = process.env.AES_SECRET || 'a'.repeat(32);
const AES_IV_LENGTH = 16;

// AES-256 encrypt (for sensitive voter data)
export const aesEncrypt = (text) => {
  const iv = crypto.randomBytes(AES_IV_LENGTH);
  const cipher = crypto.createCipheriv(
    'aes-256-cbc',
    Buffer.from(AES_SECRET),
    iv
  );
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
};

// AES-256 decrypt
export const aesDecrypt = (text) => {
  const [ivHex, encryptedHex] = text.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const encryptedText = Buffer.from(encryptedHex, 'hex');
  const decipher = crypto.createDecipheriv(
    'aes-256-cbc',
    Buffer.from(AES_SECRET),
    iv
  );
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
};

// Generate RSA key pair (run once, store in .env)
export const generateRSAKeyPair = () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding:  { type: 'spki',  format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  return { publicKey, privateKey };
};

// RSA encrypt with public key
export const rsaEncrypt = (text, publicKey) => {
  const buffer = Buffer.from(text, 'utf8');
  return crypto.publicEncrypt(publicKey, buffer).toString('base64');
};

// RSA decrypt with private key
export const rsaDecrypt = (encryptedBase64, privateKey) => {
  const buffer = Buffer.from(encryptedBase64, 'base64');
  return crypto.privateDecrypt(privateKey, buffer).toString('utf8');
};