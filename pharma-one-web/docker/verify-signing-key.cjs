'use strict';
const fs=require('node:fs'),crypto=require('node:crypto');
try {
    const privateKey=crypto.createPrivateKey(fs.readFileSync(process.argv[2]));
    const publicKey=crypto.createPublicKey(fs.readFileSync(process.argv[3]));
    if(privateKey.asymmetricKeyType!=='ed25519'||publicKey.asymmetricKeyType!=='ed25519')throw Error('Wrong key type');
    const sample=Buffer.from('Pharma One production signing readiness');
    if(!crypto.verify(null,sample,publicKey,crypto.sign(null,sample,privateKey)))throw Error('Key mismatch');
} catch { console.error('Signing identity verification failed.'); process.exit(1); }
