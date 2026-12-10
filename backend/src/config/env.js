const dotenv = require('dotenv');
dotenv.config();

const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/my_connect_erp',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  recordingTokenSecret: process.env.RECORDING_TOKEN_SECRET || process.env.JWT_SECRET,
  telephonyMode: process.env.TELEPHONY_MODE || 'demo',
  centralIncomingNumber: process.env.CENTRAL_INCOMING_NUMBER || '+918045670001',
  centralOutgoingNumber: process.env.CENTRAL_OUTGOING_NUMBER || '+918045670002',
  exotel: {
    sid: process.env.EXOTEL_SID || '',
    apiKey: process.env.EXOTEL_API_KEY || '',
    apiToken: process.env.EXOTEL_API_TOKEN || '',
    subdomain: process.env.EXOTEL_SUBDOMAIN || 'api.exotel.com',
  },
  plivo: {
    authId: process.env.PLIVO_AUTH_ID || '',
    authToken: process.env.PLIVO_AUTH_TOKEN || '',
  },
  openAiApiKey: process.env.OPENAI_API_KEY || '',
  fcmServerKey: process.env.FCM_SERVER_KEY || '',
};

if (!config.jwtSecret) {
  console.warn('[MY CONNECT] Warning: JWT_SECRET is not set in environment variables.');
}

module.exports = config;
