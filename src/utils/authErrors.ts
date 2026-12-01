/**
 * Helper utility to map Firebase Auth error codes to user-friendly messages.
 * Prevents raw Firebase error objects or internal codes from leaking to end users.
 */
export function formatAuthError(error: any): string {
 if (!error) return 'An unexpected error occurred. Please try again.';

 const code = typeof error === 'string' ? error : error.code || error.message || '';

 if (code.includes('auth/invalid-credential') || code.includes('auth/wrong-password') || code.includes('auth/user-not-found') || code.includes('auth/invalid-email')) {
 return 'Incorrect email or password. Please check your credentials and try again.';
 }

 if (code.includes('auth/too-many-requests')) {
 return 'Too many attempts. Please wait and try again.';
 }

 if (code.includes('auth/network-request-failed')) {
 return 'Network error. Check your connection and try again.';
 }

 if (code.includes('auth/user-disabled')) {
 return 'This account has been disabled. Please contact support.';
 }

 if (code.includes('auth/email-already-in-use')) {
 return 'An account with this email address already exists.';
 }

 if (code.includes('auth/weak-password')) {
 return 'Password is too weak. Please use at least 6 characters.';
 }

 if (code.includes('auth/missing-password')) {
 return 'Please enter your password.';
 }

 if (code.includes('auth/popup-closed-by-user')) {
 return 'Sign-in window was closed before completing.';
 }

 if (code.includes('permission-denied')) {
 return typeof error === 'object' && error?.message ? error.message : 'Missing or insufficient permissions.';
 }

 if (code.toLowerCase().includes('timed out') || code.toLowerCase().includes('timeout')) {
 return typeof error === 'object' && error?.message ? error.message : 'Database operation timed out.';
 }

 if (code.includes('unavailable')) {
 return 'Database service is temporarily unavailable. Please try again.';
 }

 return 'Authentication failed. Please check your credentials and try again.';
}
