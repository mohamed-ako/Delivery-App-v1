const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Merchant = require('../models/Merchant');
const Order = require('../models/Order'); // 👈 ADD THIS MISSING IMPORT!
const User = require('../models/User');
const mongoose = require('mongoose');
const { sendPushToUser, sendPushToMany } = require('../services/fcmService');

// AUTOMATIC DIRECTORY CHECK: Create the directory if it doesn't exist
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure local storage parameters for merchant branding uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

// ─── HELPER TO TRIGGER THE RE-USABLE WEBSOCKET BROADCAST FROM APP CONTEXT ───
const triggerUpdate = (req) => {
    const notifierChangement = req.app.get('notifierChangement');
    if (notifierChangement) notifierChangement();
};

// =================================================================
// 1. SHOP CRUD: CREATE A NEW SHOP (LINKED TO USER_ID)
// =================================================================
router.post('/', upload.single('image'), async (req, res) => {
    try {
        const { name, category, address, deliveryTime, phone, city, ownerId, description, latitude, longitude } = req.body;

        const finalUserId = ownerId || req.body.user_id;
        const finalType = category || req.body.type;

        if (!name || !finalUserId) {
            return res.status(400).json({ error: "Shop name and an owner identifier (ownerId/user_id) are required." });
        }

        let locationObject = undefined;
        if (latitude && longitude) {
            locationObject = {
                type: 'Point',
                coordinates: [parseFloat(longitude), parseFloat(latitude)]
            };
        }

        const finalImage = req.file ? req.file.filename : (req.body.image || "default_shop.png");

        const newMerchant = new Merchant({
            user_id: finalUserId,
            name,
            type: finalType || 'Restaurant',
            image: finalImage,
            address: address,
            phone: phone,
            description: description || "",
            deliveryTime: deliveryTime,
            city: city || 'Al Hoceima',
            location: locationObject,
            menu: []
        });

        await newMerchant.save();
        triggerUpdate(req); // 🔥 Pulls dynamically from express setup
        return res.status(201).json(newMerchant);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// =================================================================
// 2. SHOP CRUD: READ ALL SHOPS (PASSES GEOJSON BACK TO SLICE)
// =================================================================
router.get('/owner/:userId', async (req, res) => {
    try {
        const shops = await Merchant.find({ user_id: req.params.userId });
        return res.json(shops);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// GET ALL ORDERS BY THE MERCHANT'S OWNER USER ID
router.get('/merchant/:userId', async (req, res) => {
    try {
        // 1. Find the store document belonging to this owner user ID
        const store = await Merchant.findOne({ user_id: req.params.userId });

        if (!store) {
            return res.status(404).json({ error: "No store found for this merchant user." });
        }

        // 2. Query orders using the actual store ID we found (_id: 6a3868701d303208b133597d)
        const orders = await Order.find({ merchant_id: store._id });
        return res.json(orders);
    } catch (err) {
        return res.status(500).json({ error: "Could not download merchant order history." });
    }
});

// =================================================================
// CLIENT HOME: FETCH ALL MERCHANTS & STORES
// =================================================================
router.get('/all', async (req, res) => {
    try {
        // Fetches every single store document in the merchants collection
        const shops = await Merchant.find({});
        return res.json(shops);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
// =================================================================
// 3. SHOP CRUD: UPDATE SHOP PROFILE (FIXED IMAGE OVERRIDE)
// =================================================================
router.patch('/:id', upload.single('image'), async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "Invalid Shop ID sequence format." });
        }

        const { name, category, type, address, phone, deliveryTime, options, city, description, latitude, longitude } = req.body;

        const updateFields = {
            name,
            type: category || type,
            address,
            phone,
            city,
            description,
            deliveryTime,
            options
        };

        if (latitude && longitude) {
            updateFields.location = {
                type: 'Point',
                coordinates: [parseFloat(longitude), parseFloat(latitude)]
            };
        }

        if (req.file) {
            updateFields.image = req.file.filename;
        } else if (req.body.image && req.body.image !== "undefined" && req.body.image !== "null" && req.body.image.trim() !== "") {
            updateFields.image = req.body.image;
        } else {
            delete updateFields.image;
        }

        Object.keys(updateFields).forEach(key => updateFields[key] === undefined && delete updateFields[key]);

        const updatedShop = await Merchant.findByIdAndUpdate(
            id,
            updateFields,
            { returnDocument: 'after', runValidators: true }
        );

        if (!updatedShop) return res.status(404).json({ error: "Shop instance not found." });

        triggerUpdate(req);
        return res.status(200).json(updatedShop);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// =================================================================
// 4. SHOP CRUD: DELETE AN ENTIRE SHOP INSTANCE
// =================================================================
router.delete('/:id', async (req, res) => {
    try {
        const deletedShop = await Merchant.findByIdAndDelete(req.params.id);
        if (!deletedShop) return res.status(404).json({ error: "Shop instance not found." });

        triggerUpdate(req);
        return res.json({ success: true, message: "Shop dropped permanently." });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// =================================================================
// 5. PRODUCT CRUD: ADD NEW PRODUCT TO A SHOP'S EMBEDDED MENU
// =================================================================
router.post('/:shopId/products', upload.single('image'), async (req, res) => {
    try {
        const { name, price, description, options, tags, oldPrice, showDiscount, isAlwaysAvailable, availableFromTime, availableUntilTime, isAvailable } = req.body;

        const shop = await Merchant.findById(req.params.shopId);
        if (!shop) return res.status(404).json({ error: "Target shop not found." });
        if (!name) return res.status(400).json({ error: "Product name parameter is mandatory." });

        const finalImage = req.file ? req.file.filename : (req.body.image || "default_food.png");

        const newProduct = {
            name,
            price: price ? Number(price) : 0,
            description: description || "",
            image: finalImage,
            options: options ? (typeof options === 'string' ? JSON.parse(options) : options) : [],
            tags: tags ? (typeof tags === 'string' ? JSON.parse(tags) : tags) : ['standard'],
            oldPrice: oldPrice ? Number(oldPrice) : null,
            showDiscount: showDiscount === 'true' || showDiscount === true,
            isAlwaysAvailable: isAlwaysAvailable === 'true' || isAlwaysAvailable === true,
            availableFromTime: availableFromTime || null,
            availableUntilTime: availableUntilTime || null,
            isAvailable: isAvailable === 'true' || isAvailable === true
        };

        shop.menu.push(newProduct);
        await shop.save();

        triggerUpdate(req);
        return res.status(201).json(shop.menu[shop.menu.length - 1]);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// =================================================================
// 5B. PRODUCT CRUD: UPDATE AN EXISTING PRODUCT IN EMBEDDED MENU
// =================================================================
router.patch('/:shopId/products/:productId', upload.single('image'), async (req, res) => {
    try {
        const { shopId, productId } = req.params;

        const shop = await Merchant.findById(shopId);
        if (!shop) return res.status(404).json({ error: "Target shop not found." });

        const productIndex = shop.menu.findIndex(p => p._id && p._id.toString() === productId.toString());
        if (productIndex === -1) return res.status(404).json({ error: "Product not found in menu catalog." });

        const targetProduct = shop.menu[productIndex];
        const { name, price, description, options, tags, oldPrice, showDiscount, isAlwaysAvailable, availableFromTime, availableUntilTime, isAvailable } = req.body;

        if (name !== undefined) targetProduct.name = name;
        if (price !== undefined) targetProduct.price = Number(price);
        if (description !== undefined) targetProduct.description = description;
        if (isAvailable !== undefined) targetProduct.isAvailable = (isAvailable === 'true' || isAvailable === true);

        if (req.file) {
            targetProduct.image = req.file.filename;
        } else if (req.body.image && req.body.image !== "undefined") {
            targetProduct.image = req.body.image;
        }

        if (options !== undefined) {
            targetProduct.options = options ? (typeof options === 'string' ? JSON.parse(options) : options) : [];
        }

        if (showDiscount !== undefined) targetProduct.showDiscount = (showDiscount === 'true' || showDiscount === true);
        if (oldPrice !== undefined) targetProduct.oldPrice = oldPrice ? Number(oldPrice) : null;
        if (isAlwaysAvailable !== undefined) targetProduct.isAlwaysAvailable = (isAlwaysAvailable === 'true' || isAlwaysAvailable === true);
        if (availableFromTime !== undefined) targetProduct.availableFromTime = availableFromTime || null;
        if (availableUntilTime !== undefined) targetProduct.availableUntilTime = availableUntilTime || null;

        if (tags !== undefined && tags !== "undefined") {
            targetProduct.tags = typeof tags === 'string' ? JSON.parse(tags) : tags;
        }

        shop.markModified('menu');
        await shop.save();

        triggerUpdate(req);
        return res.status(200).json({ shopId, product: shop.menu[productIndex] });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// =================================================================
// 6. PRODUCT CRUD: DELETE A PRODUCT FROM A SHOP'S EMBEDDED MENU
// =================================================================
router.delete('/:shopId/products/:productId', async (req, res) => {
    try {
        const { shopId, productId } = req.params;
        const shop = await Merchant.findById(shopId);
        if (!shop) return res.status(404).json({ error: "Target shop not found." });

        shop.menu = shop.menu.filter(p => p._id && p._id.toString() !== productId.toString());
        shop.markModified('menu');
        await shop.save();

        triggerUpdate(req);
        return res.status(200).json({ shopId, productId });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// =================================================================
// 7. 🏪 MERCHANT DEAL CONFIGURATION
// Merchant can set the discount percentage for a specific deal
// =================================================================
router.patch('/:shopId/deals/:dealId/discount', async (req, res) => {
    try {
        const { shopId, dealId } = req.params;
        const { discountPercentage } = req.body;

        if (!discountPercentage || discountPercentage < 1 || discountPercentage > 99) {
            return res.status(400).json({ error: "Discount percentage must be between 1 and 99." });
        }

        const Deal = require('../models/Deal');
        const deal = await Deal.findById(dealId);
        if (!deal) return res.status(404).json({ error: "Deal not found." });
        if (deal.merchantId.toString() !== shopId) {
            return res.status(403).json({ error: "This deal does not belong to your store." });
        }

        // Recalculate deal price with new discount
        deal.discountPercentage = discountPercentage;
        deal.dealPrice = Math.round(deal.originalPrice * (1 - discountPercentage / 100));
        await deal.save();

        triggerUpdate(req);
        return res.json({ success: true, deal });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// =================================================================
// 8. 🏪 GET ALL ACTIVE DEALS FOR A SPECIFIC MERCHANT
// =================================================================
router.get('/:shopId/deals', async (req, res) => {
    try {
        const { shopId } = req.params;
        const Deal = require('../models/Deal');
        const deals = await Deal.find({
            merchantId: shopId,
            isActive: true,
            expiresAt: { $gt: new Date() },
        }).sort({ createdAt: -1 }).lean();

        return res.json({ deals });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// =================================================================
// 9. 🏪 MERCHANT TOGGLE DEAL LIQUIDATION SETTINGS
// =================================================================
router.patch('/:shopId/liquidation-settings', async (req, res) => {
    try {
        const { shopId } = req.params;
        const { allowDealLiquidation, dealDiscountPercentage } = req.body;

        const updateData = {};
        if (allowDealLiquidation !== undefined) updateData.allowDealLiquidation = allowDealLiquidation;
        if (dealDiscountPercentage !== undefined) {
            if (dealDiscountPercentage < 1 || dealDiscountPercentage > 99) {
                return res.status(400).json({ error: "Discount percentage must be between 1 and 99." });
            }
            updateData.dealDiscountPercentage = dealDiscountPercentage;
        }

        const merchant = await Merchant.findByIdAndUpdate(shopId, updateData, { returnDocument: 'after' });
        if (!merchant) return res.status(404).json({ error: "Store not found." });

        triggerUpdate(req);
        return res.json({ success: true, merchant });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});


// =================================================================
// 10. 🏪 MERCHANT ORDER ACTION: ACCEPT ORDER
// Updates order status in DB and alerts tracking parties via Socket.io
// =================================================================
router.patch('/orders/:orderId/accept', async (req, res) => {
    try {
        const { orderId } = req.params;

        // 1. Atomic update to prevent race conditions
        const order = await Order.findOneAndUpdate(
            { _id: orderId, status: { $in: ['WAITING_FOR_APPROVAL', 'WAITING_FOR_MERCHANT'] } },
            { $set: { acceptedByMerchantAt: new Date() } },
            { new: true }
        );

        if (!order) {
            return res.status(409).json({ error: "Order no longer available for acceptance." });
        }

        // 2. State Machine transitions
        if (order.status === 'WAITING_FOR_MERCHANT') {
            order.status = 'PREPARING'; // Driver already accepted → skip to PREPARING
        } else {
            order.status = 'WAITING_FOR_DRIVER';
        }
        await order.save();

        console.log(`✅ Order ${order._id} updated to ${order.status} in DB by merchant.`);

        // 3. Socket emits to exact rooms
        const io = req.app.get('io');
        if (io) {
            io.to(`client_${order.client_id}`).emit('statusUpdate', { orderId: order._id.toString(), status: order.status });
            if (order.status === 'WAITING_FOR_DRIVER') {
                io.to('drivers').emit('orderAvailable', { orderId: order._id.toString() });
            } else if (order.status === 'PREPARING') {
                // If it went straight to PREPARING, notify the driver
                if (order.livreur_id) {
                    io.to(`client_${order.livreur_id}`).emit('statusUpdate', { orderId: order._id.toString(), status: order.status });
                }
            }
        }

        // ── FCM: Notify relevant parties ──────────────────
        try {
            // Always notify client
            const clientUser = await User.findById(order.client_id).select('fcmToken').lean();
            if (clientUser?.fcmToken) {
                await sendPushToUser(clientUser.fcmToken, {
                    title: 'تم قبول طلبك ✅',
                    body: order.status === 'PREPARING'
                        ? 'قبل المطعم طلبك وهو يحضره الآن'
                        : 'قبل المطعم طلبك وهو يبحث عن سائق',
                    channelId: 'status-update',
                    data: { orderId: order._id.toString(), status: order.status },
                });
            }

            if (order.status === 'WAITING_FOR_DRIVER') {
                // Notify all drivers that a new order is available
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
            } else if (order.status === 'PREPARING' && order.livreur_id) {
                // Driver already claimed — notify driver
                const driverUser = await User.findById(order.livreur_id).select('fcmToken').lean();
                if (driverUser?.fcmToken) {
                    await sendPushToUser(driverUser.fcmToken, {
                        title: 'المطعم يحضر الطلب 👨‍🍳',
                        body: 'قبل المطعم الطلب وبدأ التحضير',
                        channelId: 'status-update',
                        data: { orderId: order._id.toString(), status: order.status },
                    });
                }
            }
        } catch (fcmErr) {
            console.error('FCM push error (merchant accept):', fcmErr.message);
        }

        return res.status(200).json({ success: true, order });
    } catch (err) {
        console.error("❌ Merchant order acceptance error:", err.message);
        return res.status(500).json({ error: err.message });
    }
});

// Standard router object export
module.exports = router;
