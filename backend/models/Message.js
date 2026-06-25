const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    orderId: { type: String, required: true, index: true },
    senderId: { type: String, required: true },
    senderRole: { type: String, enum: ['CLIENT', 'DRIVER', 'MERCHANT'], required: true },
    recipientId: { type: String, required: true },
    text: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    room: { type: String, required: true, index: true },
}, { timestamps: true });

messageSchema.index({ orderId: 1, room: 1 });
messageSchema.index({ room: 1, timestamp: 1 });

module.exports = mongoose.model('Message', messageSchema);