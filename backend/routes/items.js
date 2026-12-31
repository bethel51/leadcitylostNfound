const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Item = require('../models/Item');
const User = require('../models/User');
const VerificationLog = require('../models/VerificationLog');
const { protect, adminOnly } = require('../middleware/auth');
const { sendClaimSubmittedToAdminEmail, sendClaimStatusEmail } = require('../config/email');

// Escape regex metacharacters for safe exact case-insensitive matching
const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Optional auth middleware for public/slip endpoints
const optionalAuth = async (req, res, next) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      const token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = await User.findById(decoded.id).select('-password');
    } catch (e) {
      // Ignore invalid/expired token on public read
    }
  }
  next();
};

// Build user ownership query safely
const buildUserReportQuery = (user) => {
  const orConditions = [{ reporterUserId: user._id }];
  if (user.email) {
    orConditions.push({ reporterEmail: { $regex: new RegExp('^' + escapeRegex(user.email.trim()) + '$', 'i') } });
  }
  if (user.matricNumber) {
    orConditions.push({ reporterMatric: { $regex: new RegExp('^' + escapeRegex(user.matricNumber.trim()) + '$', 'i') } });
  }
  return { $or: orConditions };
};

// Helper: check if a claim belongs to a given user
const isUsersClaim = (claim, user) => {
  if (!claim || !user) return false;
  if (claim.claimantUserId && String(claim.claimantUserId) === String(user._id)) return true;
  const uEmail = (user.email || '').trim().toLowerCase();
  const uMatric = (user.matricNumber || '').trim().toLowerCase();
  const cEmail = (claim.claimantEmail || '').trim().toLowerCase();
  const cMatric = (claim.claimantMatric || '').trim().toLowerCase();
  if (uEmail && cEmail && uEmail === cEmail) return true;
  if (uMatric && cMatric && cMatric !== 'n/a' && uMatric === cMatric) return true;
  return false;
};

// @route   GET api/items
// @desc    Get all items matching optional search query & category filter
// @access  Public
router.get('/', async (req, res) => {
  try {
    const { type, category, search } = req.query;
    let query = {};

    if (type && type !== 'all') {
      query.type = type;
    }

    if (category && category !== 'all') {
      query.category = category;
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } }
      ];
    }

    // Sort active first, then newest first (do not leak sensitive verification claims to public browse)
    const rawItems = await Item.find(query).lean();
    rawItems.sort((a, b) => {
      if (a.status === 'returned' && b.status !== 'returned') return 1;
      if (a.status !== 'returned' && b.status === 'returned') return -1;
      return new Date(b.date) - new Date(a.date);
    });

    const items = rawItems.map(({ verificationClaims, ...rest }) => ({
      ...rest,
      claimsCount: Array.isArray(verificationClaims) ? verificationClaims.length : 0,
      pendingClaimsCount: Array.isArray(verificationClaims)
        ? verificationClaims.filter(c => c.status === 'pending' || !c.status).length
        : 0
    }));

    res.json(items);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   GET api/items/my
// @desc    Get all reports submitted by the authenticated user (strict user isolation gate)
// @access  Protected
router.get('/my', protect, async (req, res) => {
  try {
    const query = buildUserReportQuery(req.user);
    const items = await Item.find(query);
    items.sort((a, b) => new Date(b.date) - new Date(a.date));
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: 'Server Error fetching user reports', error: error.message });
  }
});

// @route   GET api/items/my-claims
// @desc    Get all verification claims submitted by the authenticated student across campus items
// @access  Protected
router.get('/my-claims', protect, async (req, res) => {
  try {
    const orQuery = [{ 'verificationClaims.claimantUserId': req.user._id }];
    if (req.user.email) {
      orQuery.push({ 'verificationClaims.claimantEmail': { $regex: new RegExp('^' + escapeRegex(req.user.email.trim()) + '$', 'i') } });
    }
    if (req.user.matricNumber) {
      orQuery.push({ 'verificationClaims.claimantMatric': { $regex: new RegExp('^' + escapeRegex(req.user.matricNumber.trim()) + '$', 'i') } });
    }

    const items = await Item.find({ $or: orQuery }).lean();
    const myClaims = [];

    items.forEach(item => {
      (item.verificationClaims || []).forEach(claim => {
        if (isUsersClaim(claim, req.user)) {
          myClaims.push({
            claimId: claim._id,
            itemId: item._id,
            itemTitle: item.title,
            itemType: item.type,
            itemCategory: item.category,
            itemLocation: item.location,
            itemStatus: item.status,
            claimantName: claim.claimantName,
            claimantMatric: claim.claimantMatric,
            claimDetails: claim.claimDetails,
            status: claim.status || 'pending',
            adminNotes: claim.adminNotes || '',
            reviewedAt: claim.reviewedAt || null,
            reviewedBy: claim.reviewedBy || '',
            claimDate: claim.claimDate
          });
        }
      });
    });

    myClaims.sort((a, b) => new Date(b.claimDate) - new Date(a.claimDate));
    res.json({ success: true, claims: myClaims });
  } catch (error) {
    res.status(500).json({ message: 'Server Error fetching user claims', error: error.message });
  }
});

// @route   GET api/items/notifications
// @desc    Get recent notifications for the logged in user
// @access  Protected
router.get('/notifications', protect, async (req, res) => {
  try {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const notifications = [];
    const ownerQuery = buildUserReportQuery(req.user);

    // 1. Check if any of the user's reports got marked as returned recently
    const myReturnedItems = await Item.find({
      ...ownerQuery,
      status: 'returned',
      updatedAt: { $gte: oneDayAgo }
    });

    myReturnedItems.forEach(item => {
      notifications.push({
        id: `resolved-${item._id}-${new Date(item.updatedAt).getTime()}`,
        itemId: item._id,
        message: `✅ Your item "${item.title}" has been successfully resolved/returned.`,
        time: item.updatedAt || item.date,
        type: 'resolved'
      });
    });

    // 2. Check for newly reported items in the same categories that the user reported
    const myReports = await Item.find(ownerQuery);
    const categoriesOfInterest = [...new Set(myReports.map(item => item.category))];

    if (categoriesOfInterest.length > 0) {
      const recentMatches = await Item.find({
        category: { $in: categoriesOfInterest },
        reporterUserId: { $ne: req.user._id },
        reporterEmail: { $ne: req.user.email },
        reporterMatric: { $ne: req.user.matricNumber },
        createdAt: { $gte: oneDayAgo }
      }).limit(5);

      recentMatches.forEach(item => {
        notifications.push({
          id: `match-${item._id}`,
          itemId: item._id,
          message: `✨ New ${item.type} listing matches your interest: "${item.title}" in ${item.location}.`,
          time: item.createdAt,
          type: 'match'
        });
      });
    }

    // 3. Check for verification claim status updates for this user (by userId, email, or matric)
    const claimOrQuery = [{ 'verificationClaims.claimantUserId': req.user._id }];
    if (req.user.email) {
      claimOrQuery.push({ 'verificationClaims.claimantEmail': { $regex: new RegExp('^' + escapeRegex(req.user.email.trim()) + '$', 'i') } });
    }
    if (req.user.matricNumber) {
      claimOrQuery.push({ 'verificationClaims.claimantMatric': { $regex: new RegExp('^' + escapeRegex(req.user.matricNumber.trim()) + '$', 'i') } });
    }

    const myClaimedItems = await Item.find({ $or: claimOrQuery });
    myClaimedItems.forEach(item => {
      (item.verificationClaims || []).forEach(claim => {
        if (isUsersClaim(claim, req.user)) {
          const decisionTime = claim.reviewedAt || claim.claimDate || item.updatedAt;
          if (claim.status === 'accepted') {
            notifications.push({
              id: `claim-acc-${claim._id}`,
              itemId: item._id,
              message: `👮 Security approved your verification claim for "${item.title}".${claim.adminNotes ? ` Note: ${claim.adminNotes}` : ''}`,
              time: decisionTime,
              type: 'accepted'
            });
          } else if (claim.status === 'declined') {
            notifications.push({
              id: `claim-dec-${claim._id}`,
              itemId: item._id,
              message: `❌ Security declined your verification claim for "${item.title}".${claim.adminNotes ? ` Reason: ${claim.adminNotes}` : ''}`,
              time: decisionTime,
              type: 'declined'
            });
          }
        }
      });
    });

    notifications.sort((a, b) => new Date(b.time) - new Date(a.time));
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   GET api/items/:id
// @desc    Get item by ID (sanitizes secret claim proof for non-admins)
// @access  Public / Optional Auth
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Item not found' });
    }
    const item = await Item.findById(req.params.id).lean();
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    const isAdmin = req.user && req.user.role === 'admin';
    if (isAdmin) {
      return res.json(item);
    }

    // Sanitize verificationClaims for non-admins: expose accepted claim summary (no secret proof) or user's own claim
    const safeClaims = (item.verificationClaims || [])
      .filter(c => c.status === 'accepted' || (req.user && isUsersClaim(c, req.user)))
      .map(c => {
        const isOwn = req.user && isUsersClaim(c, req.user);
        return {
          _id: c._id,
          claimantName: c.claimantName,
          claimantMatric: c.claimantMatric,
          claimantFaculty: c.claimantFaculty,
          claimantDept: c.claimantDept,
          claimantLevel: c.claimantLevel,
          claimDate: c.claimDate,
          status: c.status,
          resolved: c.resolved,
          adminNotes: isOwn ? (c.adminNotes || '') : '',
          claimDetails: isOwn ? c.claimDetails : undefined
        };
      });

    // Resolve posterUserId for legacy items missing explicit reporterUserId
    let resolvedPosterUserId = item.reporterUserId || null;
    if (!resolvedPosterUserId && (item.reporterEmail || (item.reporterMatric && item.reporterMatric.toLowerCase() !== 'n/a'))) {
      const lookupOr = [];
      if (item.reporterEmail) {
        lookupOr.push({ email: { $regex: new RegExp('^' + escapeRegex(item.reporterEmail.trim()) + '$', 'i') } });
      }
      if (item.reporterMatric && item.reporterMatric.toLowerCase() !== 'n/a') {
        lookupOr.push({ matricNumber: { $regex: new RegExp('^' + escapeRegex(item.reporterMatric.trim()) + '$', 'i') } });
      }
      if (lookupOr.length > 0) {
        const posterDoc = await User.findOne({ $or: lookupOr }).select('_id').lean();
        if (posterDoc) resolvedPosterUserId = posterDoc._id;
      }
    }

    res.json({
      ...item,
      reporterUserId: resolvedPosterUserId,
      verificationClaims: safeClaims,
      claimsCount: Array.isArray(item.verificationClaims) ? item.verificationClaims.length : 0
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   POST api/items
// @desc    Create a new report and perform fuzzy auto-match check
// @access  Protected
router.post('/', protect, async (req, res) => {
  try {
    if (!req.user.isActivated && !['admin', 'staff'].includes(req.user.role)) {
      return res.status(403).json({
        message: 'Account activation required. Please pay the one-time activation fee and verify your activation code to report items.',
        requiresActivation: true
      });
    }

    const { title, type, category, location, date, description, reporterName, reporterContact, image, reporterEmail, reporterMatric } = req.body || {};

    const cleanTitle = String(title || '').trim();
    const cleanLoc = String(location || '').trim();
    const cleanDesc = String(description || '').trim();
    const cleanCat = String(category || '').trim();
    if (!cleanTitle || !['lost', 'found'].includes(type) || !cleanCat || !cleanLoc || !cleanDesc) {
      return res.status(400).json({ message: 'Title, report type (lost/found), category, location, and description are required.' });
    }

    // Duplicate-submission protection: prevent double-taps creating duplicate item listings within 90s
    const recentCutoff = new Date(Date.now() - 90 * 1000);
    const existingDuplicate = await Item.findOne({
      reporterUserId: req.user._id,
      type,
      category: cleanCat,
      title: { $regex: new RegExp('^' + escapeRegex(cleanTitle) + '$', 'i') },
      location: { $regex: new RegExp('^' + escapeRegex(cleanLoc) + '$', 'i') },
      createdAt: { $gte: recentCutoff }
    });
    if (existingDuplicate) {
      return res.status(409).json({
        duplicate: true,
        message: 'This item report was already submitted moments ago.',
        item: existingDuplicate
      });
    }

    const newItem = new Item({
      title: cleanTitle,
      type,
      category: cleanCat,
      location: cleanLoc,
      date: date || new Date(),
      description: cleanDesc,
      reporterUserId: req.user ? req.user._id : null,
      reporterName: req.user ? (req.user.name || reporterName) : reporterName,
      reporterContact: (req.user && req.user.phoneNumber) ? req.user.phoneNumber : (reporterContact || req.user.email || 'Campus Member'),
      image,
      reporterEmail: (req.user && req.user.email) ? req.user.email : (reporterEmail || ''),
      reporterMatric: (req.user && req.user.matricNumber) ? req.user.matricNumber : (reporterMatric || ''),
      reporterFaculty: req.user ? (req.user.faculty || '') : '',
      reporterDept: req.user ? (req.user.department || '') : '',
      reporterLevel: req.user ? (req.user.level || '') : ''
    });

    // Fuzzy token match check
    const newTokens = cleanTitle.toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(token => token.length >= 3);

    let match = null;
    if (newTokens.length > 0) {
      const targetType = type === 'lost' ? 'found' : 'lost';
      const candidates = await Item.find({ status: 'active', type: targetType, category });
      
      for (let cand of candidates) {
        const candTokens = cand.title.toLowerCase()
          .replace(/[^\w\s]/g, '')
          .split(/\s+/);
          
        const intersection = newTokens.filter(tok => candTokens.includes(tok));
        if (intersection.length > 0) {
          match = cand;
          break;
        }
      }
    }

    // Save item
    const savedItem = await newItem.save();

    res.status(201).json({
      item: savedItem,
      match: match // Contains potential auto-match reference if found
    });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   POST api/items/:id/claim
// @desc    Submit claim ownership verification details for found item
// @access  Protected
router.post('/:id/claim', protect, async (req, res) => {
  try {
    if (!req.user.isActivated && !['admin', 'staff'].includes(req.user.role)) {
      return res.status(403).json({
        message: 'Account activation required. Please pay the one-time activation fee and verify your activation code to submit claims.',
        requiresActivation: true
      });
    }

    const { claimantName, claimantMatric, claimDetails } = req.body || {};
    if (!claimDetails || !claimDetails.trim()) {
      return res.status(400).json({ message: 'Please provide proof or details of ownership for this item.' });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Item not found' });
    }
    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    if (item.type !== 'found') {
      return res.status(400).json({ message: 'Only found items can be claimed' });
    }

    if (item.status === 'returned') {
      return res.status(400).json({ message: 'This item has already been claimed and returned to its owner.' });
    }

    // Verify user is not claiming their own reported item
    const userId = req.user ? req.user._id.toString() : '';
    const reporterId = item.reporterUserId ? item.reporterUserId.toString() : '';
    const userMatric = (req.user && req.user.matricNumber) ? req.user.matricNumber.trim().toLowerCase() : (claimantMatric || '').trim().toLowerCase();
    const userEmail = (req.user && req.user.email) ? req.user.email.trim().toLowerCase() : '';
    const reporterMatric = (item.reporterMatric || '').trim().toLowerCase();
    const reporterEmail = (item.reporterEmail || '').trim().toLowerCase();

    if ((userId && reporterId && userId === reporterId) ||
        (userMatric && reporterMatric && userMatric === reporterMatric) ||
        (userEmail && reporterEmail && userEmail === reporterEmail)) {
      return res.status(400).json({ message: 'You submitted the initial report for this item and cannot claim ownership of your own report.' });
    }

    // Check for existing pending or accepted claim by this student on this item
    const alreadyPending = (item.verificationClaims || []).some(c =>
      (c.status === 'pending' || c.status === 'accepted' || !c.status) && isUsersClaim(c, req.user)
    );
    if (alreadyPending) {
      return res.status(400).json({ message: 'You already have an active verification claim pending review for this item.' });
    }

    // Enforce verified identity from authenticated user
    const finalClaimantName = (req.user && req.user.name) ? req.user.name : (claimantName ? claimantName.trim() : 'Student');
    const finalClaimantMatric = (req.user && req.user.matricNumber) ? req.user.matricNumber : (claimantMatric ? claimantMatric.trim() : 'N/A');

    // Append claim request details
    item.verificationClaims.push({
      claimantUserId: req.user._id,
      claimantName: finalClaimantName,
      claimantMatric: finalClaimantMatric,
      claimDetails: claimDetails.trim(),
      claimantEmail: req.user.email || '',
      claimantPhone: req.user.phoneNumber || '',
      claimantFaculty: req.user.faculty || '',
      claimantDept: req.user.department || '',
      claimantLevel: req.user.level || ''
    });

    await item.save();

    // Notify Admin via email in background so Claims Inbox is reviewed promptly
    sendClaimSubmittedToAdminEmail({
      itemTitle: item.title,
      itemId: item._id,
      itemLocation: item.location,
      claimantName: finalClaimantName,
      claimantMatric: finalClaimantMatric,
      claimantEmail: req.user.email || '',
      claimDetails: claimDetails.trim()
    }).catch(err => console.warn('Claim admin email alert note:', err.message));

    res.json({ message: 'Claim request submitted successfully', item });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   PUT api/items/:id/resolve
// @desc    Mark item as returned/resolved (with optional recipient custody info)
// @access  Protected (Admin only)
router.put('/:id/resolve', protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Item not found' });
    }
    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    if (item.status === 'returned') {
      return res.status(409).json({ message: 'This item has already been marked as resolved and returned.' });
    }

    const { claimantName, claimantId, claimantEmail, claimantPhone, station, notes } = req.body || {};

    item.status = 'returned';

    // Resolve claims appropriately without ever accepting declined claims
    let acceptedClaim = (item.verificationClaims || []).find(c => c.status === 'accepted');
    if (!acceptedClaim && item.verificationClaims && item.verificationClaims.length === 1 && (item.verificationClaims[0].status === 'pending' || !item.verificationClaims[0].status)) {
      item.verificationClaims[0].status = 'accepted';
      item.verificationClaims[0].resolved = true;
      item.verificationClaims[0].reviewedAt = new Date();
      item.verificationClaims[0].reviewedBy = req.user ? (req.user.name || 'President Uthman (SAT)') : 'SAT Presidency & Gen. Sec.';
      acceptedClaim = item.verificationClaims[0];
    } else {
      (item.verificationClaims || []).forEach(claim => {
        claim.resolved = true;
        if (claim.status !== 'accepted') {
          claim.status = 'declined';
          if (!claim.reviewedAt) claim.reviewedAt = new Date();
        }
      });
    }

    // Create a custody ledger entry if none exists for this item yet
    let createdLog = null;
    try {
      const existingLog = await VerificationLog.findOne({ itemId: String(item._id) });
      if (!existingLog) {
        const finalRecipientName = (claimantName && claimantName.trim())
          || (acceptedClaim ? acceptedClaim.claimantName : null)
          || (item.type === 'lost' ? item.reporterName : 'Verified In-Person Claimant');
        const finalRecipientId = (claimantId && claimantId.trim())
          || (acceptedClaim ? acceptedClaim.claimantMatric : null)
          || (item.type === 'lost' ? (item.reporterMatric || 'In-Person') : 'In-Person ID Verified');

        createdLog = await VerificationLog.create({
          itemId: String(item._id),
          itemTitle: item.title,
          claimantName: finalRecipientName,
          claimantId: finalRecipientId,
          claimantEmail: (claimantEmail && claimantEmail.trim()) || (acceptedClaim ? acceptedClaim.claimantEmail : '') || (item.type === 'lost' ? item.reporterEmail : ''),
          claimantPhone: (claimantPhone && claimantPhone.trim()) || (acceptedClaim ? acceptedClaim.claimantPhone : '') || (item.type === 'lost' ? item.reporterContact : ''),
          officerName: req.user ? (req.user.name || 'President Uthman (SAT)') : 'SAT Presidency & Gen. Sec.',
          station: (station && station.trim()) || 'SAT Secretariat Desk',
          notes: (notes && notes.trim()) || 'Authorized direct handover return by SAT Presidency & General Secretary.',
          timestamp: new Date()
        });
      }
    } catch (logErr) {
      console.error('Resolve auto-ledger note:', logErr.message);
    }

    await item.save();
    res.json({ message: 'Item marked as successfully resolved/returned', item, log: createdLog });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

// @route   PUT api/items/:id/claims/:claimId/respond
// @desc    Respond to a verification claim (accept or decline)
// @access  Protected (Admin only)
router.put('/:id/claims/:claimId/respond', protect, adminOnly, async (req, res) => {
  try {
    const { action, notes, station } = req.body;
    if (!['accept', 'decline'].includes(action)) {
      return res.status(400).json({ message: 'Invalid action. Must be accept or decline.' });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Item not found' });
    }
    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    const claim = item.verificationClaims.id(req.params.claimId);
    if (!claim) {
      return res.status(404).json({ message: 'Claim not found' });
    }

    // Prevent double-booking / re-processing an already decided claim or already returned item
    if (claim.resolved || claim.status === 'accepted' || claim.status === 'declined') {
      return res.status(409).json({ message: `This claim has already been ${claim.status || 'reviewed'}.` });
    }
    if (action === 'accept' && item.status === 'returned') {
      return res.status(409).json({ message: 'This item has already been approved and returned to its verified owner.' });
    }

    const officerName = req.user ? (req.user.name || 'President Uthman (SAT)') : 'SAT Presidency & Gen. Sec.';
    const officerNotes = (notes || '').trim();
    claim.adminNotes = officerNotes;
    claim.reviewedAt = new Date();
    claim.reviewedBy = officerName;

    let createdLog = null;

    if (action === 'accept') {
      claim.status = 'accepted';
      claim.resolved = true;
      item.status = 'returned';

      // Mark other rival claims on this item as resolved & declined
      item.verificationClaims.forEach(c => {
        if (c._id.toString() !== claim._id.toString()) {
          c.status = 'declined';
          c.resolved = true;
          if (!c.reviewedAt) c.reviewedAt = new Date();
          if (!c.adminNotes) c.adminNotes = 'Item released to verified primary owner.';
        }
      });

      // Automatically create permanent chain-of-custody ledger record (single authoritative source, no duplicates)
      try {
        const existingLog = await VerificationLog.findOne({ itemId: String(item._id) });
        if (!existingLog) {
          createdLog = await VerificationLog.create({
            itemId: String(item._id),
            itemTitle: item.title,
            claimantName: claim.claimantName || 'Verified Student',
            claimantId: claim.claimantMatric || 'N/A',
            claimantEmail: claim.claimantEmail || '',
            claimantPhone: claim.claimantPhone || '',
            officerName,
            station: (station && station.trim()) || 'Security Post A',
            notes: `Claim verified & accepted.${officerNotes ? ` Officer Note: ${officerNotes}.` : ''} Proof: ${claim.claimDetails || 'In-person verification.'}`,
            timestamp: new Date()
          });
        } else {
          createdLog = existingLog;
        }
      } catch (logErr) {
        console.error('Auto-ledger creation note:', logErr.message);
      }
    } else {
      claim.status = 'declined';
      claim.resolved = true;
    }

    await item.save();

    // Send email decision to the claimant student
    if (claim.claimantEmail) {
      sendClaimStatusEmail({
        toEmail: claim.claimantEmail,
        claimantName: claim.claimantName,
        itemTitle: item.title,
        itemId: item._id,
        action,
        adminNotes: officerNotes,
        officerName
      }).catch(err => console.warn('Claim decision email note:', err.message));
    }

    res.json({ message: `Claim request ${action}ed successfully`, item, log: createdLog });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});



// @route   DELETE api/items/:id
// @desc    Delete item record
// @access  Protected (Admin OR the original reporter)
router.delete('/:id', protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Item not found' });
    }
    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    // Allow if admin
    const isAdmin = req.user && req.user.role === 'admin';

    // Allow if the logged-in user is the original reporter (match by reporterUserId, email or matric)
    const userId     = req.user._id ? req.user._id.toString() : '';
    const itemUserId = item.reporterUserId ? item.reporterUserId.toString() : '';
    const userEmail  = (req.user.email || '').trim().toLowerCase();
    const userMatric = (req.user.matricNumber || '').trim().toLowerCase();
    const itemEmail  = (item.reporterEmail || '').trim().toLowerCase();
    const itemMatric = (item.reporterMatric || '').trim().toLowerCase();

    const isOwner = (userId && itemUserId && userId === itemUserId) ||
                    (userEmail && itemEmail && userEmail === itemEmail) ||
                    (userMatric && itemMatric && userMatric === itemMatric);

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ message: 'Not authorized. Only the reporter or an admin can delete this report.' });
    }

    await Item.deleteOne({ _id: req.params.id });
    res.json({ message: 'Report deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

module.exports = router;
