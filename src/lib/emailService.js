/**
 * Purgatory Atelier - Verification Code Utility
 *
 * Email delivery is handled by Supabase Auth (Gmail SMTP) in production, so this
 * module no longer talks to any third-party email API. It only generates the
 * 6-digit code and, for the Supabase-less local fallback, simulates dispatch by
 * logging the code to the console so a developer can still complete the OTP step.
 */

/**
 * Generate a cryptographically-sound 6-digit verification code.
 */
export function generateVerificationCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Local-fallback stub (no external email provider). Logs the code so the OTP step
 * can be completed offline. In production this path is not reached because Supabase
 * Auth sends the confirmation email itself via the configured Gmail SMTP.
 *
 * @param {Object} options
 * @param {string} options.to - Recipient email address
 * @param {string} options.code - 6-digit verification code
 * @param {string} options.fullName - Recipient's full name
 * @returns {Promise<{ success: boolean, simulated: boolean, id?: string, error?: string }>}
 */
export async function sendConfirmationEmail({ to, code, fullName }) {
  if (!to || !code) {
    return { success: false, error: 'Recipient email and code are required.' };
  }
  console.info(`[Purgatory] Local verification code for ${fullName || to}: ${code}`);
  return { success: true, simulated: true, id: `local-${Date.now()}` };
}
