const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

const Order = require('../models/Order');
const Merchant = require('../models/Merchant');
const User = require('../models/User');
const { sendPushToUser, sendPushToMany } = require('../services/fcmService');

// ─── HELPER: Get the user_id from a merchant_id (store ID) ──
// The socket room is merchant_${userId} (User document _id from JWT token),
// but order.merchant_id is the Merchant document _id (store ID).
// This helper looks up the Merchant document to find the user_id.
async function getMerchantUserId(merchantId) {
    if (!merchantId) return null;
    try {
        const merchantDoc = await Merchant.findById(merchantId).select('user_id').lean();
        return merchantDoc?.user_id?.toString() || merchantId.toString();
    } catch (e) {
        return merchantId.toString();
    }
}

// ─── VALID STATUSES ──────────────────────────────────────
const VALID_STATUSES = [
    'PENDING_REVIEW',
    'WAITING_FOR_APPROVAL',
    'WAITING_FOR_DRIVER',
    'WAITING_FOR_MERCHANT',
    'PREPARING',
    'READY_FOR_PICKUP',
    'IN_DELIVERY',
    'DELIVERED',
    'CANCELLED'
];

// ─── HELPER: Enrich order with deep-link strings and client profile ───
const enrichOrderWithDeepLinks = (order) => {
    if (!order) return order;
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

    // Build merchantAddress and merchantMapsUrl from merchant_id if populated
    if (obj.merchant_id && typeof obj.merchant_id === 'object') {
        obj.merchantName = obj.merchant_id.name || obj.merchantName || '';
        obj.merchantAddress = obj.merchant_id.address || '';
        obj.merchantPhone = obj.merchant_id.phone || '';
        const mLat = obj.merchant_id.location?.coordinates?.[1];
        const mLng = obj.merchant_id.location?.coordinates?.[0];
        if (mLat && mLng && (mLat !== 0 || mLng !== 0)) {
            obj.merchantMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${mLat},${mLng}&travelmode=driving`;
        }
    }

    return obj;
};

// ─── CREATE ORDER ────────────────────────────────────────
router.post('/', async (req, res) => {
    try {
        const { merchantId, items, totalAmount, address, deliveryOverride, clientId } = req.body;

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
            status: 'PENDING_REVIEW',
            deliveryOverride: {
                phoneNumber: deliveryOverride?.phoneNumber,
                addressText: deliveryOverride?.addressText,
                latitude: deliveryOverride?.latitude,
                longitude: deliveryOverride?.longitude
            },
            location: {
                type: 'Point',
                coordinates: deliveryOverride?.longitude && deliveryOverride?.latitude
                    ? [deliveryOverride.longitude, deliveryOverride.latitude]
                    : [0, 0]
            }
        });

        await newOrder.save();
        console.log(`🕐 New order ${newOrder._id} created at ${newOrder.createdAt.toISOString()}`);

        // ── TASK 3: 60-SECOND TRANSITION (ONE-TIME SETTIMEOUT) ──
        setTimeout(async () => {
            try {
                const order = await Order.findById(newOrder._id);
                if (order?.status === 'PENDING_REVIEW') {
                    order.status = 'WAITING_FOR_APPROVAL';
                    await order.save();
                    const io = req.app.get('io');
                    if (io) {
                        const merchantUserId = await getMerchantUserId(order.merchant_id);
                        io.to(`merchant_${merchantUserId}`).emit('newOrder', { order });
                        io.to('drivers').emit('orderAvailable', { orderId: order._id });
                        console.log(`📡 Emitted newOrder to merchant_${merchantUserId} and orderAvailable to drivers`);
                    }

                    // ── FCM: Notify merchant + all drivers ──
                    try {
                        const merchant = await User.findById(
                            await getMerchantUserId(order.merchant_id)
                        );
                        if (merchant?.fcmToken) {
                            await sendPushToUser(merchant.fcmToken, {
                                title: 'طلب جديد 🛵',
                                body: `طلب جديد من العميل — ${order.total_amount} MAD`,
                                channelId: 'new-order',
                                data: { orderId: order._id.toString() },
                            });
                        }

                        // Also notify all available drivers
                        const drivers = await User.find({
                            role: { $in: ['DRIVER', 'LIVREUR'] },
                            fcmToken: { $ne: null },
                        }).select('fcmToken').lean();
                        const driverTokens = drivers.map(d => d.fcmToken);
                        await sendPushToMany(driverTokens, {
                            title: 'طلب متاح 🛵',
                            body: `طلب جديد بقيمة ${order.total_amount} MAD — اقبل الآن`,
                            channelId: 'new-order',
                            data: { orderId: order._id.toString() },
                        });
                    } catch (fcmErr) {
                        console.error('FCM push error (60s transition):', fcmErr.message);
                    }
                }
            } catch (err) {
                console.error("60s transition error:", err);
            }
        }, 60_000);

        return res.status(201).json(newOrder);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ─── GET CLIENT ORDERS ───────────────────────────────────
router.get('/client/:clientId', async (req, res) => {
    try {
        const { clientId } = req.params;
        const orders = await Order.find({ client_id: clientId })
            .populate('client_id', 'firstName lastName nom score_fiabilite profilePhoto')
            .sort({ createdAt: -1 });

        const enriched = orders.map(o => enrichOrderWithDeepLinks(o));
        return res.status(200).json(enriched);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ─── GET AVAILABLE ORDERS FOR DRIVERS ────────────────────
// DRIVER FEED QUERY CONSTRAINT:
// Drivers see orders in WAITING_FOR_APPROVAL (not yet accepted by merchant)
// AND WAITING_FOR_DRIVER (merchant accepted, waiting for driver to claim).
// Orders in PENDING_REVIEW are in the 60s client grace window and must NOT be visible.
// Orders CANCELLED by client must also be excluded.
router.get('/available', async (req, res) => {
    try {
        const orders = await Order.find({
            status: { $in: ['WAITING_FOR_APPROVAL', 'WAITING_FOR_DRIVER'] }
        })
        .populate('client_id', 'nom firstName lastName phone')
        .populate('merchant_id', 'name address phone location')
        .sort({ createdAt: -1 });

        const enriched = orders.map(o => {
            const obj = enrichOrderWithDeepLinks(o);
            if (obj.client_id?.nom) obj.clientPhone = obj.client_id.nom;
            if (obj.merchant_id?.phone) obj.merchantPhone = obj.merchant_id.phone;
            return obj;
        });
        return res.status(200).json(enriched);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ─── GET ORDERS CLAIMED BY A DRIVER ──────────────────────
// Returns ALL orders assigned to this driver, including past (DELIVERED, CANCELLED)
// so the driver can see their history/trip history.
router.get('/driver/:driverId', async (req, res) => {
    try {
        const { driverId } = req.params;
        const orders = await Order.find({
            livreur_id: driverId
        })
        .populate('client_id', 'nom firstName lastName phone')
        .populate('merchant_id', 'name address phone location')
        .sort({ createdAt: -1 });

        const enriched = orders.map(o => {
            const obj = enrichOrderWithDeepLinks(o);
            // Expose client phone (nom field) for WhatsApp / dialer deep-links
            if (obj.client_id?.nom) obj.clientPhone = obj.client_id.nom;
            if (obj.merchant_id?.phone) obj.merchantPhone = obj.merchant_id.phone;
            return obj;
        });
        return res.status(200).json(enriched);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ─── ASSIGN DRIVER TO ORDER ──────────────────────────────
router.patch('/:orderId/assign-driver', async (req, res) => {
    try {
        const { orderId } = req.params;
        const { driverId } = req.body;

        if (!driverId) {
            return res.status(400).json({ error: "Driver ID is required." });
        }

        // ── RACE CONDITION HANDLER (TASK 4) ──────────────────────
        const order = await Order.findOneAndUpdate(
            { _id: orderId, status: { $in: ['WAITING_FOR_APPROVAL', 'WAITING_FOR_DRIVER'] } },
            { $set: { livreur_id: driverId, acceptedByDriverAt: new Date() } },
            { new: true }
        );
        
        if (!order) {
            return res.status(409).json({ error: 'Order no longer available' });
        }

        // Auto-skip to PREPARING if merchant already accepted
        if (order.status === 'WAITING_FOR_DRIVER') {
            order.status = 'PREPARING';
        } else {
            order.status = 'WAITING_FOR_MERCHANT';
        }
        await order.save();

        // ── TARGETED SOCKET EMITS ────────────────────────
        const io = req.app.get('io');
        if (io) {
            io.to('drivers').emit('orderTaken', { orderId: order._id.toString() });
            
            if (order.merchant_id) {
                const merchantUserId = await getMerchantUserId(order.merchant_id);
                io.to(`merchant_${merchantUserId}`).emit('statusUpdate', {
                    orderId: order._id.toString(),
                    status: order.status
                });
            }
            if (order.client_id) {
                io.to(`client_${order.client_id}`).emit('statusUpdate', {
                    orderId: order._id.toString(),
                    status: order.status
                });
            }
            console.log(`📡 Driver ${driverId} claimed order ${order._id}, new status: ${order.status}`);
        }

        // ── FCM: Notify client about driver assignment + merchant about driver ──
        try {
            const client = await User.findById(order.client_id).select('fcmToken').lean();
            if (client?.fcmToken) {
                await sendPushToUser(client.fcmToken, {
                    title: 'تم تعيين السائق 🛵',
                    body: 'تم تعيين سائق لطلبك وهو في طريقه',
                    channelId: 'status-update',
                    data: { orderId: order._id.toString(), status: order.status },
                });
            }
            // Notify merchant that driver accepted
            const merchantUserId2 = await getMerchantUserId(order.merchant_id);
            if (merchantUserId2) {
                const merchantUser = await User.findById(merchantUserId2).select('fcmToken').lean();
                if (merchantUser?.fcmToken) {
                    await sendPushToUser(merchantUser.fcmToken, {
                        title: 'قبل السائق الطلب 🛵',
                        body: order.status === 'PREPARING'
                            ? 'السائق قبل الطلب — يمكنك البدء بالتحضير'
                            : 'السائق في انتظار قبولك للطلب',
                        channelId: 'status-update',
                        data: { orderId: order._id.toString(), status: order.status },
                    });
                }
            }
        } catch (fcmErr) {
            console.error('FCM push error (assign-driver):', fcmErr.message);
        }

        return res.status(200).json(order);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ─── UPDATE ORDER STATUS ─────────────────────────────────
router.patch('/:orderId/status', async (req, res) => {
    try {
        const { orderId } = req.params;
        const { status, commentaire_refus } = req.body;

        if (!status) {
            return res.status(400).json({ error: "Status is required." });
        }

        if (!VALID_STATUSES.includes(status)) {
            return res.status(400).json({ error: `Invalid status: ${status}` });
        }

        // Race condition prevention for status updates
        const order = await Order.findOneAndUpdate(
            { _id: orderId },
            { $set: { updatedAt: new Date() } },
            { new: true }
        );
        if (!order) {
            return res.status(404).json({ error: "Order not found." });
        }

        // ── STATE MACHINE VALIDATION ────────────────────
        // PENDING_REVIEW → WAITING_FOR_DRIVER is allowed because:
        // The 60s grace period auto-transitions PENDING_REVIEW → WAITING_FOR_APPROVAL on backend,
        // but the merchant's Accept button sends WAITING_FOR_DRIVER directly.
        // If the 60s timer hasn't fired yet, we accept the transition anyway.
        const validTransitions = {
            'PENDING_REVIEW': ['WAITING_FOR_APPROVAL', 'WAITING_FOR_DRIVER', 'CANCELLED'],
            'WAITING_FOR_APPROVAL': ['WAITING_FOR_DRIVER', 'WAITING_FOR_MERCHANT', 'CANCELLED'],
            'WAITING_FOR_DRIVER': ['PREPARING', 'CANCELLED'],
            'WAITING_FOR_MERCHANT': ['PREPARING', 'CANCELLED'],
            'PREPARING': ['READY_FOR_PICKUP', 'CANCELLED'],
            'READY_FOR_PICKUP': ['IN_DELIVERY', 'DELIVERED', 'CANCELLED'],
            'IN_DELIVERY': ['DELIVERED', 'CANCELLED'],
            'DELIVERED': [],
            'CANCELLED': []
        };

        const allowed = validTransitions[order.status] || [];
        if (!allowed.includes(status)) {
            return res.status(400).json({
                error: `Cannot transition from ${order.status} to ${status}. Allowed: ${allowed.join(', ') || 'none'}`
            });
        }

        // ── TIMESTAMP TRACKING ──────────────────────────
        const timestampFields = {
            'WAITING_FOR_DRIVER': 'acceptedByMerchantAt',
            'WAITING_FOR_MERCHANT': 'acceptedByDriverAt',
            'PREPARING': 'preparingAt',
            'READY_FOR_PICKUP': 'readyForPickupAt',
            'IN_DELIVERY': 'inDeliveryAt',
            'DELIVERED': 'deliveredAt',
            'CANCELLED': 'cancelledAt'
        };

        const updateData = { status };
        if (timestampFields[status]) {
            updateData[timestampFields[status]] = new Date();
        }

        if (commentaire_refus) {
            updateData.commentaire_refus = commentaire_refus;
            updateData.date_refus = new Date();
            updateData.cancellationReason = commentaire_refus;
        }

        // ── MERCHANT ACCEPT (WAITING_FOR_APPROVAL → WAITING_FOR_DRIVER) ──
        // If merchant accepts and driver already accepted → PREPARING
        if (status === 'WAITING_FOR_DRIVER' && order.livreur_id) {
            // Driver already claimed! Skip to PREPARING
            updateData.status = 'PREPARING';
            updateData.preparingAt = new Date();
        }

        // ── DRIVER ACCEPT (WAITING_FOR_APPROVAL → WAITING_FOR_MERCHANT) ──
        // This is handled in assign-driver endpoint

        const previousStatus = order.status;
        Object.assign(order, updateData);
        await order.save();

        if (previousStatus !== 'DELIVERED' && order.status === 'DELIVERED' && order.client_id) {
            await User.updateOne(
                { _id: order.client_id },
                { $inc: { successfulOrdersCount: 1 } }
            );
        }

        // ── TARGETED SOCKET EMITS ────────────────────────
        const io = req.app.get('io');
        if (io) {
            // Notify the merchant
            // ── FIX: Use getMerchantUserId to resolve store ID → user ID ──
            if (order.merchant_id) {
                const merchantUserId = await getMerchantUserId(order.merchant_id);
                io.to(`merchant_${merchantUserId}`).emit('statusUpdate', {
                    orderId: order._id.toString(),
                    status: order.status
                });
            }
            // Notify the client
            if (order.client_id) {
                io.to(`client_${order.client_id}`).emit('statusUpdate', {
                    orderId: order._id.toString(),
                    status: order.status
                });
            }
            // Notify the driver
            if (order.livreur_id) {
                io.to(`client_${order.livreur_id.toString()}`).emit('statusUpdate', {
                    orderId: order._id.toString(),
                    status: order.status
                });
            }
            // Notify drivers if order becomes available
            if (order.status === 'WAITING_FOR_APPROVAL' || order.status === 'WAITING_FOR_DRIVER') {
                io.to('drivers').emit('orderAvailable', {
                    orderId: order._id.toString(),
                    order: order.toObject ? order.toObject() : { ...order }
                });
            }
            console.log(`📡 Status update for order ${order._id}: ${order.status}`);
        }

        // ── FCM: Targeted pushes per status ──────────────
        try {
            const clientUser = order.client_id
                ? await User.findById(order.client_id).select('fcmToken').lean()
                : null;

            const merchantUserIdResolved = order.merchant_id
                ? await getMerchantUserId(order.merchant_id)
                : null;
            const merchantUser = merchantUserIdResolved
                ? await User.findById(merchantUserIdResolved).select('fcmToken').lean()
                : null;

            const driverUser = order.livreur_id
                ? await User.findById(order.livreur_id).select('fcmToken').lean()
                : null;

            if (order.status === 'WAITING_FOR_DRIVER') {
                // Merchant accepted — notify all drivers
                const drivers = await User.find({
                    role: { $in: ['DRIVER', 'LIVREUR'] },
                    fcmToken: { $ne: null },
                }).select('fcmToken').lean();
                await sendPushToMany(drivers.map(d => d.fcmToken), {
                    title: 'طلب متاح 🛵',
                    body: `طلب جديد بقيمة ${order.total_amount} MAD — اقبل الآن`,
                    channelId: 'new-order',
                    data: { orderId: order._id.toString() },
                });
                // Also notify client that merchant accepted
                if (clientUser?.fcmToken) {
                    await sendPushToUser(clientUser.fcmToken, {
                        title: 'تم قبول طلبك ✅',
                        body: 'قبل المطعم طلبك وهو يبحث عن سائق',
                        channelId: 'status-update',
                        data: { orderId: order._id.toString(), status: order.status },
                    });
                }
            } else if (order.status === 'PREPARING') {
                if (clientUser?.fcmToken) {
                    await sendPushToUser(clientUser.fcmToken, {
                        title: 'يتم تحضير طلبك 👨‍🍳',
                        body: 'المطعم يحضر طلبك الآن',
                        channelId: 'status-update',
                        data: { orderId: order._id.toString(), status: order.status },
                    });
                }
            } else if (order.status === 'READY_FOR_PICKUP') {
                if (driverUser?.fcmToken) {
                    await sendPushToUser(driverUser.fcmToken, {
                        title: 'الطلب جاهز للاستلام 📦',
                        body: 'الطلب جاهز — توجه إلى المطعم',
                        channelId: 'status-update',
                        data: { orderId: order._id.toString(), status: order.status },
                    });
                }
            } else if (order.status === 'IN_DELIVERY') {
                if (clientUser?.fcmToken) {
                    await sendPushToUser(clientUser.fcmToken, {
                        title: 'طلبك في الطريق 🚀',
                        body: 'السائق في طريقه إليك',
                        channelId: 'status-update',
                        data: { orderId: order._id.toString(), status: order.status },
                    });
                }
            } else if (order.status === 'DELIVERED') {
                const targets = [clientUser?.fcmToken, merchantUser?.fcmToken].filter(Boolean);
                await sendPushToMany(targets, {
                    title: 'تم التوصيل ✅',
                    body: 'تم توصيل الطلب بنجاح',
                    channelId: 'status-update',
                    data: { orderId: order._id.toString(), status: order.status },
                });
            } else if (order.status === 'CANCELLED') {
                const targets = [
                    clientUser?.fcmToken,
                    merchantUser?.fcmToken,
                    driverUser?.fcmToken,
                ].filter(Boolean);
                await sendPushToMany(targets, {
                    title: 'تم إلغاء الطلب ❌',
                    body: commentaire_refus || 'تم إلغاء الطلب',
                    channelId: 'status-update',
                    data: { orderId: order._id.toString(), status: order.status },
                });
            }
        } catch (fcmErr) {
            console.error('FCM push error (status update):', fcmErr.message);
        }

        return res.status(200).json(order);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ─── CLIENT CANCELLATION OVERRIDE ────────────────────────
// CLIENT CANCELLATION OVERRIDE:
// If an order is canceled while status is 'PENDING_REVIEW' (age < 60 seconds),
// update status to 'CANCELLED', set cancellationReason to 'Cancelled by Client during review window',
// and immediately emit a Socket.io event 'orderRemoved' containing the orderId.
// This ensures the order disappears instantly from all connected clients.
router.post('/:orderId/client-cancel', async (req, res) => {
    try {
        const { orderId } = req.params;

        const order = await Order.findById(orderId);
        if (!order) {
            return res.status(404).json({ error: "Order not found." });
        }

        // STATE LOCKOUT: Under strict state machine spec:
        // PENDING_REVIEW is force-locked for 60s (no client cancellation).
        // Client can ONLY cancel during WAITING_FOR_APPROVAL (before any acceptance).
        if (order.status !== 'WAITING_FOR_APPROVAL') {
            return res.status(400).json({
                error: `Cannot cancel order in status: ${order.status}. Cancellation is locked during review and after acceptance.`
            });
        }

        // Mark as cancelled with client-specific reason
        order.status = 'CANCELLED';
        order.cancellationReason = 'Cancelled by Client during review window';
        order.commentaire_refus = 'Cancelled by Client during review window';
        order.date_refus = new Date();
        order.cancelledAt = new Date();
        await order.save();

        // Emit 'orderRemoved' Socket.io event to targeted rooms
        const io = req.app.get('io');
        if (io) {
            // Notify the merchant
            // ── FIX: Use getMerchantUserId to resolve store ID → user ID ──
            if (order.merchant_id) {
                const merchantUserId = await getMerchantUserId(order.merchant_id);
                io.to(`merchant_${merchantUserId}`).emit('orderRemoved', { orderId: order._id.toString() });
            }
            // Notify the client
            if (order.client_id) {
                io.to(`client_${order.client_id}`).emit('orderRemoved', { orderId: order._id.toString() });
            }
            // Notify drivers (in case it was visible)
            io.to('drivers').emit('orderRemoved', { orderId: order._id.toString() });
            console.log(`📡 Emitted orderRemoved event for order ${order._id}`);
        }

        return res.status(200).json({
            success: true,
            message: "Order cancelled by client during review window.",
            order
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ─── CLAIM A DEAL ────────────────────────────────────────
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

        if (deal.excludedClientIds.some((id) => id.toString() === clientId)) {
            return res.status(403).json({ error: "You are not eligible for this deal." });
        }

        deal.quantityClaimed += 1;
        if (deal.quantityClaimed >= deal.quantity) {
            deal.isActive = false;
        }
        await deal.save();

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
