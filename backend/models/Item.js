const mongoose = require('mongoose');

const ClaimSchema = new mongoose.Schema({
  claimantUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  claimantName: { type: String, required: true },
  claimantMatric: { type: String, required: true },
  claimDetails: { type: String, required: true },
  claimantEmail: { type: String, default: '' },
  claimantPhone: { type: String, default: '' },
  claimantFaculty: { type: String, default: '' },
  claimantDept: { type: String, default: '' },
  claimantLevel: { type: String, default: '' },
  claimDate: { type: Date, default: Date.now },
  resolved: { type: Boolean, default: false },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'declined'],
    default: 'pending'
  },
  adminNotes: { type: String, default: '' },
  reviewedAt: { type: Date, default: null },
  reviewedBy: { type: String, default: '' }
});

const ItemSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['lost', 'found'],
    required: true
  },
  category: {
    type: String,
    required: true
  },
  location: {
    type: String,
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  description: {
    type: String,
    required: true
  },
  reporterUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reporterName: {
    type: String,
    required: true
  },
  reporterContact: {
    type: String,
    required: true
  },
  reporterEmail: {
    type: String,
    default: ''
  },
  reporterMatric: {
    type: String,
    default: ''
  },
  reporterFaculty: {
    type: String,
    default: ''
  },
  reporterDept: {
    type: String,
    default: ''
  },
  reporterLevel: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['active', 'returned'],
    default: 'active'
  },
  image: {
    type: String,
    default: null
  },
  verificationClaims: [ClaimSchema]
}, {
  timestamps: true
});

module.exports = mongoose.model('Item', ItemSchema);
