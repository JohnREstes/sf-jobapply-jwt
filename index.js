import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import mime from 'mime-types';

dotenv.config();

const {
  SF_CONSUMER_KEY,
  SF_USERNAME,
  SF_AUDIENCE,
  SF_INSTANCE,
  SF_KEY_PATH
} = process.env;

/* --------------------------------------------------
   Resume file
-------------------------------------------------- */
const RESUME_PATH =
  '/Users/johnestes/Documents/GitHub/sf-jobapply-jwt/LORA CASTORO Resume.docx';

const resumeBuffer = fs.readFileSync(RESUME_PATH);
const resumeBase64 = resumeBuffer.toString('base64');
const resumeFileName = path.basename(RESUME_PATH);
const resumeContentType =
  mime.lookup(RESUME_PATH) || 'application/octet-stream';

/* --------------------------------------------------
   JWT helpers
-------------------------------------------------- */
function generateJwt() {
  const privateKey = fs.readFileSync(SF_KEY_PATH);
  return jwt.sign(
    {
      iss: SF_CONSUMER_KEY,
      sub: SF_USERNAME,
      aud: SF_AUDIENCE,
      exp: Math.floor(Date.now() / 1000) + 180
    },
    privateKey,
    { algorithm: 'RS256' }
  );
}

async function getAccessToken(jwtAssertion) {
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: jwtAssertion
  });

  const res = await fetch(
    'https://test.salesforce.com/services/oauth2/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    }
  );

  const json = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(json));
  return json.access_token;
}

/* --------------------------------------------------
   Call Job Apply REST
-------------------------------------------------- */
async function callJobApply(accessToken) {
  const payload = {
    firstName: 'Lora',
    lastName: 'Castoro',
    email: 'gogiant@Test.com',
    phone: '(570) 555-7000',
    source: 'Node JWT Resume Test',
    resume: {
      fileName: resumeFileName,
      contentType: resumeContentType,
      base64: resumeBase64
    }
  };

  const res = await fetch(
    `${SF_INSTANCE}/services/apexrest/job-apply/v1/`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    }
  );

  const json = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(json));
  return json;
}

/* --------------------------------------------------
   Trigger Resume Manager (VF)
-------------------------------------------------- */
async function triggerVF(accessToken, pendingResumeId) {
  const vfUrl =
    `${SF_INSTANCE}/apex/PendingResumeVF?id=${pendingResumeId}`;

  const res = await fetch(vfUrl, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });

  if (!res.ok) {
    throw new Error(`VF call failed: ${res.status}`);
  }
}

/* --------------------------------------------------
   Main
-------------------------------------------------- */
(async () => {
  try {
    console.log('🔐 Generating JWT...');
    const jwtAssertion = generateJwt();

    console.log('🔑 Getting access token...');
    const accessToken = await getAccessToken(jwtAssertion);

    console.log('📡 Calling Job Apply API...');
    const result = await callJobApply(accessToken);

    console.log('✅ REST SUCCESS');
    console.log(result);

    if (result.pendingResumeId) {
      console.log('📄 Triggering Resume Manager...');
      await triggerVF(accessToken, result.pendingResumeId);
      console.log('✅ Resume Manager triggered');
    }

  } catch (err) {
    console.error('❌ ERROR');
    console.error(err.message);
  }
})();
