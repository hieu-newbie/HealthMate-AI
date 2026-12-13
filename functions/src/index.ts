import * as admin from 'firebase-admin';

if (!admin.apps.length) {
  admin.initializeApp();
}

export { dispatchDueReminders } from './notifications/dispatchDueReminders';
export { healthAssistantChat } from './ai/healthAssistantChat';
export { exportUserHealthData, deleteUserHealthData } from './privacy/userDataControls';
