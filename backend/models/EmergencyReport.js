const mongoose = require('mongoose');

const EmergencyReportSchema = new mongoose.Schema({
  reporter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  reporterName: {
    type: String,
    required: true,
    trim: true
  },
  reporterRole: {
    type: String,
    enum: ['student', 'staff', 'admin'],
    default: 'student'
  },
  reporterMatric: {
    type: String,
    default: '',
    trim: true
  },
  reporterEmail: {
    type: String,
    default: '',
    trim: true
  },
  reporterDepartment: {
    type: String,
    default: '',
    trim: true
  },
  incidentType: {
    type: String,
    enum: ['fight', 'car_accident', 'robbery', 'harassment', 'medical', 'other'],
    required: true
  },
  alertLevel: {
    type: String,
    enum: ['moderate', 'high', 'critical'],
    default: 'high'
  },
  vehiclePlateNumber: {
    type: String,
    default: '',
    trim: true,
    uppercase: true
  },
  vehicleDescription: {
    type: String,
    default: '',
    trim: true
  },
  location: {
    type: String,
    required: true,
    trim: true
  },
  coordinates: {
    lat: { type: Number, default: null },
    lng: { type: Number, default: null }
  },
  medicalNeeded: {
    type: Boolean,
    default: false
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  image: {
    type: String,
    default: ''
  },
  attachment: {
    dataUrl: { type: String, default: '' },
    fileName: { type: String, default: '', trim: true },
    mimeType: { type: String, default: '', trim: true }
  },
  dispatchCode: {
    type: String,
    required: true,
    trim: true
  },
  status: {
    type: String,
    enum: ['reported', 'dispatched', 'resolved'],
    default: 'reported'
  },
  securityNotes: {
    type: String,
    default: '',
    trim: true
  },
  respondedBy: {
    type: String,
    default: ''
  },
  respondedAt: {
    type: Date,
    default: null
  },
  messages: [{
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    senderName: { type: String, required: true, trim: true },
    senderRole: { type: String, enum: ['student', 'staff', 'admin'], required: true },
    text: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now }
  }],
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('EmergencyReport', EmergencyReportSchema);
