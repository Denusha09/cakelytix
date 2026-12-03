const { createCipheriv,createDecipheriv,createHash,randomBytes } = require('node:crypto');
const key=()=>createHash('sha256').update(process.env.PII_ENCRYPTION_KEY||'cakelytix-local-pii-key-change-in-production').digest();
function encryptPII(value){
  const plain=String(value||'');if(!plain)return '';
  const iv=randomBytes(12);const cipher=createCipheriv('aes-256-gcm',key(),iv);const encrypted=Buffer.concat([cipher.update(plain,'utf8'),cipher.final()]);
  return `enc:v1:${iv.toString('base64url')}:${cipher.getAuthTag().toString('base64url')}:${encrypted.toString('base64url')}`;
}
function decryptPII(value){
  const stored=String(value||'');if(!stored.startsWith('enc:v1:'))return stored;
  try{const[,version,iv,tag,data]=stored.split(':');if(version!=='v1')return '';const decipher=createDecipheriv('aes-256-gcm',key(),Buffer.from(iv,'base64url'));decipher.setAuthTag(Buffer.from(tag,'base64url'));return Buffer.concat([decipher.update(Buffer.from(data,'base64url')),decipher.final()]).toString('utf8');}catch{return '';}
}
module.exports={encryptPII,decryptPII};
