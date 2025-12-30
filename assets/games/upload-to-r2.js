#!/usr/bin/env node
/**
 * Upload games to Cloudflare R2
 *
 * Usage:
 *   R2_ACCESS_KEY_ID=xxx R2_SECRET_ACCESS_KEY=xxx node upload-to-r2.js
 *
 * Or create a .env file:
 *   R2_ACCESS_KEY_ID=your_access_key
 *   R2_SECRET_ACCESS_KEY=your_secret_key
 *   R2_BUCKET=your_bucket_name
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

// Load .env if exists
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
    const [key, value] = line.split('=');
    if (key && value) process.env[key.trim()] = value.trim();
  });
}

// Configuration
const config = {
  endpoint: '48a72d4402c0e32f638880d598aaab34.r2.cloudflarestorage.com',
  bucket: process.env.R2_BUCKET || 'gamenscroll',
  accessKeyId: process.env.R2_ACCESS_KEY_ID,
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  region: 'auto',
};

// Games to upload
const GAMES = [
  { id: 'tile-merge', path: 'tile-merge/index.html' },
  { id: 'brick-break', path: 'brick-break/index.html' },
  { id: 'line-runner', path: 'line-runner/index.html' },
  { id: 'bounce-arena', path: 'bounce-arena/public/index.html' },
];

// AWS Signature V4
function getSignatureKey(key, dateStamp, regionName, serviceName) {
  const kDate = crypto.createHmac('sha256', 'AWS4' + key).update(dateStamp).digest();
  const kRegion = crypto.createHmac('sha256', kDate).update(regionName).digest();
  const kService = crypto.createHmac('sha256', kRegion).update(serviceName).digest();
  const kSigning = crypto.createHmac('sha256', kService).update('aws4_request').digest();
  return kSigning;
}

function signRequest(method, path, body, contentType) {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);

  const host = config.endpoint;
  const service = 's3';

  const payloadHash = crypto.createHash('sha256').update(body).digest('hex');

  const canonicalHeaders = [
    `content-type:${contentType}`,
    `host:${host}`,
    `x-amz-content-sha256:${payloadHash}`,
    `x-amz-date:${amzDate}`,
  ].join('\n') + '\n';

  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    method,
    path,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const algorithm = 'AWS4-HMAC-SHA256';
  const credentialScope = `${dateStamp}/${config.region}/${service}/aws4_request`;

  const stringToSign = [
    algorithm,
    amzDate,
    credentialScope,
    crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
  ].join('\n');

  const signingKey = getSignatureKey(config.secretAccessKey, dateStamp, config.region, service);
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  const authorization = `${algorithm} Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    'Content-Type': contentType,
    'Host': host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    'Authorization': authorization,
  };
}

function uploadFile(gameId, filePath) {
  return new Promise((resolve, reject) => {
    const fullPath = path.join(__dirname, filePath);

    if (!fs.existsSync(fullPath)) {
      return reject(new Error(`File not found: ${fullPath}`));
    }

    const body = fs.readFileSync(fullPath);
    const s3Path = `/${config.bucket}/games/${gameId}/index.html`;
    const contentType = 'text/html; charset=utf-8';

    const headers = signRequest('PUT', s3Path, body, contentType);
    headers['Content-Length'] = body.length;
    headers['Cache-Control'] = 'public, max-age=3600';

    const options = {
      hostname: config.endpoint,
      port: 443,
      path: s3Path,
      method: 'PUT',
      headers: headers,
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ gameId, status: res.statusCode });
        } else {
          reject(new Error(`Upload failed: ${res.statusCode} - ${data}`));
        }
      });
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function main() {
  console.log('🚀 Uploading games to Cloudflare R2...\n');

  if (!config.accessKeyId || !config.secretAccessKey) {
    console.error('❌ Missing R2 credentials!');
    console.error('   Set R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY environment variables');
    console.error('   Or create a .env file in this directory');
    process.exit(1);
  }

  console.log(`   Bucket: ${config.bucket}`);
  console.log(`   Endpoint: ${config.endpoint}\n`);

  const results = [];

  for (const game of GAMES) {
    try {
      console.log(`📦 Uploading ${game.id}...`);
      await uploadFile(game.id, game.path);
      console.log(`   ✅ ${game.id} uploaded`);
      results.push({ id: game.id, success: true });
    } catch (error) {
      console.log(`   ❌ ${game.id} failed: ${error.message}`);
      results.push({ id: game.id, success: false, error: error.message });
    }
  }

  console.log('\n✅ Upload complete!\n');

  const successful = results.filter(r => r.success);
  if (successful.length > 0) {
    console.log('Games available at:');
    successful.forEach(r => {
      console.log(`   https://pub-057249febbef467baaf634c447e3ca06.r2.dev/games/${r.id}/index.html`);
    });

    console.log('\n📝 Add these to CDN_GAMES in app/src/games/cdn.ts:');
    console.log('export const CDN_GAMES: string[] = [');
    successful.forEach(r => console.log(`  '${r.id}',`));
    console.log('];');
  }
}

main().catch(console.error);
