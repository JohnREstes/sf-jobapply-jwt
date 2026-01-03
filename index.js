import fs from 'fs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

/* --------------------------------------------------
   Config
-------------------------------------------------- */

const {
  SF_CONSUMER_KEY,
  SF_USERNAME,
  SF_AUDIENCE,
  SF_INSTANCE,
  SF_KEY_PATH
} = process.env;

if (!SF_CONSUMER_KEY || !SF_USERNAME || !SF_AUDIENCE || !SF_INSTANCE || !SF_KEY_PATH) {
  console.error('❌ Missing required environment variables');
  process.exit(1);
}

/* --------------------------------------------------
   Step 1: Generate JWT
-------------------------------------------------- */

function generateJwt() {
  const privateKey = fs.readFileSync(SF_KEY_PATH);

  const payload = {
    iss: SF_CONSUMER_KEY,
    sub: SF_USERNAME,
    aud: SF_AUDIENCE,
    exp: Math.floor(Date.now() / 1000) + 180
  };

  return jwt.sign(payload, privateKey, { algorithm: 'RS256' });
}

/* --------------------------------------------------
   Step 2: Exchange JWT for Access Token
-------------------------------------------------- */

async function getAccessToken(jwtAssertion) {
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: jwtAssertion
  });

  const response = await fetch('https://test.salesforce.com/services/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Token error: ${JSON.stringify(data)}`);
  }

  return data.access_token;
}

/* --------------------------------------------------
   Step 3: Call Apex REST Endpoint
-------------------------------------------------- */

async function callJobApplyApi(accessToken) {
  const response = await fetch(
    `${SF_INSTANCE}/services/apexrest/job-apply/v1/`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        firstName: 'John',
        lastName: 'IndexJS',
        email: 'index.js.jwt@sandbox.test',
        phone: '555-555-0000',
        source: 'Node index.js JWT'
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(`API error: ${JSON.stringify(data)}`);
  }

  return data;
}

/* --------------------------------------------------
   Main
-------------------------------------------------- */

(async () => {
  try {
    console.log('🔐 Generating JWT...');
    const jwtAssertion = generateJwt();

    console.log('🔑 Exchanging JWT for access token...');
    const accessToken = await getAccessToken(jwtAssertion);

    console.log('📡 Calling Job Apply API...');
    const result = await callJobApplyApi(accessToken);

    console.log('✅ SUCCESS');
    console.log(JSON.stringify(result, null, 2));

  } catch (err) {
    console.error('❌ ERROR');
    console.error(err.message);
    process.exit(1);
  }
})();
