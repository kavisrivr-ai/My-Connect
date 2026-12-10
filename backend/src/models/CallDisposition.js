const mongoose = require('mongoose');

const callDispositionSchema = new mongoose.Schema(
  {
    callId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Call',
      required: true,
      unique: true,
      index: true,
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      default: null,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true,
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: true,
      index: true,
    },
    outcome: {
      type: String,
      enum: [
        'Interested',
        'Not Interested',
        'No Answer',
        'Busy',
        'Call Back',
        'Converted',
        'Wrong Number',
      ],
      required: [true, 'Call outcome is required'],
    },
    customerResponse: {
      type: String,
      trim: true,
      required: [true, 'Customer response is required'],
    },
    sentiment: {
      type: String,
      enum: ['Positive', 'Neutral', 'Negative'],
      default: 'Neutral',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    leadStatusUpdatedTo: {
      type: String,
      enum: ['New', 'Contacted', 'Interested', 'Not Interested', 'Qualified', 'Converted', 'Lost', ''],
      default: '',
    },
    followUpRequired: {
      type: Boolean,
      default: false,
    },
    followUpDate: {
      type: String,
      default: '',
    },
    followUpTime: {
      type: String,
      default: '',
    },
    followUpId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FollowUp',
      default: null,
    },
    isDemoData: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CallDisposition', callDispositionSchema);
