const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const ChatMessage = require('../models/ChatMessage');
const User = require('../models/User');
const Item = require('../models/Item');
const { protect } = require('../middleware/auth');

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const makeConversationKey = (idA, idB) => [String(idA), String(idB)].sort().join('_');

const formatContact = (u) => ({
  id: u._id,
  name: u.name || 'LCU Member',
  role: u.role || 'student',
  department: u.department || '',
  faculty: u.faculty || '',
  matricNumber: u.matricNumber || '',
  email: u.email || '',
  isActivated: ['admin', 'staff'].includes(u.role) ? true : Boolean(u.isActivated)
});

// @route   GET /api/chat/unread-count
// @desc    Lightweight unread chat counter for badges
// @access  Protected
router.get('/unread-count', protect, async (req, res) => {
  try {
    const unreadCount = await ChatMessage.countDocuments({
      recipientId: req.user._id,
      readAt: null
    });
    res.json({ unreadCount });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load unread count', error: error.message });
  }
});

// @route   GET /api/chat/contacts
// @desc    Directory contacts by role:
//          - Staff/Admin get registered & activated students (+ fellow staff)
//          - Students get verified Staff & Lecturers ("Chat with Your Staff & Lecturers")
// @access  Protected
router.get('/contacts', protect, async (req, res) => {
  try {
    const isStaffOrAdmin = ['staff', 'admin'].includes(req.user.role);
    const projection = 'name role department faculty matricNumber email isActivated isVerified';

    if (isStaffOrAdmin) {
      const [activatedStudents, staffColleagues] = await Promise.all([
        User.find({
          _id: { $ne: req.user._id },
          role: 'student',
          isVerified: true,
          isActivated: true
        }).select(projection).sort({ name: 1 }).lean(),
        User.find({
          _id: { $ne: req.user._id },
          role: 'staff',
          isVerified: true
        }).select(projection).sort({ name: 1 }).lean()
      ]);

      return res.json({
        mode: 'staff',
        primaryContacts: activatedStudents.map(formatContact),
        secondaryContacts: staffColleagues.map(formatContact)
      });
    }

    // Student view: Staff & Lecturers directory
    const staffUsers = await User.find({
      _id: { $ne: req.user._id },
      role: 'staff',
      isVerified: true
    }).select(projection).sort({ department: 1, name: 1 }).lean();

    res.json({
      mode: 'student',
      primaryContacts: staffUsers.map(formatContact),
      secondaryContacts: []
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load chat contacts', error: error.message });
  }
});

// @route   GET /api/chat/conversations
// @desc    List active conversations with partner info, last message, and unread count
// @access  Protected
router.get('/conversations', protect, async (req, res) => {
  try {
    const myId = req.user._id;
    const recentMsgs = await ChatMessage.find({
      $or: [{ senderId: myId }, { recipientId: myId }]
    }).sort({ createdAt: -1 }).limit(400).lean();

    const convoMap = new Map();
    for (const msg of recentMsgs) {
      const senderStr = String(msg.senderId);
      const partnerId = senderStr === String(myId) ? String(msg.recipientId) : senderStr;
      if (!convoMap.has(partnerId)) {
        convoMap.set(partnerId, {
          partnerId,
          conversationKey: msg.conversationKey,
          lastMessage: msg.text,
          lastSenderId: senderStr,
          lastAt: msg.createdAt,
          itemId: msg.itemId || null,
          itemTitle: msg.itemTitle || '',
          itemType: msg.itemType || '',
          unreadCount: 0
        });
      }
      if (String(msg.recipientId) === String(myId) && !msg.readAt) {
        const entry = convoMap.get(partnerId);
        entry.unreadCount += 1;
      }
    }

    const partnerIds = [...convoMap.keys()];
    const partnerDocs = partnerIds.length
      ? await User.find({ _id: { $in: partnerIds } })
        .select('name role department faculty matricNumber email isActivated')
        .lean()
      : [];

    const userById = new Map(partnerDocs.map(u => [String(u._id), formatContact(u)]));

    let totalUnread = 0;
    const conversations = [];
    for (const entry of convoMap.values()) {
      const partner = userById.get(entry.partnerId);
      if (!partner) continue;
      totalUnread += entry.unreadCount;
      conversations.push({ ...entry, partner });
    }

    res.json({ conversations, totalUnread });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load conversations', error: error.message });
  }
});

// @route   GET /api/chat/resolve-item-poster/:itemId
// @desc    Resolve item poster User account so user can start chat directly from an item
// @access  Protected
router.get('/resolve-item-poster/:itemId', protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.itemId)) {
      return res.status(404).json({ message: 'Item listing not found.' });
    }
    const item = await Item.findById(req.params.itemId).lean();
    if (!item) {
      return res.status(404).json({ message: 'Item listing not found.' });
    }

    let poster = null;
    if (item.reporterUserId) {
      poster = await User.findById(item.reporterUserId)
        .select('name role department faculty matricNumber email isActivated')
        .lean();
    }
    if (!poster && item.reporterEmail) {
      poster = await User.findOne({
        email: { $regex: new RegExp('^' + escapeRegex(item.reporterEmail.trim()) + '$', 'i') }
      }).select('name role department faculty matricNumber email isActivated').lean();
    }
    if (!poster && item.reporterMatric && item.reporterMatric.toLowerCase() !== 'n/a') {
      poster = await User.findOne({
        matricNumber: { $regex: new RegExp('^' + escapeRegex(item.reporterMatric.trim()) + '$', 'i') }
      }).select('name role department faculty matricNumber email isActivated').lean();
    }

    if (!poster) {
      return res.status(404).json({ message: 'No active chat profile was found for this item poster.' });
    }

    if (String(poster._id) === String(req.user._id)) {
      return res.status(400).json({ message: 'This listing was posted by you.' });
    }

    res.json({
      partner: formatContact(poster),
      item: {
        id: item._id,
        title: item.title,
        type: item.type,
        status: item.status
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to resolve item poster', error: error.message });
  }
});

// @route   GET /api/chat/thread/:partnerId
// @desc    Get full thread with a user and mark incoming messages read
// @access  Protected
router.get('/thread/:partnerId', protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.partnerId)) {
      return res.status(404).json({ message: 'Chat user not found.' });
    }
    const partner = await User.findById(req.params.partnerId)
      .select('name role department faculty matricNumber email isActivated')
      .lean();
    if (!partner) {
      return res.status(404).json({ message: 'Chat user not found.' });
    }

    const conversationKey = makeConversationKey(req.user._id, partner._id);

    await ChatMessage.updateMany(
      { conversationKey, recipientId: req.user._id, readAt: null },
      { $set: { readAt: new Date() } }
    );

    const messages = await ChatMessage.find({ conversationKey })
      .sort({ createdAt: 1 })
      .limit(250)
      .lean();

    res.json({
      partner: formatContact(partner),
      messages: messages.map(m => ({
        id: m._id,
        senderId: String(m.senderId),
        recipientId: String(m.recipientId),
        text: m.text,
        itemId: m.itemId || null,
        itemTitle: m.itemTitle || '',
        itemType: m.itemType || '',
        readAt: m.readAt,
        createdAt: m.createdAt
      }))
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch chat thread', error: error.message });
  }
});

// @route   POST /api/chat/messages
// @desc    Send a chat message to another user (optionally linked to a lost/found item)
// @access  Protected
router.post('/messages', protect, async (req, res) => {
  try {
    const { recipientId, text, itemId, itemTitle, itemType } = req.body;
    const cleanText = String(text || '').trim();

    if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
      return res.status(400).json({ message: 'A valid recipient user is required.' });
    }
    if (!cleanText) {
      return res.status(400).json({ message: 'Message cannot be empty.' });
    }
    if (String(recipientId) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot send messages to yourself.' });
    }

    const recipient = await User.findById(recipientId).select('_id name role').lean();
    if (!recipient) {
      return res.status(404).json({ message: 'Recipient user not found.' });
    }

    const msg = await ChatMessage.create({
      senderId: req.user._id,
      recipientId: recipient._id,
      conversationKey: makeConversationKey(req.user._id, recipient._id),
      itemId: (itemId && mongoose.Types.ObjectId.isValid(itemId)) ? itemId : null,
      itemTitle: itemTitle ? String(itemTitle).slice(0, 120) : '',
      itemType: itemType ? String(itemType).slice(0, 20) : '',
      text: cleanText.slice(0, 2000)
    });

    res.status(201).json({
      id: msg._id,
      senderId: String(msg.senderId),
      recipientId: String(msg.recipientId),
      text: msg.text,
      itemId: msg.itemId,
      itemTitle: msg.itemTitle,
      itemType: msg.itemType,
      readAt: msg.readAt,
      createdAt: msg.createdAt
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to send message', error: error.message });
  }
});

module.exports = router;
