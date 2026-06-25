const mongoose = require('mongoose');

/**
 * backend/models/Deal.js
 * 
 * Dedicated collection for failed-order liquidation deals.
 * Each deal represents a single item from a failed delivery that
 * the merchant has opted into liquidating at a discount.
 * 
 * Deals auto-expire via MongoDB TTL index (default: 24 hours from creation).
 * This keeps the collection clean without manual cleanup.
 */
const DealSchema = new mongoose.Schema({
    // ── Source Order ────────────────────────────────────
    /** The original order that failed */
    originalOrderId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Order', 
        required: true 
    },
    
    // ── Merchant ────────────────────────────────────────
    /** The merchant offering this deal */
    merchantId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Merchant', 
        required: true 
    },
    /** Snapshot of merchant name at deal creation (for fast display) */
    merchantName: { type: String, required: true },
    /** Snapshot of merchant image */
    merchantImage: { type: String, default: null },
    /** Snapshot of merchant neighborhood */
    merchantNeighborhood: { type: String, default: '' },
    
    // ── Product Details ─────────────────────────────────
    /** Name of the product from the failed order */
    productName: { type: String, required: true },
    /** Original price before discount */
    originalPrice: { type: Number, required: true },
    /** Discount percentage chosen by the merchant */
    discountPercentage: { type: Number, required: true, default: 60 },
    /** Calculated deal price (originalPrice * (1 - discountPercentage/100)) */
    dealPrice: { type: Number, required: true },
    /** Quantity available (defaults to 1 per failed order item) */
    quantity: { type: Number, default: 1 },
    /** Quantity already claimed/sold */
    quantityClaimed: { type: Number, default: 0 },
    
    // ── Exclusion Rules ─────────────────────────────────
    /** 
     * Array of client IDs who are excluded from seeing/buying this deal.
     * The original client who caused the failure is always excluded.
     */
    excludedClientIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    /** 
     * The original offending client who caused the delivery failure.
     * Stored explicitly so we can omit them from discovering this deal.
     */
    failedClientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    
    // ── Status ──────────────────────────────────────────
    /** Whether this deal is currently active and visible */
    isActive: { type: Boolean, default: true },
    /** 
     * Auto-expiration: MongoDB TTL index on this field.
     * Deals expire 2 hours after creation (native TTL cleanup).
     */
    expiresAt: { 
        type: Date, 
        required: true,
        default: () => new Date(Date.now() + 2 * 60 * 60 * 1000) // 2 hours
    },
    
}, { timestamps: true });

// ── TTL Index: Auto-delete expired deals ────────────────
// MongoDB will automatically remove documents when expiresAt is reached
DealSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// ── Query Indexes ───────────────────────────────────────
// Fast lookup of active deals for the feed
DealSchema.index({ isActive: 1, expiresAt: 1 });
// Fast lookup by merchant
DealSchema.index({ merchantId: 1, isActive: 1 });

module.exports = mongoose.model('Deal', DealSchema);