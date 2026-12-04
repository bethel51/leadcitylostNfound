const mongoose = require('mongoose');

const ChatMessageSchema = new mongoose.Schema({
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  recipientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  conversationKey: {
    type: String,
    required: true,
    index: true
  },
  itemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Item',
    default: null
  },
  itemTitle: {
    type: String,
    default: ''
  },
  itemType: {
    type: String,
    default: ''
  },
  text: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1500
  },
  readAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

ChatMessageSchema.index({ conversationKey: 1, createdAt: 1 });
ChatMessageSchema.index({ recipientId: 1, readAt: 1 });

module.exports = mongoose.model('ChatMessage', ChatMessageSchema);
