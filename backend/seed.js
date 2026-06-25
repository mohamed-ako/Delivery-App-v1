const mongoose = require('mongoose');

// Adjust the URI to match your local setup seen in image_1e61b7.png
const MONGO_URI = 'mongodb://localhost:27017/rif_delivery';

// -------------------------------------------------------------
// 1. Schemas Definition (Ensure these match your actual models)
// -------------------------------------------------------------
const userSchema = new mongoose.Schema({
    nom: { type: String, required: true, unique: true }, // Used as mobile phone key
    firstName: String,
    lastName: String,
    password: { type: String, required: true },
    role: { type: String, enum: ['CLIENT', 'DRIVER', 'MERCHANT'], default: 'CLIENT' }
});

const merchantSchema = new mongoose.Schema({
    ownerId: mongoose.Schema.Types.ObjectId,
    name: String,
    type: { type: String, enum: ['Snack', 'Hanout', 'Café', 'Pâtisserie'] },
    image: String,
    rating: Number,
    deliveryTime: String,
    deliveryFee: Number,
    city: String,
    items: [{ name: String, price: Number, description: String }]
});

const orderSchema = new mongoose.Schema({
    clientId: mongoose.Schema.Types.ObjectId,
    merchantId: mongoose.Schema.Types.ObjectId,
    driverId: mongoose.Schema.Types.ObjectId,
    items: [{ name: String, quantity: Number, price: Number }],
    totalAmount: Number,
    status: { type: String, enum: ['PENDING', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'], default: 'PENDING' },
    deliveryAddress: String,
    createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const Merchant = mongoose.model('Merchant', merchantSchema);
const Order = mongoose.model('Order', orderSchema);

// -------------------------------------------------------------
// 2. Data Population Process
// -------------------------------------------------------------
async function seedDatabase() {
    try {
        await mongoose.connect(MONGO_URI);
        console.log("💾 Connected to MongoDB for seeding...");

        // Clear existing datasets to avoid duplicate key exceptions
        await User.deleteMany({});
        await Merchant.deleteMany({});
        await Order.deleteMany({});
        console.log("🧹 Collections wiped clean.");

        // ---- A. SEED USERS ----
        const usersData = [
            { nom: "0661985472", firstName: "Youssef", lastName: "El Mansouri", password: "DefaultSecureDevPassword123!", role: "CLIENT" },
            { nom: "0661234561", firstName: "Karim", lastName: "Amghar", password: "DefaultSecureDevPassword123!", role: "DRIVER" },
            { nom: "0661234562", firstName: "Mohamed", lastName: "Akkouh", password: "DefaultSecureDevPassword123!", role: "MERCHANT" }
        ];

        const seededUsers = await User.insertMany(usersData);
        console.log(`🌱 Seeded ${seededUsers.length} Users.`);

        const clientUser = seededUsers.find(u => u.role === 'CLIENT');
        const driverUser = seededUsers.find(u => u.role === 'DRIVER');
        const merchantUser = seededUsers.find(u => u.role === 'MERCHANT');

        // ---- B. SEED MERCHANTS ----
        const merchantsData = [
            {
                ownerId: merchantUser._id,
                name: "Snack Mirador",
                type: "Snack",
                image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500",
                rating: 4.8,
                deliveryTime: "20-30 min",
                deliveryFee: 10,
                city: "Al Hoceima",
                items: [
                    { name: "Tacos Mixte", price: 45, description: "Poulet, Viande hachée, frites et sauce algérienne." },
                    { name: "Panini Poulet", price: 30, description: "Poulet mariné, fromage et frites." }
                ]
            },
            {
                ownerId: null, // Marketplace independent merchant
                name: "Café Calabonita",
                type: "Café",
                image: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=500",
                rating: 4.6,
                deliveryTime: "15-25 min",
                deliveryFee: 12,
                city: "Al Hoceima",
                items: [
                    { name: "Café au Lait", price: 15, description: "Espresso avec mousse de lait chaud." },
                    { name: "Jus d'Orange Frais", price: 20, description: "Oranges locales pressées à la minute." }
                ]
            },
            {
                ownerId: null,
                name: "Hanout Ait Kamra",
                type: "Hanout",
                image: "https://images.unsplash.com/photo-1578916171728-46686eac8d58?w=500",
                rating: 4.9,
                deliveryTime: "10-20 min",
                deliveryFee: 7,
                city: "Al Hoceima",
                items: [
                    { name: "Pack Eau Minérale 5L", price: 12, description: "Sidi Ali eau plate." },
                    { name: "Huile d'olive du Rif 1L", price: 85, description: "Pure huile d'olive locale pressée à froid." }
                ]
            }
        ];

        const seededMerchants = await Merchant.insertMany(merchantsData);
        console.log(`🌱 Seeded ${seededMerchants.length} Merchants.`);

        // ---- C. SEED ORDERS ----
        const ordersData = [
            {
                clientId: clientUser._id,
                merchantId: seededMerchants[0]._id, // Snack Mirador
                driverId: driverUser._id,
                items: [
                    { name: "Tacos Mixte", quantity: 2, price: 45 },
                    { name: "Panini Poulet", quantity: 1, price: 30 }
                ],
                totalAmount: 130, // (2*45) + 30 + 10 delivery
                status: "DELIVERED",
                deliveryAddress: "Avenue Tariq Ibn Ziyad, Al Hoceima"
            },
            {
                clientId: clientUser._id,
                merchantId: seededMerchants[1]._id, // Café Calabonita
                driverId: null, // Missing assignment leaves it up for grabs on driver channel
                items: [
                    { name: "Café au Lait", quantity: 1, price: 15 },
                    { name: "Jus d'Orange Frais", quantity: 2, price: 20 }
                ],
                totalAmount: 67, // 15 + (2*20) + 12 delivery
                status: "PENDING",
                deliveryAddress: "Boulevard Mohammed V, Résidence El Majd"
            }
        ];

        const seededOrders = await Order.insertMany(ordersData);
        console.log(`🌱 Seeded ${seededOrders.length} History/Active Orders.`);

        console.log("\n🎉 Database setup accomplished flawlessly! Check your MongoDB Compass view.");
        process.exit(0);
    } catch (error) {
        console.error("❌ Seeding transaction pipeline failed:", error);
        process.exit(1);
    }
}

seedDatabase();