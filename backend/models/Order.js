const mongoose = require('mongoose');

const OrderSchema = new mongoose.Schema({
    client_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    merchant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Merchant', required: true }, // Hard Locked Store Isolation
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
    status: { 
        type: String, 
        enum: [
            'PENDING_REVIEW', 
            'WAITING_FOR_APPROVAL', 
            'WAITING_FOR_DRIVER',
            'WAITING_FOR_MERCHANT', 
            'PREPARING', 
            'READY_FOR_PICKUP',
            'IN_DELIVERY', 
            'DELIVERED', 
            'CANCELLED'
        ],
        default: 'PENDING_REVIEW' 
    },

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
    pendingLiquidation: { type: Boolean, default: false },
    liquidationPercentage: { type: Number, default: 0 },
    liquidationApproved: { type: Boolean, default: false },

    // ❌ Cancellation Metadata
    cancellationReason: { type: String, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Order', OrderSchema);
