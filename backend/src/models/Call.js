const mongoose = require('mongoose');

const callSchema = new mongoose.Schema(
  {
    callSid: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    direction: {
      type: String,
      enum: ['incoming', 'outgoing'],
      required: true,
      index: true,
    },
    centralNumber: {
      type: String,
      required: true,
      trim: true,
    },
    customerPhone: {
      type: String,
      required: [true, 'Customer phone number is required'],
      trim: true,
      index: true,
    },
    customerName: {
      type: String,
      trim: true,
      default: 'Unknown Caller',
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true,
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
      index: true,
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    employeeExtension: {
      type: String,
      default: '',
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: true,
      index: true,
    },
    teamId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
      index: true,
    },
    provider: {
      type: String,
      enum: ['demo', 'exotel', 'plivo'],
      default: 'demo',
    },
    isDemoCall: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['ringing', 'connected', 'busy', 'completed', 'missed', 'failed'],
      default: 'ringing',
      index: true,
    },
    startedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    answeredAt: {
      type: Date,
      default: null,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    durationSeconds: {
      type: Number,
      default: 0,
    },
    dispositionRequired: {
      type: Boolean,
      default: true,
    },
    dispositionCompleted: {
      type: Boolean,
      default: false,
    },
    dispositionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CallDisposition',
      default: null,
    },
    recording: {
      available: { type: Boolean, default: false },
      isDemo: { type: Boolean, default: true },
      storageKey: { type: String, default: '' },
      durationSeconds: { type: Number, default: 0 },
      status: {
        type: String,
        enum: ['none', 'requested', 'ready_demo', 'ready', 'unavailable'],
        default: 'none',
      },
      requestedAt: { type: Date, default: null },
      simulatedTranscript: { type: String, default: '' },
    },
    isDemoData: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Call', callSchema);
