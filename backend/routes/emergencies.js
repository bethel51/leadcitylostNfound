const express = require('express');
const router = express.Router();
const EmergencyReport = require('../models/EmergencyReport');
const { protect, adminOnly } = require('../middleware/auth');
const { sendEmergencyAlertToAdmin } = require('../config/email');

const ALLOWED_TYPES = ['fight', 'car_accident', 'robbery', 'harassment', 'medical', 'other'];
const ALLOWED_LEVELS = ['moderate', 'high', 'critical'];
const ALLOWED_STATUSES = ['reported', 'dispatched', 'resolved'];
const SAFE_DATA_URL_PREFIXES = [
  'data:image/jpeg',
  'data:image/jpg',
  'data:image/png',
  'data:image/webp',
  'data:image/heic',
  'data:application/pdf',
  'data:text/plain',
  'data:application/msword',
  'data:application/vnd.openxmlformats-officedocument.wordprocessingml.document'
];

function isSafeAttachmentDataUrl(url) {
  if (typeof url !== 'string' || url.length > 8 * 1024 * 1024) return false;
  const lower = url.slice(0, 120).toLowerCase();
  return SAFE_DATA_URL_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

/**
 * Generate a short readable emergency dispatch code (e.g. EMG-7F3A9C).
 */
function buildDispatchCode() {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const tail = String(Date.now()).slice(-2);
  return `EMG-${rand}${tail}`;
}

/**
 * @route   POST /api/emergencies
 * @desc    Log a campus emergency alert (available to all authenticated students & staff)
 * @access  Private
 */
router.post('/', protect, async (req, res) => {
  try {
    const {
      incidentType,
      alertLevel,
      vehiclePlateNumber,
      vehicleDescription,
      location,
      coordinates,
      medicalNeeded,
      description,
      image,
      attachment
    } = req.body || {};

    if (!ALLOWED_TYPES.includes(incidentType)) {
      return res.status(400).json({ message: 'Please select a valid emergency incident type.' });
    }

    const cleanLocation = String(location || '').trim();
    if (!cleanLocation) {
      return res.status(400).json({ message: 'Please provide the campus location of the emergency.' });
    }

    const isCar = incidentType === 'car_accident';
    const resolvedLevel = isCar
      ? (ALLOWED_LEVELS.includes(alertLevel) ? alertLevel : (medicalNeeded ? 'critical' : 'high'))
      : (ALLOWED_LEVELS.includes(alertLevel) ? alertLevel : 'high');

    const safeCoords = {
      lat: coordinates && Number.isFinite(Number(coordinates.lat)) ? Number(coordinates.lat) : null,
      lng: coordinates && Number.isFinite(Number(coordinates.lng)) ? Number(coordinates.lng) : null
    };

    const safeImage = isSafeAttachmentDataUrl(image) && String(image).toLowerCase().startsWith('data:image/') ? image : '';
    const safeAttachment = attachment && isSafeAttachmentDataUrl(attachment.dataUrl)
      ? {
          dataUrl: attachment.dataUrl,
          fileName: String(attachment.fileName || 'evidence-file').trim().slice(0, 140),
          mimeType: String(attachment.mimeType || '').trim().slice(0, 120)
        }
      : {
          dataUrl: safeImage,
          fileName: safeImage ? 'scene-photo.jpg' : '',
          mimeType: safeImage ? 'image/jpeg' : ''
        };

    const report = await EmergencyReport.create({
      reporter: req.user._id,
      reporterName: req.user.name || 'LCU Member',
      reporterRole: req.user.role || 'student',
      reporterMatric: req.user.matricNumber || '',
      reporterEmail: req.user.email || '',
      reporterDepartment: req.user.department || '',
      incidentType,
      alertLevel: resolvedLevel,
      vehiclePlateNumber: isCar ? String(vehiclePlateNumber || '').trim().toUpperCase().slice(0, 32) : '',
      vehicleDescription: isCar ? String(vehicleDescription || '').trim().slice(0, 120) : '',
      location: cleanLocation.slice(0, 160),
      coordinates: safeCoords,
      medicalNeeded: Boolean(medicalNeeded),
      description: String(description || '').trim().slice(0, 1500),
      image: safeImage,
      attachment: safeAttachment,
      dispatchCode: buildDispatchCode(),
      status: 'reported'
    });

    sendEmergencyAlertToAdmin(report).catch((err) => {
      console.error('Emergency alert email dispatch error:', err.message);
    });

    res.status(201).json({
      success: true,
      message: 'Emergency alert transmitted to Campus Security & SAT Command.',
      report
    });
  } catch (error) {
    console.error('Error submitting emergency report:', error);
    res.status(500).json({ message: 'Server error submitting emergency alert.' });
  }
});

/**
 * @route   GET /api/emergencies/my
 * @desc    Fetch emergency alerts reported by the logged-in user
 * @access  Private
 */
router.get('/my', protect, async (req, res) => {
  try {
    const reports = await EmergencyReport.find({ reporter: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30);
    res.json({ success: true, reports });
  } catch (error) {
    console.error('Error fetching user emergency reports:', error);
    res.status(500).json({ message: 'Server error loading your emergency alerts.' });
  }
});

/**
 * @route   GET /api/emergencies/admin/all
 * @desc    List all campus emergency alerts for Security Admin dispatch console
 * @access  Private (Admin)
 */
router.get('/admin/all', protect, adminOnly, async (req, res) => {
  try {
    const filter = {};
    if (req.query.status && ALLOWED_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    const reports = await EmergencyReport.find(filter)
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ success: true, reports });
  } catch (error) {
    console.error('Error fetching admin emergency reports:', error);
    res.status(500).json({ message: 'Server error loading emergency dispatch feed.' });
  }
});

/**
 * @route   PUT /api/emergencies/admin/:id/status
 * @desc    Update emergency dispatch status & security officer response notes
 * @access  Private (Admin)
 */
router.put('/admin/:id/status', protect, adminOnly, async (req, res) => {
  try {
    const { status, securityNotes } = req.body || {};
    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid emergency dispatch status.' });
    }

    const report = await EmergencyReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Emergency report not found.' });
    }

    report.status = status;
    if (typeof securityNotes === 'string') {
      report.securityNotes = securityNotes.trim().slice(0, 600);
    }
    report.respondedBy = req.user.name || 'Security Command';
    report.respondedAt = new Date();
    await report.save();

    res.json({ success: true, report });
  } catch (error) {
    console.error('Error updating emergency dispatch status:', error);
    res.status(500).json({ message: 'Server error updating emergency report.' });
  }
});

/**
 * @route   DELETE /api/emergencies/:id
 * @desc    Delete an emergency report (reporter owner or Security Admin)
 * @access  Private
 */
router.delete('/:id', protect, async (req, res) => {
  try {
    const report = await EmergencyReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Emergency report not found.' });
    }

    const isOwner = String(report.reporter) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to delete this emergency report.' });
    }

    await report.deleteOne();
    res.json({ success: true, message: 'Emergency report deleted.' });
  } catch (error) {
    console.error('Error deleting emergency report:', error);
    res.status(500).json({ message: 'Server error deleting emergency report.' });
  }
});

module.exports = router;
