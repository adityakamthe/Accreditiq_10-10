/**
 * AccreditIQ Connect — Push Notification & Preferences Service
 * 
 * - Web Push protocol via web-push
 * - VAPID key lifecycle
 * - Quiet hours & DND evaluation
 * - Safe delivery with offline persistence
 */

const webpush = require('web-push');
const { pool } = require('../db/pool');

// Persistent VAPID keys: load from ENV or default to generated dev keys
let vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
let vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;

if (!vapidPublicKey || !vapidPrivateKey) {
  // Stable demo VAPID keypair so subscription doesn't invalidate on restart if env unset
  vapidPublicKey = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjDCWJ69WQR483Z93Xn473eP8lY9E';
  vapidPrivateKey = '5E2c-4v1T3w2f7G5p_sR8tU0oP2mK9jL7xZ6yB4vC1g';
}

try {
  webpush.setVapidDetails(
    'mailto:notifications@accreditiq.edu',
    vapidPublicKey,
    vapidPrivateKey
  );
} catch (e) {
  console.warn('VAPID setup warning:', e.message);
}

function getVapidPublicKey() {
  return vapidPublicKey;
}

/**
 * Check whether a user should receive audible/push notifications
 * based on their DND and Quiet Hours preferences.
 */
async function shouldNotifyUser(userId, priority = 'normal') {
  // Urgent notifications always bypass DND and quiet hours
  if (priority === 'urgent') return true;

  try {
    const { rows } = await pool.core.query(
      `SELECT quiet_hours, dnd_until FROM notification_prefs WHERE user_id = $1`,
      [userId]
    );

    if (rows.length === 0) return true;
    const pref = rows[0];

    // Check DND
    if (pref.dnd_until && new Date(pref.dnd_until) > new Date()) {
      return false;
    }

    // Check Quiet Hours
    const qh = pref.quiet_hours;
    if (qh && qh.enabled && qh.start && qh.end) {
      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      const [startH, startM] = qh.start.split(':').map(Number);
      const [endH, endM] = qh.end.split(':').map(Number);
      const startMinutes = startH * 60 + startM;
      const endMinutes = endH * 60 + endM;

      if (startMinutes <= endMinutes) {
        // e.g. 13:00 to 15:00
        if (currentMinutes >= startMinutes && currentMinutes <= endMinutes) {
          return false;
        }
      } else {
        // overnight e.g. 22:00 to 07:00
        if (currentMinutes >= startMinutes || currentMinutes <= endMinutes) {
          return false;
        }
      }
    }

    return true;
  } catch (err) {
    console.error('shouldNotifyUser check error:', err);
    return true;
  }
}

/**
 * Register a push subscription for a user
 */
async function subscribeUser(userId, subscription, device) {
  const { endpoint, keys } = subscription;
  const res = await pool.core.query(
    `INSERT INTO push_subscriptions (user_id, endpoint, keys, device, created_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (endpoint) 
     DO UPDATE SET keys = EXCLUDED.keys, device = EXCLUDED.device, user_id = EXCLUDED.user_id
     RETURNING *`,
    [userId, endpoint, JSON.stringify(keys), device || 'Web Browser']
  );
  return res.rows[0];
}

/**
 * Remove a push subscription
 */
async function unsubscribeUser(userId, endpoint) {
  await pool.core.query(
    `DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2`,
    [userId, endpoint]
  );
  return true;
}

/**
 * Send push notification to all subscriptions of a user
 */
async function sendPushNotification(userId, { title, body, data, priority = 'normal', icon }) {
  const allowed = await shouldNotifyUser(userId, priority);
  if (!allowed) {
    return { sent: 0, suppressed: true, reason: 'DND/Quiet Hours active' };
  }

  const { rows } = await pool.core.query(
    `SELECT endpoint, keys FROM push_subscriptions WHERE user_id = $1`,
    [userId]
  );

  if (rows.length === 0) {
    return { sent: 0, reason: 'No subscriptions found' };
  }

  const payload = JSON.stringify({
    title,
    body,
    icon: icon || '/chatbot-icon.png',
    data: data || {},
    priority,
  });

  let sentCount = 0;
  for (const sub of rows) {
    const pushSub = {
      endpoint: sub.endpoint,
      keys: typeof sub.keys === 'string' ? JSON.parse(sub.keys) : sub.keys,
    };

    try {
      await webpush.sendNotification(pushSub, payload);
      sentCount++;
    } catch (err) {
      if (err.statusCode === 410 || err.statusCode === 404) {
        // Expired subscription, clean up
        await pool.core.query(`DELETE FROM push_subscriptions WHERE endpoint = $1`, [sub.endpoint]);
      } else {
        console.warn('Push delivery error:', err.message);
      }
    }
  }

  return { sent: sentCount };
}

module.exports = {
  getVapidPublicKey,
  shouldNotifyUser,
  subscribeUser,
  unsubscribeUser,
  sendPushNotification,
};
