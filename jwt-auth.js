import fs from 'fs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

const {
  SF_CONSUMER_KEY,
  SF_USERNAME,
  SF_AUDIENCE,
  SF_KEY_PATH
} = process.env;

if (!SF_CONSUMER_KEY || !SF_USERNAME || !SF_AUDIENCE || !SF_KEY_PATH) {
  console.error('Missing required environment variables');
  process.exit(1);
}

const privateKey = fs.readFileSync(SF_KEY_PATH);

const payload = {
  iss: SF_CONSUMER_KEY,
  sub: SF_USERNAME,
  aud: SF_AUDIENCE,
  exp: Math.floor(Date.now() / 1000) + 180
};

const token = jwt.sign(payload, privateKey, { algorithm: 'RS256' });

console.log(token);
