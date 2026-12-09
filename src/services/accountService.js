import { api } from './api';

/** Asks the backend to email a 6-digit recovery code. */
export const forgotPassword = (email) =>
  api.post('/auth/forgot-password', { email }).then((r) => r.data);

/** Consumes the code and sets the new password. */
export const resetPassword = ({ email, code, newPassword }) =>
  api.post('/auth/reset-password', { email, code, newPassword }).then((r) => r.data);

/** Authenticated password change from the settings screen. */
export const changePassword = ({ currentPassword, newPassword }) =>
  api.put('/users/me/password', { currentPassword, newPassword }).then((r) => r.data);

/** Revokes every session of the user on the backend. */
export const logoutAllDevices = () =>
  api.post('/users/me/logout-all').then((r) => r.data);
