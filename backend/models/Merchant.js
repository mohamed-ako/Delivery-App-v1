const mongoose = require('mongoose');


const productSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String, default: "" },
    image: { type: String, default: "default_food.png" },
    
    // 💰 Dynamic Pricing Matrix
    price: { type: Number, required: true },               // Actual active offered price
    oldPrice: { type: Number, default: null },            // Used for automatic markdown ratio calculations
    showDiscount: { type: Boolean, default: false },       
    discountPercentage: { type: Number, default: 0 },
    isAvailable: { type: Boolean, default: true },

    // 📅 Planning & Scheduling (Availability Matrix)
    isAlwaysAvailable: { type: Boolean, default: true },   
    availableFromDate: { type: Date, default: null },      
    availableUntilDate: { type: Date, default: null },     
    availableFromTime: { type: String, default: null },    // Format: "HH:MM"
    availableUntilTime: { type: String, default: null },    // Format: "HH:MM"
    
    availableDays: { 
        type: [Number], 
        enum: [0, 1, 2, 3, 4, 5, 6], 
        default: [] 
    },

    // 🔄 Synced Nested Customization Matrix
    options: [
        {
            groupName: { type: String, required: true },                 // e.g., "Choose your Sauce"
            type: { type: String, enum: ["RADIO", "CHECKBOX"], required: true }, 
            values: [
                {
                    name: { type: String, required: true },              // e.g., "Algerienne"
                    price: { type: Number, default: 0 }                  // Extra modifier cost (e.g., +5 DH)
                }
            ]
        }
    ],
    tags: { type: [String], default: ['standard'] }
});

const merchantSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    type: { type: String, required: true }, 
    image: { type: String, default: "default_shop.png" },
    address: { type: String, required: true },
    phone: { type: String, required: true },
    city: { type: String, required: true },
    
    // 📍 GPS LOCATION: Standard MongoDB GeoJSON Point format
    location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [0, 0] } // [longitude, latitude]
    },

    neighborhood: { type: String, default: '' },
    deliveryFee: { type: Number, default: 0, required: true },
    deliveryTime: { type: String, default: "15-30", required: true },
    isValidatedByAdmin: { type: Boolean, default: false },
    isOpen: { type: Boolean, default: true },
    description: { type: String, default: "" },

    // 🏷️ Failed by Client Deals Liquidation Engine
    allowDealLiquidation: { type: Boolean, default: false },
    dealDiscountPercentage: { type: Number, default: 60 },

    // descriptionSections: [
    //     {
    //         title: { type: String, required: true }, 
    //         content: { type: String, required: true } 
    //     }
    // ],
    
    rating: { type: Number, default: 5.0 },
    // menu: { type: Array, default: [] }
    menu: [productSchema]
}, { timestamps: true });


// 🛠️ Highly Recommended: Create a 2dsphere index to enable proximity searches later
merchantSchema.index({ location: "2dsphere" });

// Fixed case issue here: changed MerchantSchema to merchantSchema
module.exports = mongoose.model('Merchant', merchantSchema);



// const ProductSchema = new mongoose.Schema({
//     name: { type: String, required: true },
//     price: { type: Number, required: true },
//     description: { type: String },
//     options: [{
//         title: { type: String },
//         choices: [{
//             name: { type: String },
//             price: { type: Number, default: 0 }
//         }]
//     }],
//     deal: {
//         isDeal: { type: Boolean, default: false },
//         oldPrice: { type: Number, default: null },
//         discountPercentage: { type: Number, default: 0 }
//     },
//     tags: [{ type: String, enum: ['deal', 'top', 'new', 'standard'], default: 'standard' }]
// });


// const mongoose = require('mongoose');

// const ProductSchema = new mongoose.Schema({
//     name: { type: String, required: true },
//     price: { type: Number, required: true },
//     description: { type: String },
//     options: [{
//         title: { type: String },
//         choices: [{
//             name: { type: String },
//             price: { type: Number, default: 0 }
//         }]
//     }],
//     // Deal metrics: calculation of old price reductions
//     deal: {
//         isDeal: { type: Boolean, default: false },
//         oldPrice: { type: Number, default: null },
//         discountPercentage: { type: Number, default: 0 }
//     },
//     // Tag controls curated dynamically by the Hanout owner
//     tags: [{ type: String, enum: ['deal', 'top', 'new', 'standard'], default: 'standard' }]
// });

// const merchantSchema = new mongoose.Schema({
//   user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
//   name: { type: String, required: true },
//   type: { type: String, required: true }, // e.g., "Caffee", "Hanout"
//   image: { type: String, default: "default_shop.png" },
//   address: { type: String, required: true },
//   phone: { type: String, required: true },
//   city: { type: String, required: true },
  
//   // Operational fields
//   deliveryFee: { type: Number, default: 0, required: true },
//   deliveryTime: { type: String, default: "15-30 min", required: true },
//   isValidatedByAdmin: { type: Boolean, default: false },
//   isOpen: { type: Boolean, default: true },

//   descriptionSections: [
//     {
//       title: { type: String, required: true }, // e.g., "Our Story" or "Sourcing"
//       content: { type: String, required: true } // e.g., "We source local organic beans..."
//     }],
  
//   // UX fields
//   rating: { type: Number, default: 5.0 },
//   menu: { type: Array, default: [] }
// }, { timestamps: true });


// module.exports = mongoose.model('Merchant', MerchantSchema);