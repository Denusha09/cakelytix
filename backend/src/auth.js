const { generateKeyPairSync, randomBytes, scryptSync, timingSafeEqual, sign, verify } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
let generatedKeys;
function keys() {
  if (process.env.JWT_PRIVATE_KEY && process.env.JWT_PUBLIC_KEY) return {
    privateKey: process.env.JWT_PRIVATE_KEY.replace(/\\n/g,'\n'),
    publicKey: process.env.JWT_PUBLIC_KEY.replace(/\\n/g,'\n'),
  };
  if (!generatedKeys) {
    const keyDirectory = process.env.JWT_KEY_DIR;
    if (keyDirectory) {
      const privatePath = path.join(keyDirectory, 'jwt-private.pem');
      const publicPath = path.join(keyDirectory, 'jwt-public.pem');
      fs.mkdirSync(keyDirectory, { recursive: true });
      if (fs.existsSync(privatePath) && fs.existsSync(publicPath)) {
        generatedKeys = { privateKey: fs.readFileSync(privatePath, 'utf8'), publicKey: fs.readFileSync(publicPath, 'utf8') };
      } else {
        generatedKeys=generateKeyPairSync('rsa',{modulusLength:2048,publicKeyEncoding:{type:'spki',format:'pem'},privateKeyEncoding:{type:'pkcs8',format:'pem'}});
        fs.writeFileSync(privatePath, generatedKeys.privateKey, { mode: 0o600 });
        fs.writeFileSync(publicPath, generatedKeys.publicKey, { mode: 0o644 });
      }
    } else {
      generatedKeys=generateKeyPairSync('rsa',{modulusLength:2048,publicKeyEncoding:{type:'spki',format:'pem'},privateKeyEncoding:{type:'pkcs8',format:'pem'}});
    }
  }
  return generatedKeys;
}

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [salt, expectedHex] = String(stored).split(':');
  if (!salt || !expectedHex) return false;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function signToken(user) {
  const header=encode({alg:'RS256',typ:'JWT'});
  const body = encode({ ...user, exp: Math.floor(Date.now()/1000) + 8 * 60 * 60 });
  const signature = sign('RSA-SHA256',Buffer.from(`${header}.${body}`),keys().privateKey).toString('base64url');
  return `${header}.${body}.${signature}`;
}

function readToken(token) {
  const [header,body,signature] = String(token).split('.');
  if (!header || !body || !signature) throw new Error('Invalid token');
  const parsedHeader=JSON.parse(Buffer.from(header,'base64url').toString('utf8'));
  if(parsedHeader.alg!=='RS256'||!verify('RSA-SHA256',Buffer.from(`${header}.${body}`),keys().publicKey,Buffer.from(signature,'base64url')))throw new Error('Invalid token');
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  if (payload.exp < Math.floor(Date.now()/1000)) throw new Error('Expired token');
  return payload;
}

async function authenticate(req, res, next) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ message: 'Authentication required' });
    const payload = readToken(token);
    const pool = req.pool || require('./db');
    const result = await pool.query('SELECT id, name, email, role, deleted_at FROM users WHERE id = $1', [payload.id]);
    const user = result.rows[0];
    if (!user || user.deleted_at !== null) {
      return res.status(401).json({ message: 'Account is deactivated' });
    }
    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient permission' });
    }
    next();
  };
}

module.exports = { authenticate, allowRoles, hashPassword, verifyPassword, signToken, readToken };
