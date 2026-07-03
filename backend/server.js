const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const http = require('http');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const path = require('path');

// Load Mongoose Data schemas
const User = require('./models/User');
const Merchant = require('./models/Merchant');
const Order = require('./models/Order');
const Message = require('./models/Message');
const Deal = require('./models/Deal');
const merchantRoutes = require('./routes/merchantRoutes');
const orderRoutes = require('./routes/orderRoutes');
const { sendPushToUser, sendPushToMany } = require('./services/fcmService');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const server = http.createServer(app);

const io = new Server(server, { cors: { origin: "*", methods: ["GET", "POST", "PATCH", "DELETE"] } });

const JWT_SECRET = "RifDELIVERYSecretKey123!@";
let db_messages = {};

// Connect to local Mongo Engine instance
mongoose.connect('mongodb://127.0.0.1:27017/rif_delivery')
    .then(() => console.log("💾 Persistent Database Subsystem Online."))
    .catch(err => console.error("❌ DB Boot Failure:", err));

// ==========================================
// OPTIMIZED REAL-TIME WEBSOCKET EMITTER
// Includes alertType meta-property for audio-visual sync
// alertType: 'NEW_ORDER' for fresh instances, 'STATUS_CHANGE' for transaction state shifts
// ==========================================
let lastAlertType = null;

async function notifierChangement(alertType) {
    // Track the alert type for audio-visual synchronization
    if (alertType) {
        lastAlertType = alertType;
    }

    setImmediate(async () => {
        try {
            const users = await User.find().select('-password').lean();
            const merchants = await Merchant.find().lean();

            let orders = [];
            try {
                orders = await Order.find()
                    .populate('client_id merchant_id livreur_id')
                    .limit(50)
                    .lean();
            } catch (populateError) {
                console.error("⚠️ Population failed, falling back to raw orders:", populateError.message);
                orders = await Order.find().limit(50).lean();
            }

            // Include active deals in the broadcast
            let deals = [];
            try {
                deals = await Deal.find({
                    isActive: true,
                    expiresAt: { $gt: new Date() },
                }).sort({ createdAt: -1 }).limit(20).lean();
            } catch (dealError) {
                console.error("⚠️ Failed to fetch deals:", dealError.message);
            }

            // Build the state update payload with alertType for audio-visual sync
            const payload = {
                users,
                orders,
                merchants,
                messages: db_messages,
                deals,
            };

            // Attach alertType meta-property if one is active
            if (lastAlertType) {
                payload.alertType = lastAlertType;
                // Reset after broadcast so it's a one-shot event
                lastAlertType = null;
            }

            // State push removed - we use targeted updates per task requirements
        } catch (err) {
            console.error("❌ Failed to broadcast database state update:", err.message);
        }
    });
}

// ── SOCKET AUTH MIDDLEWARE ───────────────────────────────
// Allow unauthenticated connections for the chat component
// which creates its own socket without auth token.
// Authenticated sockets get room-based targeting.
io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
        // Allow unauthenticated connections (chat component)
        socket.user = null;
        return next();
    }
    try {
        socket.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch {
        // Invalid token - still allow connection but without auth
        socket.user = null;
        next();
    }
});

io.on('connection', async (socket) => {
    console.log('📱 Live WebSocket Client Linked.');

    // ── ROOM JOINING ──────────────────────────────────────
    if (socket.user && socket.user.userId) {
        socket.join(`client_${socket.user.userId}`);
        if (socket.user.role === 'MERCHANT') socket.join(`merchant_${socket.user.userId}`);
        if (socket.user.role === 'DRIVER' || socket.user.role === 'LIVREUR') socket.join('drivers');
        console.log(`🔐 Socket ${socket.id} joined rooms: client_${socket.user.userId}${socket.user.role === 'MERCHANT' ? `, merchant_${socket.user.userId}` : ''}${socket.user.role === 'DRIVER' || socket.user.role === 'LIVREUR' ? ', drivers' : ''}`);
    }

    // ── INITIAL STATE PUSH ────────────────────────────────
    // Push full database state to newly connected clients
    // so they don't have to wait for the next notifierChangement broadcast.
    try {
        const users = await User.find().select('-password').lean();
        const merchants = await Merchant.find().lean();
        let orders = [];
        try {
            orders = await Order.find()
                .populate('client_id merchant_id livreur_id')
                .limit(50)
                .lean();
        } catch (populateError) {
            orders = await Order.find().limit(50).lean();
        }
        let deals = [];
        try {
            deals = await Deal.find({
                isActive: true,
                expiresAt: { $gt: new Date() },
            }).sort({ createdAt: -1 }).limit(20).lean();
        } catch (dealError) { }

        socket.emit('stateUpdate', {
            users,
            orders,
            merchants,
            messages: db_messages,
            deals,
        });
        console.log(`📡 Pushed initial state to new client ${socket.id}`);
    } catch (err) {
        console.error("❌ Failed to push initial state:", err.message);
    }

    // Handle chat messages with separate rooms for client and merchant conversations
    // Messages are persisted to MongoDB for permanent history
    socket.on('sendMessage', async (data) => {
        const { orderId, sender, text, room, senderName, senderRole, recipientId } = data;

        // room is the chat room identifier (e.g., "orderId-client" or "orderId-merchant")
        const chatRoom = room || orderId;

        if (!chatRoom || !sender || !text) return;

        // ── TRI-PARTY CHAT ACCESS GATEKEEPER ──────────────
        // Rule: Chat is locked for ALL parties unless the order status is
        // actively in-progress (driver assigned and order is being processed).
        // This blocks client↔driver, merchant↔driver, and client↔merchant chats
        // until a courier is actively assigned and in transit.
        // Allowed statuses: WAITING_FOR_MERCHANT (driver claimed), PREPARING,
        // READY_FOR_PICKUP, IN_DELIVERY. DELIVERED and CANCELLED are read-only.
        const extractedOrderId = orderId || chatRoom.split('-')[0];
        let order = null;

        try {
            order = await Order.findById(extractedOrderId).lean();
            if (order) {
                const chatAllowed = [
                    'WAITING_FOR_MERCHANT',
                    'PREPARING',
                    'READY_FOR_PICKUP',
                    'IN_DELIVERY'
                ].includes(order.status);

                if (!chatAllowed) {
                    // Block the message — chat restricted until driver is assigned and en route
                    socket.emit('chatError', {
                        room: chatRoom,
                        error: "Chat channel restricted until courier assignment is active."
                    });
                    console.log(`🚫 Chat blocked for ${chatRoom}: order ${extractedOrderId} status is "${order.status}"`);
                    return;
                }
            }
        } catch (gateErr) {
            console.error("❌ Chat gatekeeper lookup error:", gateErr.message);
            // Allow message through on error to avoid blocking legitimate chats
        }

        // Persist to MongoDB
        try {
            const messageDoc = new Message({
                orderId: extractedOrderId,
                senderId: sender,
                senderRole: senderRole || 'CLIENT',
                recipientId: recipientId || 'unknown',
                text,
                timestamp: new Date(),
                room: chatRoom,
            });
            await messageDoc.save();

            const newMessage = {
                sender,
                text,
                timestamp: Date.now(),
                senderRole: senderRole || 'CLIENT',
                recipientId: recipientId || 'unknown',
                senderName: senderName || sender,
                _clientId: data.message?._clientId || data._clientId || null,
            };

            // Also keep in-memory for backward compatibility
            if (!db_messages[chatRoom]) db_messages[chatRoom] = [];
            db_messages[chatRoom].push(newMessage);

            console.log(`💬 [${senderRole}] ${sender} -> ${recipientId || '?'} in "${chatRoom}": "${text.substring(0, 30)}..."`);

            // Emit the new message event to targeted rooms instead of global
            if (order && order.client_id) {
                io.to(`client_${order.client_id.toString()}`).emit('newMessage', {
                    room: chatRoom,
                    message: newMessage
                });
            }
            if (order && order.merchant_id) {
                const merchant = await Merchant.findById(order.merchant_id).lean();
                if (merchant && merchant.user_id) {
                    io.to(`merchant_${merchant.user_id.toString()}`).emit('newMessage', {
                        room: chatRoom,
                        message: newMessage
                    });
                }
            }
            if (order && order.livreur_id) {
                io.to(`client_${order.livreur_id.toString()}`).emit('newMessage', {
                    room: chatRoom,
                    message: newMessage
                });
            }
            // Also emit to the chat room itself (for any sockets that explicitly joined it)
            io.to(chatRoom).emit('newMessage', { room: chatRoom, message: newMessage });

            // ── FCM: Push to recipient when they may be offline ──
            try {
                let recipientFcmToken = null;
                if (recipientId && recipientId !== 'unknown') {
                    const recipientUser = await User.findById(recipientId).select('fcmToken').lean();
                    recipientFcmToken = recipientUser?.fcmToken || null;
                }
                if (recipientFcmToken) {
                    await sendPushToUser(recipientFcmToken, {
                        title: senderName || 'رسالة جديدة',
                        body: text.length > 80 ? text.substring(0, 80) + '...' : text,
                        channelId: 'chat',
                        data: {
                            orderId: extractedOrderId,
                            screen: 'chat',
                            room: chatRoom,
                        },
                    });
                }
            } catch (fcmErr) {
                console.error('FCM push error (chat message):', fcmErr.message);
            }
        } catch (err) {
            console.error("❌ Failed to persist message:", err.message);
        }
    });

    // Handle fetching messages for a room from MongoDB
    socket.on('getMessages', async (data) => {
        const { room } = data;
        if (!room) return;

        try {
            const messages = await Message.find({ room })
                .sort({ timestamp: 1 })
                .limit(100)
                .lean();

            const formattedMessages = messages.map(m => ({
                sender: m.senderId,
                text: m.text,
                timestamp: new Date(m.timestamp).getTime(),
                senderRole: m.senderRole,
                recipientId: m.recipientId,
            }));

            socket.emit('stateUpdate', {
                messages: { [room]: formattedMessages }
            });
        } catch (err) {
            console.error("❌ Failed to fetch messages:", err.message);
        }
    });
});

// Helper to reliably sanitize and extract the core digits of Moroccan numbers
const cleanAndExtractPhone = (phone) => {
    if (!phone) return "";
    let clean = phone.trim().replace(/\s+/g, "");
    if (clean.startsWith("+212")) {
        clean = clean.substring(4);
    }
    if (clean.startsWith("0")) {
        clean = clean.substring(1);
    }
    return clean;
};

const getMerchantUserId = async (merchantId) => {
    if (!merchantId) return null;
    const merchant = await Merchant.findById(merchantId).select('user_id').lean();
    return merchant?.user_id?.toString() || null;
};

const buildLiquidationDeals = (order, merchant, discountPct) => {
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    return (order.items || []).map((item) => {
        const originalPrice = Number(item.price || 0);
        return {
            originalOrderId: order._id,
            merchantId: merchant._id,
            merchantName: merchant.name,
            merchantImage: merchant.image || null,
            merchantNeighborhood: merchant.neighborhood || '',
            productName: item.productName || 'Deal Item',
            originalPrice,
            discountPercentage: discountPct,
            dealPrice: Math.max(0, Math.round(originalPrice * (1 - discountPct / 100))),
            quantity: item.quantity || 1,
            quantityClaimed: 0,
            excludedClientIds: order.client_id ? [order.client_id] : [],
            failedClientId: order.client_id || null,
            isActive: true,
            expiresAt,
        };
    });
};

const emitLiquidationRequired = async (io, order) => {
    if (!io || !order) return;

    const payload = {
        orderId: order._id.toString(),
        status: order.status,
        pendingLiquidation: true,
        alertType: 'LIQUIDATION_REQUIRED',
        order: order.toObject ? order.toObject() : order,
    };

    const merchantUserId = await getMerchantUserId(order.merchant_id);
    if (merchantUserId) {
        io.to(`merchant_${merchantUserId}`).emit('liquidationRequired', payload);
        io.to(`merchant_${merchantUserId}`).emit('statusUpdate', payload);
    }

    if (order.client_id) {
        io.to(`client_${order.client_id.toString()}`).emit('statusUpdate', {
            orderId: order._id.toString(),
            status: order.status,
        });
    }

    if (order.livreur_id) {
        io.to(`client_${order.livreur_id.toString()}`).emit('statusUpdate', {
            orderId: order._id.toString(),
            status: order.status,
        });
    }

    io.emit('orderLiquidationPending', payload);
};

const isTransactionUnsupportedError = (err) => {
    const message = err?.message || '';
    return message.includes('Transaction numbers are only allowed')
        || message.includes('replica set')
        || message.includes('Transaction API error');
};

const notifyFailedByClient = async (req, order) => {
    const io = req.app.get('io');
    await emitLiquidationRequired(io, order);

    try {
        const merchantUserId = await getMerchantUserId(order.merchant_id);
        const merchantUser = merchantUserId
            ? await User.findById(merchantUserId).select('fcmToken').lean()
            : null;

        if (merchantUser?.fcmToken) {
            await sendPushToUser(merchantUser.fcmToken, {
                title: 'Liquidation approval needed',
                body: `Order #${order._id.toString().slice(-6)} failed. Open the re-approval modal to set a discount.`,
                channelId: 'status-update',
                data: {
                    orderId: order._id.toString(),
                    status: 'CANCELLED',
                    pendingLiquidation: 'true',
                    screen: 'liquidation-approval',
                },
            });
        }

        const clientUser = order.client_id
            ? await User.findById(order.client_id).select('fcmToken').lean()
            : null;
        if (clientUser?.fcmToken) {
            await sendPushToUser(clientUser.fcmToken, {
                title: 'Order cancelled',
                body: 'The delivery was cancelled because the driver could not reach you.',
                channelId: 'status-update',
                data: { orderId: order._id.toString(), status: 'CANCELLED' },
            });
        }
    } catch (fcmErr) {
        console.error('FCM push error (failed-by-client):', fcmErr.message);
    }
};

const approveLiquidationResponsePayload = async (req, order, createdDeals, discountPct) => {
    const io = req.app.get('io');
    const payload = {
        orderId: order._id.toString(),
        status: order.status,
        pendingLiquidation: false,
        liquidationApproved: true,
        liquidationPercentage: discountPct,
        deals: createdDeals.map((deal) => deal.toObject ? deal.toObject() : deal),
    };

    if (io) {
        const merchantUserId = await getMerchantUserId(order.merchant_id);
        if (merchantUserId) io.to(`merchant_${merchantUserId}`).emit('statusUpdate', payload);
        if (order.client_id) io.to(`client_${order.client_id.toString()}`).emit('statusUpdate', payload);
        if (order.livreur_id) io.to(`client_${order.livreur_id.toString()}`).emit('statusUpdate', payload);
        io.emit('liquidationApproved', payload);
        io.emit('dealsUpdated', { deals: payload.deals });
    }

    return payload;
};

const handleFailedByClientWithoutTransaction = async (req, res) => {
    const { orderId } = req.params;
    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ error: "Order not found." });

    if (!['READY_FOR_PICKUP', 'IN_DELIVERY'].includes(order.status)) {
        return res.status(400).json({ error: "Order must be in active delivery state." });
    }

    if (order.client_id) {
        const userUpdate = await User.updateOne(
            { _id: order.client_id },
            [
                {
                    $set: {
                        failedOrdersCount: { $add: [{ $ifNull: ['$failedOrdersCount', 0] }, 1] },
                        score_fiabilite: {
                            $max: [0, { $subtract: [{ $ifNull: ['$score_fiabilite', 100] }, 25] }]
                        }
                    }
                }
            ]
        );

        if (userUpdate.matchedCount !== 1) {
            return res.status(500).json({ error: "Client user document not found for penalty update." });
        }
    }

    order.status = 'CANCELLED';
    order.markedAsFailedByClient = true;
    order.pendingLiquidation = true;
    order.liquidationApproved = false;
    order.liquidationPercentage = 0;
    order.cancellationReason = 'Client unreachable / failed delivery';
    order.commentaire_refus = 'Client unreachable / failed delivery';
    order.date_refus = new Date();
    order.cancelledAt = new Date();
    await order.save();

    await notifyFailedByClient(req, order);

    return res.json({
        success: true,
        message: "Order cancelled and marked as pending liquidation approval.",
        order,
        liquidationCreated: false,
        dealsCreated: 0,
    });
};

const handleApproveLiquidationWithoutTransaction = async (req, res) => {
    const { orderId } = req.params;
    const discountPct = Number(req.body.discountPercentage);

    if (!Number.isFinite(discountPct) || discountPct < 1 || discountPct > 99) {
        return res.status(400).json({ error: "discountPercentage must be a number between 1 and 99." });
    }

    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ error: "Order not found." });
    if (!order.pendingLiquidation) {
        return res.status(400).json({ error: "Order is not pending liquidation." });
    }

    const merchant = await Merchant.findById(order.merchant_id);
    if (!merchant) return res.status(404).json({ error: "Merchant not found." });

    const dealDocs = buildLiquidationDeals(order, merchant, discountPct);
    if (dealDocs.length === 0) {
        return res.status(400).json({ error: "Cannot approve liquidation for an order with no items." });
    }

    const createdDeals = await Deal.insertMany(dealDocs, { ordered: true });
    try {
        order.pendingLiquidation = false;
        order.liquidationApproved = true;
        order.liquidationPercentage = discountPct;
        await order.save();
    } catch (err) {
        await Deal.deleteMany({ _id: { $in: createdDeals.map((deal) => deal._id) } }).catch(() => {});
        throw err;
    }

    const payload = await approveLiquidationResponsePayload(req, order, createdDeals, discountPct);
    return res.json({
        success: true,
        message: "Deals cloned successfully under Super Deal system.",
        order,
        dealsCreated: createdDeals.length,
        deals: payload.deals,
    });
};


app.set('notifierChangement', notifierChangement);
app.set('io', io);

// ==========================================
// REGISTRATION & AUTHENTICATION CONTROLLER
// ==========================================
app.post('/api/register', async (req, res) => {
    try {
        console.log("📥 Registration Hit:", req.body);
        const { firstName, lastName, nom, password, role, email, profilePhoto } = req.body;

        if (!nom || !password) {
            return res.status(400).json({ error: "Phone number (nom) and password are required fields." });
        }

        const coreNumber = cleanAndExtractPhone(nom);

        // Search variations to prevent database duplication anomalies
        const duplicate = await User.findOne({
            $or: [
                { nom: nom },
                { nom: `+212${coreNumber}` },
                { nom: `0${coreNumber}` }
            ]
        });

        if (duplicate) {
            return res.status(400).json({ error: "This mobile phone number is already registered." });
        }

        const generateOtp = Math.floor(100000 + Math.random() * 900000).toString();

        const newUser = new User({
            firstName: firstName || "User",
            lastName: lastName || "Member",
            nom: nom.trim(),
            password: password,
            role: role || 'CLIENT',
            email: email || null,
            profilePhoto: profilePhoto || null,
            whatsappVerificationCode: generateOtp,
            isWhatsAppVerified: true,
            // Initialize order counters
            successfulOrdersCount: 0,
            failedOrdersCount: 0,
        });

        await newUser.save();
        console.log(`✨ User Saved! Role: ${newUser.role} | Target: ${newUser.nom}`);

        const token = jwt.sign({ userId: newUser._id, role: newUser.role }, JWT_SECRET, { expiresIn: '7d' });

        // Trigger real-time synchronization out to listening desktop/admin environments
        notifierChangement();

        return res.status(201).json({
            success: true,
            user: {
                id: newUser._id,
                nom: newUser.nom,
                firstName: newUser.firstName,
                lastName: newUser.lastName,
                role: newUser.role,
                profilePhoto: newUser.profilePhoto || null,
                score_fiabilite: newUser.score_fiabilite ?? 100,
                successfulOrdersCount: newUser.successfulOrdersCount ?? 0,
                failedOrdersCount: newUser.failedOrdersCount ?? 0,
                defaultLocation: newUser.defaultLocation || { address: "Al Hoceima, Center", latitude: 35.2443, longitude: -3.9312 },
                savedAddresses: newUser.savedAddresses || []
            },
            token
        });
    } catch (err) {
        console.error("❌ Registration Error:", err);
        return res.status(500).json({ error: err.message });
    }
});

app.post('/api/login', async (req, res) => {
    try {
        console.log("📥 Login Request received for:", req.body.nom);
        const { nom, password } = req.body;

        if (!nom || !password) {
            return res.status(400).json({ error: "Missing identity phone or password credentials." });
        }

        const coreNumber = cleanAndExtractPhone(nom);
        const user = await User.findOne({
            $or: [
                { nom: nom },
                { nom: `+212${coreNumber}` },
                { nom: `0${coreNumber}` }
            ]
        });

        if (!user || user.password !== password) {
            return res.status(401).json({ error: "Invalid phone number or password credentials." });
        }

        const token = jwt.sign({ userId: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

        return res.status(200).json({
            success: true,
            user: {
                id: user._id,
                nom: user.nom,
                firstName: user.firstName,
                lastName: user.lastName,
                role: user.role,
                profilePhoto: user.profilePhoto || null,
                score_fiabilite: user.score_fiabilite ?? 100,
                successfulOrdersCount: user.successfulOrdersCount ?? 0,
                failedOrdersCount: user.failedOrdersCount ?? 0,
                defaultLocation: user.defaultLocation || { address: "Al Hoceima, Center", latitude: 35.2443, longitude: -3.9312 },
                savedAddresses: user.savedAddresses || []
            },
            token
        });
    } catch (err) {
        console.error("❌ Login Error:", err);
        return res.status(500).json({ error: err.message });
    }
});

app.post('/api/register/verify-whatsapp', async (req, res) => {
    try {
        const { nom, code } = req.body;
        const user = await User.findOne({ nom });

        if (!user || user.whatsappVerificationCode !== code) {
            return res.status(400).json({ error: "Invalid verification code tokens." });
        }

        user.isWhatsAppVerified = true;
        user.whatsappVerificationCode = null;
        await user.save();

        notifierChangement();
        return res.status(200).json({ success: true, message: "WhatsApp channel verified. Account activated." });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// TRUST SCORE & DEALS LIFE LIFECYCLE ROUTING
// ==========================================
app.patch('/api/users/:id/decrease-trust', async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ error: "User not found" });
        user.score_fiabilite = Math.max(0, user.score_fiabilite - 25);
        await user.save();
        notifierChangement();
        return res.json({ success: true, score_fiabilite: user.score_fiabilite });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

app.post('/api/merchants/:storeId/relist-deal', async (req, res) => {
    try {
        const { name, price, description, nameAr } = req.body;
        const store = await Merchant.findById(req.params.storeId);
        if (!store) return res.status(404).json({ error: "Store not found" });
        const discountedPrice = Math.round(price * 0.4); // 60% off
        const newProduct = {
            name: `${name} (60% Off Deal)`,
            nameAr: nameAr ? `${nameAr} (خصم 60%)` : "",
            price: discountedPrice,
            oldPrice: price,
            discountPercentage: 60,
            description: description || "Returned order item.",
            isAvailable: true,
            tags: ['deal']
        };
        store.menu.push(newProduct);
        await store.save();
        notifierChangement();
        return res.json({ success: true, product: store.menu[store.menu.length - 1] });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 🚩 FAILED BY CLIENT DEALS ENGINE
// Driver triggers this when customer is unreachable
// Pipeline: Cancel order → Increment failedOrdersCount → Decrement score_fiabilite
//           → Clone items into SuperDeals collection (2h TTL) → Exclude original client
// ==========================================
// Authoritative failed-delivery flow.
// This route intentionally does not create Deal documents; merchant approval does that.
app.post('/api/orders/:orderId/failed-by-client', async (req, res) => {
    let session = null;

    try {
        const { orderId } = req.params;
        session = await mongoose.startSession();
        session.startTransaction();

        const order = await Order.findById(orderId).session(session);
        if (!order) {
            await session.abortTransaction();
            session.endSession();
            session = null;
            return res.status(404).json({ error: "Order not found." });
        }

        if (!['READY_FOR_PICKUP', 'IN_DELIVERY'].includes(order.status)) {
            await session.abortTransaction();
            session.endSession();
            session = null;
            return res.status(400).json({ error: "Order must be in active delivery state." });
        }

        if (order.client_id) {
            const userUpdate = await User.updateOne(
                { _id: order.client_id },
                [
                    {
                        $set: {
                            failedOrdersCount: { $add: [{ $ifNull: ['$failedOrdersCount', 0] }, 1] },
                            score_fiabilite: {
                                $max: [0, { $subtract: [{ $ifNull: ['$score_fiabilite', 100] }, 25] }]
                            }
                        }
                    }
                ],
                { session }
            );

            if (userUpdate.matchedCount !== 1) {
                throw new Error('Client user document not found for penalty update.');
            }
        }

        order.status = 'CANCELLED';
        order.markedAsFailedByClient = true;
        order.pendingLiquidation = true;
        order.liquidationApproved = false;
        order.liquidationPercentage = 0;
        order.cancellationReason = 'Client unreachable / failed delivery';
        order.commentaire_refus = 'Client unreachable / failed delivery';
        order.date_refus = new Date();
        order.cancelledAt = new Date();
        await order.save({ session });

        await session.commitTransaction();
        session.endSession();
        session = null;

        const io = req.app.get('io');
        await emitLiquidationRequired(io, order);

        try {
            const merchantUserId = await getMerchantUserId(order.merchant_id);
            const merchantUser = merchantUserId
                ? await User.findById(merchantUserId).select('fcmToken').lean()
                : null;

            if (merchantUser?.fcmToken) {
                await sendPushToUser(merchantUser.fcmToken, {
                    title: 'Liquidation approval needed',
                    body: `Order #${order._id.toString().slice(-6)} failed. Open the re-approval modal to set a discount.`,
                    channelId: 'status-update',
                    data: {
                        orderId: order._id.toString(),
                        status: 'CANCELLED',
                        pendingLiquidation: 'true',
                        screen: 'liquidation-approval',
                    },
                });
            }

            const clientUser = order.client_id
                ? await User.findById(order.client_id).select('fcmToken').lean()
                : null;
            if (clientUser?.fcmToken) {
                await sendPushToUser(clientUser.fcmToken, {
                    title: 'Order cancelled',
                    body: 'The delivery was cancelled because the driver could not reach you.',
                    channelId: 'status-update',
                    data: { orderId: order._id.toString(), status: 'CANCELLED' },
                });
            }
        } catch (fcmErr) {
            console.error('FCM push error (failed-by-client):', fcmErr.message);
        }

        return res.json({
            success: true,
            message: "Order cancelled and marked as pending liquidation approval.",
            order,
            liquidationCreated: false,
            dealsCreated: 0,
        });
    } catch (err) {
        if (session) {
            await session.abortTransaction().catch(() => {});
            session.endSession();
        }
        if (isTransactionUnsupportedError(err)) {
            return handleFailedByClientWithoutTransaction(req, res);
        }
        console.error("Failed by client processing error:", err.message);
        return res.status(500).json({ error: err.message });
    }
});

app.post('/api/orders/:orderId/failed-by-client-legacy-disabled', async (req, res) => {
    return res.status(410).json({ error: "Legacy failed-by-client route is disabled." });

    try {
        const { orderId } = req.params;
        const order = await Order.findById(orderId);
        if (!order) return res.status(404).json({ error: "Order not found." });

        // Only allow on active delivery statuses
        if (!['READY_FOR_PICKUP', 'IN_DELIVERY'].includes(order.status)) {
            return res.status(400).json({ error: "Order must be in active delivery state." });
        }

        // 1. Mark order as failed by client with full cancellation metadata and pending liquidation
        order.status = 'CANCELLED';
        order.markedAsFailedByClient = true;
        order.pendingLiquidation = true;
        order.cancellationReason = 'Client unreachable / failed delivery';
        order.commentaire_refus = 'Client unreachable / failed delivery';
        order.date_refus = new Date();
        await order.save();

        // 2. ACCOUNTABILITY MATRIX: Increment failedOrdersCount + Decrement score_fiabilite
        if (order.client_id) {
            const userToUpdate = await User.findById(order.client_id);
            if (userToUpdate) {
                userToUpdate.failedOrdersCount = (userToUpdate.failedOrdersCount || 0) + 1;
                userToUpdate.score_fiabilite = Math.max(0, (userToUpdate.score_fiabilite ?? 100) - 25);
                await userToUpdate.save();
            }
        }

        // ── TARGETED SOCKET EMITS ────────────────────────
        const io = req.app.get('io');
        if (io) {
            if (order.client_id) {
                io.to(`client_${order.client_id.toString()}`).emit('statusUpdate', {
                    orderId: order._id.toString(),
                    status: 'CANCELLED'
                });
            }
            if (order.livreur_id) {
                io.to(`client_${order.livreur_id.toString()}`).emit('statusUpdate', {
                    orderId: order._id.toString(),
                    status: 'CANCELLED'
                });
            }
            if (order.merchant_id) {
                const merchantDocObj = await Merchant.findById(order.merchant_id).lean();
                if (merchantDocObj && merchantDocObj.user_id) {
                    io.to(`merchant_${merchantDocObj.user_id.toString()}`).emit('statusUpdate', {
                        orderId: order._id.toString(),
                        status: 'CANCELLED'
                    });
                }
            }
        }

        // ── FCM: Notify merchant and client about failed delivery ──
        try {
            const merchantDocObj = await Merchant.findById(order.merchant_id).lean();
            if (merchantDocObj?.user_id) {
                const merchantUser = await User.findById(merchantDocObj.user_id).select('fcmToken').lean();
                if (merchantUser?.fcmToken) {
                    await sendPushToUser(merchantUser.fcmToken, {
                        title: 'فشل التوصيل 🚩',
                        body: `الطلب #${order._id.toString().slice(-6)} — العميل لم يُرد، تم الإلغاء`,
                        channelId: 'status-update',
                        data: { orderId: order._id.toString() },
                    });
                }
            }
            if (order.client_id) {
                const clientUser = await User.findById(order.client_id).select('fcmToken').lean();
                if (clientUser?.fcmToken) {
                    await sendPushToUser(clientUser.fcmToken, {
                        title: 'تم إلغاء الطلب ❌',
                        body: 'تم إلغاء طلبك بسبب عدم القدرة على الوصول إليك',
                        channelId: 'status-update',
                        data: { orderId: order._id.toString(), status: 'CANCELLED' }
                    });
                }
            }
        } catch (fcmErr) {
            console.error('FCM push error (failed-by-client):', fcmErr.message);
        }

        return res.json({
            success: true,
            message: "Order cancelled and marked as failed by client.",
            order,
            liquidationCreated: false,
            dealsCreated: 0
        });
    } catch (err) {
        console.error("❌ Failed by client processing error:", err.message);
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ⚡ SUPER DEAL APPROVAL FLOW (MERCHANT)
// ==========================================
// Authoritative merchant approval flow.
// Creates public Deal documents first and only clears pendingLiquidation in the same transaction.
app.post('/api/orders/:orderId/approve-liquidation', async (req, res) => {
    let session = null;

    try {
        const { orderId } = req.params;
        const discountPct = Number(req.body.discountPercentage);

        if (!Number.isFinite(discountPct) || discountPct < 1 || discountPct > 99) {
            return res.status(400).json({ error: "discountPercentage must be a number between 1 and 99." });
        }

        session = await mongoose.startSession();
        session.startTransaction();

        const order = await Order.findById(orderId).session(session);
        if (!order) {
            await session.abortTransaction();
            session.endSession();
            session = null;
            return res.status(404).json({ error: "Order not found." });
        }

        if (!order.pendingLiquidation) {
            await session.abortTransaction();
            session.endSession();
            session = null;
            return res.status(400).json({ error: "Order is not pending liquidation." });
        }

        const merchant = await Merchant.findById(order.merchant_id).session(session);
        if (!merchant) {
            await session.abortTransaction();
            session.endSession();
            session = null;
            return res.status(404).json({ error: "Merchant not found." });
        }

        const dealDocs = buildLiquidationDeals(order, merchant, discountPct);
        if (dealDocs.length === 0) {
            throw new Error('Cannot approve liquidation for an order with no items.');
        }

        const createdDeals = await Deal.insertMany(dealDocs, { session, ordered: true });

        order.pendingLiquidation = false;
        order.liquidationApproved = true;
        order.liquidationPercentage = discountPct;
        await order.save({ session });

        await session.commitTransaction();
        session.endSession();
        session = null;

        const io = req.app.get('io');
        const payload = {
            orderId: order._id.toString(),
            status: order.status,
            pendingLiquidation: false,
            liquidationApproved: true,
            liquidationPercentage: discountPct,
            deals: createdDeals.map((deal) => deal.toObject ? deal.toObject() : deal),
        };

        if (io) {
            const merchantUserId = await getMerchantUserId(order.merchant_id);
            if (merchantUserId) io.to(`merchant_${merchantUserId}`).emit('statusUpdate', payload);
            if (order.client_id) io.to(`client_${order.client_id.toString()}`).emit('statusUpdate', payload);
            if (order.livreur_id) io.to(`client_${order.livreur_id.toString()}`).emit('statusUpdate', payload);
            io.emit('liquidationApproved', payload);
            io.emit('dealsUpdated', { deals: payload.deals });
        }

        return res.json({
            success: true,
            message: "Deals cloned successfully under Super Deal system.",
            order,
            dealsCreated: createdDeals.length,
            deals: payload.deals,
        });
    } catch (err) {
        if (session) {
            await session.abortTransaction().catch(() => {});
            session.endSession();
        }
        if (isTransactionUnsupportedError(err)) {
            return handleApproveLiquidationWithoutTransaction(req, res);
        }
        console.error("Liquidation approval error:", err.message);
        return res.status(500).json({ error: err.message });
    }
});

app.post('/api/orders/:orderId/approve-liquidation-legacy-disabled', async (req, res) => {
    return res.status(410).json({ error: "Legacy approve-liquidation route is disabled." });

    try {
        const { orderId } = req.params;
        const { discountPercentage } = req.body;

        const discountPct = Number(discountPercentage) || 60;
        const order = await Order.findById(orderId);
        if (!order) return res.status(404).json({ error: "Order not found." });

        if (!order.pendingLiquidation) {
            return res.status(400).json({ error: "Order is not pending liquidation." });
        }

        const merchant = await Merchant.findById(order.merchant_id);
        if (!merchant) return res.status(404).json({ error: "Merchant not found." });

        let dealsCreated = 0;
        if (order.items?.length > 0) {
            // Clone every item from the failed order into a dedicated Deal document
            for (const item of order.items) {
                const originalPrice = item.price || 0;
                const dealPrice = Math.round(originalPrice * (1 - discountPct / 100));

                const deal = new Deal({
                    originalOrderId: order._id,
                    merchantId: merchant._id,
                    merchantName: merchant.name,
                    merchantImage: merchant.image || null,
                    merchantNeighborhood: merchant.neighborhood || '',
                    productName: item.productName || 'Deal Item',
                    originalPrice,
                    discountPercentage: discountPct,
                    dealPrice,
                    quantity: item.quantity || 1,
                    quantityClaimed: 0,
                    excludedClientIds: order.client_id ? [order.client_id] : [],
                    failedClientId: order.client_id || null,
                    isActive: true,
                    expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2-hour TTL
                });

                await deal.save();
                dealsCreated++;
            }
        }

        order.pendingLiquidation = false;
        order.liquidationApproved = true;
        order.liquidationPercentage = discountPct;
        await order.save();

        // Socket broadcast update
        const io = req.app.get('io');
        if (io) {
            // Notify merchant and client
            if (order.client_id) {
                io.to(`client_${order.client_id.toString()}`).emit('statusUpdate', {
                    orderId: order._id.toString(),
                    status: order.status
                });
            }
            const merchantDoc = await Merchant.findById(order.merchant_id).lean();
            if (merchantDoc && merchantDoc.user_id) {
                io.to(`merchant_${merchantDoc.user_id.toString()}`).emit('statusUpdate', {
                    orderId: order._id.toString(),
                    status: order.status
                });
            }
        }

        return res.json({
            success: true,
            message: "Deals cloned successfully under Super Deal system.",
            order,
            dealsCreated
        });
    } catch (err) {
        console.error("❌ Liquidation approval error:", err.message);
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 📍 GET USER SAVED ADDRESSES
// ==========================================
app.get('/api/users/:userId/addresses', async (req, res) => {
    try {
        const user = await User.findById(req.params.userId).select('savedAddresses defaultLocation');
        if (!user) return res.status(404).json({ error: "User not found." });
        return res.json({
            savedAddresses: user.savedAddresses || [],
            defaultLocation: user.defaultLocation
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 📍 ADD USER SAVED ADDRESS
// ==========================================
app.post('/api/users/:userId/addresses', async (req, res) => {
    try {
        const { userId } = req.params;
        const { label, text, latitude, longitude } = req.body;

        if (!text || latitude === undefined || longitude === undefined) {
            return res.status(400).json({ error: "Address text, latitude, and longitude are required." });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ error: "User not found." });

        if (!user.savedAddresses) user.savedAddresses = [];

        user.savedAddresses.push({
            label: label || "Home",
            text,
            latitude,
            longitude
        });

        // Also update default location
        user.defaultLocation = { address: text, latitude, longitude };

        await user.save();
        notifierChangement();

        return res.json({
            success: true,
            savedAddresses: user.savedAddresses,
            defaultLocation: user.defaultLocation
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 👤 GET FULL USER PROFILE (for state hydration)
// Includes order metrics: successfulOrdersCount, failedOrdersCount
// ==========================================
app.patch('/api/users/:userId/profile', async (req, res) => {
    try {
        const { incrementSuccessfulOrders } = req.body;
        const update = {};
        if (incrementSuccessfulOrders) {
            update.$inc = { successfulOrdersCount: 1 };
        }
        
        const user = await User.findByIdAndUpdate(req.params.userId, update, { new: true }).select('-password');
        if (!user) return res.status(404).json({ error: "User not found." });
        
        return res.json({
            id: user._id,
            successfulOrdersCount: user.successfulOrdersCount,
            score_fiabilite: user.score_fiabilite
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

app.get('/api/users/:userId/profile', async (req, res) => {
    try {
        const user = await User.findById(req.params.userId).select('-password');
        if (!user) return res.status(404).json({ error: "User not found." });
        return res.json({
            id: user._id,
            nom: user.nom,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
            profilePhoto: user.profilePhoto || null,
            score_fiabilite: user.score_fiabilite ?? 100,
            successfulOrdersCount: user.successfulOrdersCount ?? 0,
            failedOrdersCount: user.failedOrdersCount ?? 0,
            defaultLocation: user.defaultLocation || { address: "Al Hoceima, Center", latitude: 35.2443, longitude: -3.9312 },
            savedAddresses: user.savedAddresses || []
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 📢 GET ACTIVE ADS BANNER
// ==========================================
app.get('/api/ads/active', async (req, res) => {
    try {
        // Return merchants that have active promotions or high ratings as "ads"
        const merchants = await Merchant.find({ 'menu.isAvailable': true })
            .select('name image rating deliveryTime category neighborhood')
            .limit(10)
            .lean();

        const ads = merchants.map(m => ({
            id: m._id,
            merchantId: m._id,
            title: `Discover ${m.name}`,
            subtitle: `${m.category || 'Kitchen'} • ${m.neighborhood || 'Al Hoceima Center'}`,
            image: m.image ? `/uploads/${m.image}` : null,
            rating: m.rating || 4.5,
            deliveryTime: m.deliveryTime || '25-35 min',
            cta: 'Order Now'
        }));

        return res.json({ ads });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// ⚡ GET FAILED-BY-CLIENT LIQUIDATION DEALS
// Queries the dedicated Deal collection
// Excludes the requesting client's own failed orders via failedClientId
// ==========================================
app.get('/api/orders/failed-deals', async (req, res) => {
    try {
        const { excludeClientId } = req.query;

        // Build query: only active deals that haven't expired
        const query = {
            isActive: true,
            expiresAt: { $gt: new Date() },
        };

        // Exclude deals where the requesting client is the failedClientId
        if (excludeClientId) {
            query.failedClientId = { $ne: new mongoose.Types.ObjectId(excludeClientId) };
        }

        const deals = await Deal.find(query)
            .sort({ createdAt: -1 })
            .limit(20)
            .lean();

        // Transform into deal cards
        const formattedDeals = deals.map(d => ({
            id: d._id,
            dealId: d._id,
            orderId: d.originalOrderId,
            merchantId: d.merchantId,
            merchantName: d.merchantName,
            merchantImage: d.merchantImage ? `/uploads/${d.merchantImage}` : null,
            neighborhood: d.merchantNeighborhood || 'Al Hoceima Center',
            productName: d.productName,
            originalPrice: d.originalPrice,
            dealPrice: d.dealPrice,
            discountPercentage: d.discountPercentage,
            quantityAvailable: d.quantity - d.quantityClaimed,
            createdAt: d.createdAt,
            expiresAt: d.expiresAt,
        }));

        return res.json({ deals: formattedDeals });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 💬 GET CHAT MESSAGE HISTORY FOR A ROOM
// Used by OrderChat component on mount to load persisted messages.
// ==========================================
app.get('/api/messages/:room', async (req, res) => {
    try {
        const room = decodeURIComponent(req.params.room);
        const messages = await Message.find({ room })
            .sort({ timestamp: 1 })
            .limit(200)
            .lean();

        const formatted = messages.map(m => ({
            sender: m.senderId,
            text: m.text,
            timestamp: new Date(m.timestamp).getTime(),
            senderRole: m.senderRole,
            recipientId: m.recipientId,
            senderName: m.senderId,
        }));

        return res.json({ messages: formatted });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 🔔 FCM TOKEN ENDPOINT
// Saves the device FCM token to the user document for push delivery.
// Called on app startup and on token refresh.
// ==========================================
app.patch('/api/users/:id/fcm-token', async (req, res) => {
    try {
        const { fcmToken } = req.body;
        if (!fcmToken) return res.status(400).json({ error: "fcmToken is required." });
        await User.findByIdAndUpdate(req.params.id, { fcmToken });
        return res.json({ success: true });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// Look for this string configuration inside your code:

app.use('/api/merchants', merchantRoutes);
app.use('/api/orders', orderRoutes);

// Bind server instance to look out on all available address hardware networks
server.listen(3000, '0.0.0.0', () => {
    console.log("🚀 Persistent real-time server matrix listening natively on port 3000");
});
