// fix-options.js
const mongoose = require('mongoose');
const Merchant = require('../models/Merchant'); // adjust path
const MONGODB_URI = 'mongodb://127.0.0.1:27017/rif_delivery';

const normalizeOptions = (rawOptions) => {
    if (!Array.isArray(rawOptions)) return [];
    return rawOptions.map(g => {
        let type = 'RADIO';
        if (g.type === 'CHECKBOX' || g.type === 'required-multiple' || g.type === 'optional-multiple') type = 'CHECKBOX';
        else if (g.type === 'RADIO' || g.type === 'required-single' || g.type === 'optional-single') type = 'RADIO';

        if (g.isRequired && g.isMultiSelect) type = 'CHECKBOX';
        else if (g.isRequired) type = 'RADIO';
        else if (g.isMultiSelect) type = 'CHECKBOX';

        const groupName = g.groupName || g.title || 'Options';
        const values = (g.items || g.values || []).map(item => ({
            name: item.name || '',
            price: typeof item.price === 'number' ? item.price : Number(item.price) || 0
        }));
        return { groupName, type, values };
    });
};

async function fix() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log("💾 Migration Engine Active. Processing options data normalization...");
        const merchants = await Merchant.find({});
        let fixed = 0;

        for (const m of merchants) {
            let changed = false;
            if (m.menu && Array.isArray(m.menu)) {
                for (const p of m.menu) {
                    if (p.options && Array.isArray(p.options)) {
                        const normalized = normalizeOptions(p.options);
                        if (JSON.stringify(normalized) !== JSON.stringify(p.options)) {
                            p.options = normalized;
                            changed = true;
                        }
                    }
                }
            }
            if (changed) {
                // Tell Mongoose to explicitly evaluate array updates
                m.markModified('menu');
                await m.save();
                fixed++;
            }
        }
        console.log(`✨ Fixed ${fixed} merchants configuration layouts.`);
    } catch (error) {
        console.error("❌ Data Migration Script Engine Failure:", error);
    } finally {
        await mongoose.disconnect();
        process.exit(0);
    }
}

fix();