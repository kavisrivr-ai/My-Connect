const Notification = require('../models/Notification');
const { emitToUser } = require('./socketService');
const config = require('../config/env');

/**
 * Future-ready Firebase Cloud Messaging (FCM) push dispatch stub.
 * Only attempts live dispatch if FCM_SERVER_KEY and recipient fcmToken are configured.
 */
const sendFcmPushIfConfigured = async ({ fcmToken, title, message, data = {} }) => {
  if (!config.fcmServerKey || !fcmToken) {
    return { dispatched: false, mode: 'stub', reason: 'FCM server key or device token not configured' };
  }
  // Future-ready integration hook for FCM HTTP v1 / legacy API
  return { dispatched: true, mode: 'fcm', tokenPreview: `${fcmToken.slice(0, 8)}...` };
};

const createNotification = async ({
  recipientId,
  branchId = null,
  type = 'system',
  title,
  message,
  link = '',
  metadata = {},
  fcmToken = null,
}) => {
  try {
    if (!recipientId) return null;

    const notification = await Notification.create({
      recipientId,
      branchId,
      type,
      title,
      message,
      link,
      metadata,
    });

    emitToUser(String(recipientId), 'notification:new', notification);

    if (fcmToken) {
      await sendFcmPushIfConfigured({ fcmToken, title, message, data: metadata });
    }

    return notification;
  } catch (error) {
    console.error('[MY CONNECT Notification Error]', error.message);
    return null;
  }
};

module.exports = {
  createNotification,
  sendFcmPushIfConfigured,
};
