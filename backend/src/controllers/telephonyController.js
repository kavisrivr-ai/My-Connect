const {
  getOrCreateTelephonyConfig,
  resolveActiveMode,
  hasExotelCredentials,
  hasPlivoCredentials,
} = require('../services/telephonyService');
const { logAudit } = require('../utils/auditLogger');

exports.getTelephonyConfig = async (req, res, next) => {
  try {
    const doc = await getOrCreateTelephonyConfig();
    const activeMode = resolveActiveMode(doc.provider);

    res.json({
      success: true,
      data: {
        organizationName: doc.organizationName,
        configuredProvider: doc.provider,
        activeProvider: activeMode.provider,
        isDemoMode: activeMode.isDemoCall,
        centralIncomingNumber: doc.centralIncomingNumber,
        centralOutgoingNumber: doc.centralOutgoingNumber,
        recordingEnabled: doc.recordingEnabled,
        exotelCredentialsPresent: hasExotelCredentials(),
        plivoCredentialsPresent: hasPlivoCredentials(),
        updatedAt: doc.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.updateTelephonyConfig = async (req, res, next) => {
  try {
    const doc = await getOrCreateTelephonyConfig();
    const {
      provider,
      centralIncomingNumber,
      centralOutgoingNumber,
      recordingEnabled,
      organizationName,
    } = req.body;

    if (provider && ['demo', 'exotel', 'plivo'].includes(provider)) {
      doc.provider = provider;
    }
    if (centralIncomingNumber) {
      doc.centralIncomingNumber = centralIncomingNumber.trim();
    }
    if (centralOutgoingNumber) {
      doc.centralOutgoingNumber = centralOutgoingNumber.trim();
    }
    if (typeof recordingEnabled === 'boolean') {
      doc.recordingEnabled = recordingEnabled;
    }
    if (organizationName) {
      doc.organizationName = organizationName.trim();
    }
    doc.updatedBy = req.user._id;
    await doc.save();

    await logAudit({
      actor: req.user,
      action: 'TELEPHONY_CONFIG_UPDATED',
      targetType: 'TelephonyConfig',
      targetId: doc._id,
      description: `Updated central telephony config (Provider: ${doc.provider}, In: ${doc.centralIncomingNumber}, Out: ${doc.centralOutgoingNumber})`,
      req,
    });

    const activeMode = resolveActiveMode(doc.provider);
    res.json({
      success: true,
      data: {
        organizationName: doc.organizationName,
        configuredProvider: doc.provider,
        activeProvider: activeMode.provider,
        isDemoMode: activeMode.isDemoCall,
        centralIncomingNumber: doc.centralIncomingNumber,
        centralOutgoingNumber: doc.centralOutgoingNumber,
        recordingEnabled: doc.recordingEnabled,
      },
      message: 'Central telephony configuration updated.',
    });
  } catch (error) {
    next(error);
  }
};
