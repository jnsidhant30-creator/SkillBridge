import { describe, it, expect, vi } from 'vitest';
import { formatAuthError } from '../../../utils/authErrors';

describe('Auth Error Formatting Utility', () => {
  it('formats invalid credential/wrong password errors correctly', () => {
    expect(formatAuthError({ code: 'auth/invalid-credential' })).toBe('Incorrect email or password. Please check your credentials and try again.');
    expect(formatAuthError({ code: 'auth/wrong-password' })).toBe('Incorrect email or password. Please check your credentials and try again.');
    expect(formatAuthError({ code: 'auth/user-not-found' })).toBe('Incorrect email or password. Please check your credentials and try again.');
    expect(formatAuthError({ code: 'auth/invalid-email' })).toBe('Incorrect email or password. Please check your credentials and try again.');
  });

  it('formats rate limit and network errors correctly', () => {
    expect(formatAuthError({ code: 'auth/too-many-requests' })).toBe('Too many attempts. Please wait and try again.');
    expect(formatAuthError({ code: 'auth/network-request-failed' })).toBe(
      'Network error. Check your connection and try again.'
    );
  });

  it('formats email in use and weak password errors', () => {
    expect(formatAuthError({ code: 'auth/email-already-in-use' })).toBe('An account with this email address already exists.');
    expect(formatAuthError({ code: 'auth/weak-password' })).toBe('Password is too weak. Please use at least 6 characters.');
    expect(formatAuthError({ code: 'auth/missing-password' })).toBe('Please enter your password.');
  });

  it('provides a safe fallback for unknown errors', () => {
    expect(formatAuthError({ code: 'auth/unknown-code' })).toBe(
      'Authentication failed. Please check your credentials and try again.'
    );
    expect(formatAuthError(null)).toBe('An unexpected error occurred. Please try again.');
  });
});

describe('Role Redirection Logic', () => {
  const getDashboardPath = (role: string | null) => {
    if (!role) return '/login';
    if (role === 'STUDENT') return '/student/dashboard';
    if (role === 'INDUSTRY') return '/industry/dashboard';
    if (role === 'INSTITUTION') return '/institution/dashboard';
    if (role === 'ADMIN') return '/admin';
    if (role.startsWith('PENDING_')) return '/pending-approval';
    if (role === 'SUSPENDED') return '/account-suspended';
    return '/login';
  };

  it('determines the correct dashboard route for each active role', () => {
    expect(getDashboardPath('STUDENT')).toBe('/student/dashboard');
    expect(getDashboardPath('INDUSTRY')).toBe('/industry/dashboard');
    expect(getDashboardPath('INSTITUTION')).toBe('/institution/dashboard');
    expect(getDashboardPath('ADMIN')).toBe('/admin');
  });

  it('redirects unauthenticated and unknown roles to /login', () => {
    expect(getDashboardPath(null)).toBe('/login');
    expect(getDashboardPath('')).toBe('/login');
    expect(getDashboardPath('UNKNOWN')).toBe('/login');
  });

  it('routes pending approval accounts to /pending-approval', () => {
    expect(getDashboardPath('PENDING_INDUSTRY')).toBe('/pending-approval');
    expect(getDashboardPath('PENDING_INSTITUTION')).toBe('/pending-approval');
    expect(getDashboardPath('PENDING_FACULTY')).toBe('/pending-approval');
  });

  it('routes suspended accounts to /account-suspended', () => {
    expect(getDashboardPath('SUSPENDED')).toBe('/account-suspended');
  });

  it('treats missing profile (ROLE_MISSING) safely without crashing', () => {
    expect(getDashboardPath('ROLE_MISSING')).toBe('/login');
  });

  it('treats permission error (ROLE_ERROR) safely without crashing', () => {
    expect(getDashboardPath('ROLE_ERROR')).toBe('/login');
  });
});

describe('Single Authorized Admin UID Restriction', () => {
  const AUTHORIZED_ADMIN_UID = 'vSqv8j3sima1LUvFSsaphAiwdKe2';
  const isAuthorizedAdminUid = (uid?: string | null) => Boolean(uid && uid === AUTHORIZED_ADMIN_UID);

  it('verifies that only the exact authorized UID qualifies as platform admin', () => {
    expect(isAuthorizedAdminUid('vSqv8j3sima1LUvFSsaphAiwdKe2')).toBe(true);
    expect(isAuthorizedAdminUid('HCesq3K7uAMHFoEZPoOvAWl6Iwk2')).toBe(false);
    expect(isAuthorizedAdminUid('kFF23QHKWaP59Y7snZp3KLsgOlF3')).toBe(false);
    expect(isAuthorizedAdminUid('rFGEo4KUaiOjtBkiXTSdO9gDO2P2')).toBe(false);
    expect(isAuthorizedAdminUid('admin-attacker-uid')).toBe(false);
    expect(isAuthorizedAdminUid('')).toBe(false);
    expect(isAuthorizedAdminUid(null)).toBe(false);
    expect(isAuthorizedAdminUid(undefined)).toBe(false);
  });

  it('prevents non-authorized UIDs from accessing /admin even if role is ADMIN', () => {
    const resolveAdminRoute = (uid: string, role: string, hasClaim: boolean) => {
      if (uid === AUTHORIZED_ADMIN_UID && role === 'ADMIN' && hasClaim) {
        return '/admin';
      }
      return '/login';
    };

    // Authorized UID with provisioned claims
    expect(resolveAdminRoute('vSqv8j3sima1LUvFSsaphAiwdKe2', 'ADMIN', true)).toBe('/admin');

    // Authorized UID without provisioned claim
    expect(resolveAdminRoute('vSqv8j3sima1LUvFSsaphAiwdKe2', 'ADMIN', false)).toBe('/login');

    // Imposter UID with forged role 'ADMIN'
    expect(resolveAdminRoute('imposter-uid-123', 'ADMIN', false)).toBe('/login');
    expect(resolveAdminRoute('imposter-uid-123', 'ADMIN', true)).toBe('/login');
  });
});

describe('Login Validation Logic', () => {
  const validateCredentials = (email: string, password: string) => {
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors,
    };
  };

  it('validates empty inputs correctly', () => {
    const result = validateCredentials('', '');
    expect(result.isValid).toBe(false);
    expect(result.errors.email).toBe('Email address is required.');
    expect(result.errors.password).toBe('Password is required.');
  });

  it('validates email format', () => {
    const result = validateCredentials('invalid-email', 'password123');
    expect(result.isValid).toBe(false);
    expect(result.errors.email).toBe('Please enter a valid email address.');
  });

  it('validates password length', () => {
    const result = validateCredentials('test@example.com', '12345');
    expect(result.isValid).toBe(false);
    expect(result.errors.password).toBe('Password must be at least 6 characters.');
  });

  it('passes valid credentials', () => {
    const result = validateCredentials('test@example.com', 'securepass123');
    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual({});
  });
});

describe('Error Handling and Timeout Resilience', () => {
  it('formats network timeout errors to advise the user actionable advice', () => {
    const timeoutErr = new Error('Database operation timed out.');
    expect(formatAuthError(timeoutErr)).toBe('Database operation timed out.');
  });

  it('formats network request failed error appropriately', () => {
    const netErr = { code: 'auth/network-request-failed' };
    expect(formatAuthError(netErr)).toBe('Network error. Check your connection and try again.');
  });

  it('formats permission-denied gracefully without crash', () => {
    const permErr = { code: 'permission-denied', message: 'Missing or insufficient permissions.' };
    expect(formatAuthError(permErr)).toBe('Missing or insufficient permissions.');
  });
});
