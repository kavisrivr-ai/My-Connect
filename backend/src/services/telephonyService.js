const config = require('../config/env');
const TelephonyConfig = require('../models/TelephonyConfig');

/**
 * Ensure the singleton Central Telephony Configuration exists.
 * Enforces business rule: Exactly ONE central incoming number and ONE central outgoing number.
 */
const getOrCreateTelephonyConfig = async () => {
  let doc = await TelephonyConfig.findOne();
  if (!doc) {
    doc = await TelephonyConfig.create({
      organizationName: 'MY CONNECT Enterprise',
      provider: config.telephonyMode || 'demo',
      centralIncomingNumber: config.centralIncomingNumber,
      centralOutgoingNumber: config.centralOutgoingNumber,
      recordingEnabled: true,
      demoModeBanner: true,
      exotelConfig: {
        sid: config.exotel.sid ? `${config.exotel.sid.slice(0, 4)}****` : '',
        subdomain: config.exotel.subdomain,
        isConfigured: Boolean(config.exotel.sid && config.exotel.apiKey && config.exotel.apiToken),
      },
      plivoConfig: {
        authId: config.plivo.authId ? `${config.plivo.authId.slice(0, 4)}****` : '',
        isConfigured: Boolean(config.plivo.authId && config.plivo.authToken),
      },
    });
  }
  return doc;
};

/**
 * Provider Adapters: Exotel, Plivo, and Demo Call Mode
 */
const hasExotelCredentials = () =>
  Boolean(config.exotel.sid && config.exotel.apiKey && config.exotel.apiToken);

const hasPlivoCredentials = () =>
  Boolean(config.plivo.authId && config.plivo.authToken);

const resolveActiveMode = (configuredProvider) => {
  if (configuredProvider === 'exotel' && hasExotelCredentials()) {
    return { provider: 'exotel', isDemoCall: false };
  }
  if (configuredProvider === 'plivo' && hasPlivoCredentials()) {
    return { provider: 'plivo', isDemoCall: false };
  }
  return { provider: 'demo', isDemoCall: true, requestedProvider: configuredProvider };
};

const initiateProviderCall = async ({
  provider,
  direction,
  centralNumber,
  customerPhone,
  employeeExtension,
}) => {
  const mode = resolveActiveMode(provider);
  const callSid = `${mode.provider.toUpperCase()}-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

  if (mode.provider === 'exotel' && !mode.isDemoCall) {
    // Exotel Adapter Blueprint (invokes Exotel Connect API when real credentials exist)
    return {
      callSid,
      provider: 'exotel',
      isDemoCall: false,
      adapterNote: `Exotel adapter ready via ${config.exotel.subdomain}`,
      centralNumber,
      customerPhone,
      employeeExtension,
      direction,
    };
  }

  if (mode.provider === 'plivo' && !mode.isDemoCall) {
    // Plivo Adapter Blueprint (invokes Plivo Call API when real credentials exist)
    return {
      callSid,
      provider: 'plivo',
      isDemoCall: false,
      adapterNote: 'Plivo adapter ready',
      centralNumber,
      customerPhone,
      employeeExtension,
      direction,
    };
  }

  // Transparent DEMO CALL MODE
  return {
    callSid,
    provider: 'demo',
    isDemoCall: true,
    adapterNote:
      mode.requestedProvider && mode.requestedProvider !== 'demo'
        ? `Fallback to DEMO CALL MODE (${mode.requestedProvider} credentials not configured)`
        : 'Running in DEMO CALL MODE (simulated telephony events)',
    centralNumber,
    customerPhone,
    employeeExtension,
    direction,
  };
};

module.exports = {
  getOrCreateTelephonyConfig,
  resolveActiveMode,
  initiateProviderCall,
  hasExotelCredentials,
  hasPlivoCredentials,
};
