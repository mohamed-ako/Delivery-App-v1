const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

const Order = require('../models/Order'); // Adjust path as necessary

router.post('/', async (req, res) => {
    try {
        const { merchantId, items, totalAmount, address, deliveryOverride, clientId } = req.body;

        // Map incoming camelCase data to snake_case schema definitions
        const newOrder = new Order({
            client_id: clientId,
            merchant_id: merchantId,
            items: items.map(item => ({
                productName: item.productName,
                quantity: item.quantity,
                selectedOptions: item.selectedOptions || [],
                price: item.price
            })),
            total_amount: totalAmount,
            address: address,
            status: 'PENDING',
            deliveryOverride: {
                phoneNumber: deliveryOverride?.phoneNumber,
                addressText: deliveryOverride?.addressText,
                latitude: deliveryOverride?.latitude,
                longitude: deliveryOverride?.longitude
            },
            // Fallback default coordinates if not provided in dynamic override
            location: {
                type: 'Point',
                coordinates: deliveryOverride?.longitude && deliveryOverride?.latitude
                    ? [deliveryOverride.longitude, deliveryOverride.latitude]
                    : [0, 0]
            }
        });

        await newOrder.save();

        // Log the accurate createdAt timestamp for 60-second review enforcement
        console.log(`🕐 New order ${newOrder._id} created at ${newOrder.createdAt.toISOString()}`);

        // Ensure this global notifier function exists or is properly imported
        // Broadcast with NEW_ORDER alert trigger for audio-visual sync
        const notifierChangement = req.app.get('notifierChangement');
        if (typeof notifierChangement === 'function') {
            notifierChangement('NEW_ORDER');
        }

        return res.status(201).json(newOrder);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ─── HELPER: Enrich order with deep-link strings and client profile ───
const enrichOrderWithDeepLinks = (order) => {
    if (!order) return order;

    // Convert to plain object if it's a Mongoose document
    const obj = order.toObject ? order.toObject() : { ...order };

    // Build googleMapsUrl from delivery coordinates
    const coords = obj.deliveryOverride || obj.location?.coordinates;
    if (coords) {
        const lat = coords.latitude || (obj.location?.coordinates?.[1]);
        const lng = coords.longitude || (obj.location?.coordinates?.[0]);
        if (lat && lng) {
            obj.googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
        }
    }

    // Build dialerUrl from client phone or delivery override phone
    const phone = obj.deliveryOverride?.phoneNumber || obj.client_id?.nom;
    if (phone) {
        const cleanPhone = phone.replace(/[\s\-\+]/g, '');
        obj.dialerUrl = `tel:${cleanPhone}`;
    }

    return obj;
};

// GET active orders for a specific client
// Populates client's score_fiabilite, firstName, lastName for trust display
// Returns deep-link strings (googleMapsUrl, dialerUrl) for native navigation
router.get('/client/:clientId', async (req, res) => {
    try {
        const { clientId } = req.params;
        // Sort by newest created records first
        const orders = await Order.find({ client_id: clientId })
            .populate('client_id', 'firstName lastName nom score_fiabilite profilePhoto')
            .sort({ createdAt: -1 });

        // Enrich each order with deep-link navigation strings
        const enriched = orders.map(o => enrichOrderWithDeepLinks(o));
        return res.status(200).json(enriched);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// 🚚 GET available orders for drivers (ACCEPTED_BY_MERCHANT or READY_FOR_PICKUP)
router.get('/available', async (req, res) => {
    try {
        const orders = await Order.find({
            status: { $in: ['ACCEPTED_BY_MERCHANT', 'READY_FOR_PICKUP'] }
        }).sort({ createdAt: -1 });
        return res.status(200).json(orders);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// 🚚 GET orders claimed by a specific driver
router.get('/driver/:driverId', async (req, res) => {
    try {
        const { driverId } = req.params;
        const orders = await Order.find({
            livreur_id: driverId,
            status: { $in: ['ASSIGNED_TO_DRIVER', 'IN_DELIVERY'] }
        }).sort({ createdAt: -1 });
        return res.status(200).json(orders);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// 🚚 PATCH: Assign driver to an order
router.patch('/:orderId/assign-driver', async (req, res) => {
    try {
        const { orderId } = req.params;
        const { driverId } = req.body;

        if (!driverId) {
            return res.status(400).json({ error: "Driver ID is required." });
        }

        const order = await Order.findByIdAndUpdate(
            orderId,
            { livreur_id: driverId, status: 'ASSIGNED_TO_DRIVER' },
            { returnDocument: 'after' }
        );

        if (!order) {
            return res.status(404).json({ error: "Order not found." });
        }

        const notifierChangement = req.app.get('notifierChangement');
        if (notifierChangement) notifierChangement();

        return res.status(200).json(order);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// PATCH: Update order status (used for cancellation, acceptance, etc.)
router.patch('/:orderId/status', async (req, res) => {
    try {
        const { orderId } = req.params;
        const { status, commentaire_refus } = req.body;

        if (!status) {
            return res.status(400).json({ error: "Status is required." });
        }

        const validStatuses = ['INITIAL', 'PENDING', 'ACCEPTED_BY_MERCHANT', 'PREPARING', 'READY_FOR_PICKUP', 'ASSIGNED_TO_DRIVER', 'IN_DELIVERY', 'DELIVERED', 'CANCELLED'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: `Invalid status: ${status}` });
        }

        const updateData = { status };
        if (commentaire_refus) {
            updateData.commentaire_refus = commentaire_refus;
            updateData.date_refus = new Date();
        }

        const order = await Order.findByIdAndUpdate(orderId, updateData, { returnDocument: 'after' });
        if (!order) {
            return res.status(404).json({ error: "Order not found." });
        }

        // Trigger real-time update with STATUS_CHANGE alert trigger for audio-visual sync
        const notifierChangement = req.app.get('notifierChangement');
        if (notifierChangement) notifierChangement('STATUS_CHANGE');

        return res.status(200).json(order);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 🏪 CLAIM A DEAL (Failed-by-Client Liquidation)
// Client claims a deal item — increments quantityClaimed
// ==========================================
router.post('/claim-deal/:dealId', async (req, res) => {
    try {
        const { dealId } = req.params;
        const { clientId } = req.body;

        if (!clientId) {
            return res.status(400).json({ error: "Client ID is required." });
        }

        const Deal = require('../models/Deal');
        const deal = await Deal.findById(dealId);
        if (!deal) return res.status(404).json({ error: "Deal not found." });
        if (!deal.isActive) return res.status(400).json({ error: "This deal is no longer active." });
        if (deal.expiresAt < new Date()) return res.status(400).json({ error: "This deal has expired." });
        if (deal.quantityClaimed >= deal.quantity) return res.status(400).json({ error: "This deal is sold out." });

        // Check if client is excluded
        if (deal.excludedClientIds.some(id => id.toString() === clientId)) {
            return res.status(403).json({ error: "You are not eligible for this deal." });
        }

        // Increment claimed quantity
        deal.quantityClaimed += 1;
        if (deal.quantityClaimed >= deal.quantity) {
            deal.isActive = false; // Auto-deactivate when sold out
        }
        await deal.save();

        const notifierChangement = req.app.get('notifierChangement');
        if (notifierChangement) notifierChangement();

        return res.json({
            success: true,
            message: "Deal claimed successfully!",
            deal
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

module.exports = router;
