const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    nom: { type: String, required: true, unique: true, trim: true }, // For your legacy login compatibility
    password: { type: String, required: true },
    email: { type: String, default: null },
    profilePhoto: { type: String, default: null },
    role: { type: String, enum: ['CLIENT', 'MERCHANT', 'DRIVER', 'LIVREUR', 'ADMIN'], default: 'CLIENT' },
    score_fiabilite: { type: Number, default: 100 },

    // 📊 Order History Metrics
    successfulOrdersCount: { type: Number, default: 0 },
    failedOrdersCount: { type: Number, default: 0 },

    // WhatsApp Business Verification States
    isWhatsAppVerified: { type: Boolean, default: false },
    whatsappVerificationCode: { type: String, default: null },

    // Default Fallback Coordinates (Al Hoceima Center)
    defaultLocation: {
        address: { type: String, default: null },
        latitude: { type: Number, default: null },
        longitude: { type: Number, default: null }
    },

    // 📍 Saved Addresses for Checkout Guard
    savedAddresses: [{
        label: { type: String, default: "Home" },
        text: { type: String, required: true },
        latitude: { type: Number, required: true },
        longitude: { type: Number, required: true }
    }],

    // 🔔 FCM Push Token (Firebase Cloud Messaging)
    // Saved on device startup and refreshed when the token changes.
    // Used to deliver push notifications to killed/locked devices.
    fcmToken: { type: String, default: null }
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);