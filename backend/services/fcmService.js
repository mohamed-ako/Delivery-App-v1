/**
 * backend/services/fcmService.js
 * Firebase Admin SDK — FCM Push Notification Sender
 *
 * Sends push messages directly to FCM tokens via firebase-admin.
 * This guarantees delivery even when the app is killed or the screen is locked.
 *
 * Setup:
 *   1. Download your Firebase service account JSON from Firebase Console →
 *      Project Settings → Service Accounts → Generate new private key.
 *   2. Place it at backend/firebase-service-account.json
 *   3. Run:  npm install firebase-admin   (in the backend folder)
 */

let admin;
let initialized = false;

function getAdmin() {
    if (initialized) return admin;

    try {
        admin = require('firebase-admin');

        // Only initialize once (guard against hot-reload re-initialisation)
        if (!admin.apps.length) {
            const serviceAccount = require('../firebase-service-account.json');
            admin.initializeApp({
                credential: admin.credential.cert(serviceAccount),
            });
            console.log('🔥 Firebase Admin SDK initialized.');
        }

        initialized = true;
    } catch (err) {
        // Graceful degradation: if the service account file is missing,
        // log a clear warning but do NOT crash the server.
        console.warn('⚠️  Firebase Admin SDK not initialized:', err.message);
        console.warn('   Place firebase-service-account.json in backend/ to enable FCM push.');
        admin = null;
    }

    return admin;
}

/**
 * Send a push notification to a single FCM token.
 *
 * @param {string|null} fcmToken   - The recipient's FCM device token
 * @param {object} payload
 * @param {string} payload.title   - Notification title
 * @param {string} payload.body    - Notification body text
 * @param {object} [payload.data]  - Optional key→value string map (extra data)
 * @param {string} [payload.channelId] - Android notification channel id
 */
async function sendPushToUser(fcmToken, { title, body, data, channelId }) {
    if (!fcmToken) return;

    const sdk = getAdmin();
    if (!sdk) return; // FCM not configured — skip silently

    const isNewOrder = channelId === 'new-order';

    try {
        await sdk.messaging().send({
            token: fcmToken,
            notification: { title, body },
            data: data || {},
            android: {
                priority: 'high',
                notification: {
                    channelId: channelId || 'status-update',
                    sound: isNewOrder ? 'chime' : 'alert',
                    priority: 'max',
                    defaultVibrateTimings: false,
                    vibrateTimingsMillis: [300, 500, 300, 500],
                },
            },
            apns: {
                payload: {
                    aps: {
                        sound: { critical: 1, name: isNewOrder ? 'chime.wav' : 'alert.wav', volume: 1.0 },
                        'mutable-content': 1,
                    },
                },
                headers: { 'apns-priority': '10' },
            },
        });
        console.log(`🔔 FCM push sent → channel:${channelId || 'status-update'} | "${title}"`);
    } catch (err) {
        console.error('❌ FCM send error:', err.message);
    }
}

/**
 * Broadcast a push to multiple FCM tokens (e.g. all drivers).
 *
 * @param {string[]} fcmTokens
 * @param {object} payload  - same shape as sendPushToUser payload
 */
async function sendPushToMany(fcmTokens, payload) {
    if (!fcmTokens || fcmTokens.length === 0) return;
    const valid = fcmTokens.filter(Boolean);
    await Promise.all(valid.map(token => sendPushToUser(token, payload)));
}

module.exports = { sendPushToUser, sendPushToMany };
