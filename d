const mongoose = require('mongoose');

const OrderSchema = new mongoose.Schema({
    client_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    merchant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Merchant', required: true },
    livreur_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    items: [{
        productName: { type: String, required: true },
        quantity: { type: Number, required: true },
        selectedOptions: [{
            groupName: { type: String },
            name: { type: String },
            price: { type: Number, default: 0 }
        }],
        price: { type: Number, required: true }
    }],
    // 📍 GPS LOCATION: Standard MongoDB GeoJSON Point format
    location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [0, 0] } // [longitude, latitude]
    },
    total_amount: { type: Number, required: true },
    address: { type: String, required: true },
    status: { type: String, default: 'PENDING_REVIEW' },

    // Custom Dynamic Single-Checkout Overrides
    deliveryOverride: {
        phoneNumber: { type: String },
        addressText: { type: String },
        latitude: { type: Number },
        longitude: { type: Number }
    },

    // Refusal & Flash Sales Properties
    is_flash: { type: Boolean, default: false },
    price_flash: { type: Number, default: null },
    commentaire_refus: { type: String, default: null },
    date_refus: { type: Date, default: null },
    taux_reduction: { type: Number, default: 0 },

    // Driver Infraction Metrics & Star Systems
    driverReport: {
        isReported: { type: Boolean, default: false },
        reason: { type: String, default: null }
    },
    clientStarsForDriver: { type: Number, min: 1, max: 5, default: null },

    // 🚩 Failed by Client Deals Engine
    markedAsFailedByClient: { type: Boolean, default: false },

    // ❌ Cancellation Metadata
    cancellationReason: { type: String, default: null },

    // ⏱ Timestamps for state transitions
    acceptedByMerchantAt: { type: Date, default: null },
    acceptedByDriverAt: { type: Date, default: null },
    preparingAt: { type: Date, default: null },
    readyForPickupAt: { type: Date, default: null },
    inDeliveryAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.model('Order', OrderSchema);
