const mongoose = require('mongoose');

const telephonyConfigSchema = new mongoose.Schema(
  {
    organizationName: {
      type: String,
      default: 'MY CONNECT Enterprise',
      trim: true,
    },
    provider: {
      type: String,
      enum: ['demo', 'exotel', 'plivo'],
      default: 'demo',
    },
    centralIncomingNumber: {
      type: String,
      required: [true, 'Central incoming number is required'],
      trim: true,
      default: '+918045670001',
    },
    centralOutgoingNumber: {
      type: String,
      required: [true, 'Central outgoing number is required'],
      trim: true,
      default: '+918045670002',
    },
    recordingEnabled: {
      type: Boolean,
      default: true,
    },
    demoModeBanner: {
      type: Boolean,
      default: true,
    },
    exotelConfig: {
      sid: { type: String, default: '' },
      subdomain: { type: String, default: 'api.exotel.com' },
      isConfigured: { type: Boolean, default: false },
    },
    plivoConfig: {
      authId: { type: String, default: '' },
      isConfigured: { type: Boolean, default: false },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TelephonyConfig', telephonyConfigSchema);
