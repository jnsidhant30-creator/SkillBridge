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
  it('determines the correct dashboard route for each role', () => {
    const getDashboardPath = (role: string | null) => {
      switch (role) {
        case 'STUDENT':
          return '/student/dashboard';
        case 'INDUSTRY':
          return '/industry/dashboard';
        case 'INSTITUTION':
          return '/institution/dashboard';
        default:
          return '/login';
      }
    };

    expect(getDashboardPath('STUDENT')).toBe('/student/dashboard');
    expect(getDashboardPath('INDUSTRY')).toBe('/industry/dashboard');
    expect(getDashboardPath('INSTITUTION')).toBe('/institution/dashboard');
    expect(getDashboardPath(null)).toBe('/login');
    expect(getDashboardPath('UNKNOWN')).toBe('/login');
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
    const result = validateCredentials('scholar@nitk.edu.in', '12345');
    expect(result.isValid).toBe(false);
    expect(result.errors.password).toBe('Password must be at least 6 characters.');
  });

  it('passes valid credentials', () => {
    const result = validateCredentials('scholar@nitk.edu.in', 'securepass123');
    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual({});
  });
});
