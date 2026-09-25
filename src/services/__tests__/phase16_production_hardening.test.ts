import { describe, it, expect, vi } from 'vitest';
import { SecurityAudit } from '../../lib/securityAudit';
import { Observability } from '../../lib/observability';

describe('SkillBridge Phase 16: External Integrations & Production Hardening', () => {
  describe('1. Security Boundary & Role Claim Hardening', () => {
    it('strictly recognizes only the 3 canonical roles: STUDENT, INDUSTRY, INSTITUTION', () => {
      expect(SecurityAudit.isValidRole('STUDENT')).toBe(true);
      expect(SecurityAudit.isValidRole('INDUSTRY')).toBe(true);
      expect(SecurityAudit.isValidRole('INSTITUTION')).toBe(true);
      expect(SecurityAudit.isValidRole('ADMIN')).toBe(false);
      expect(SecurityAudit.isValidRole('SUPERUSER')).toBe(false);
      expect(SecurityAudit.isValidRole('GUEST')).toBe(false);
    });

    it('asserts caller ownership and throws security violation on UID mismatch', () => {
      expect(() => SecurityAudit.assertOwnership('usr-123', 'usr-123')).not.toThrow();
      expect(() => SecurityAudit.assertOwnership('usr-123', 'usr-456')).toThrowError(
        /Security Violation/
      );
    });

    it('detects unauthorized attempts to mutate authoritative institutional verification fields', () => {
      const studentAttempt = {
        name: 'Updated Name',
        isVerified: true,
      };
      expect(
        SecurityAudit.detectUnauthorizedVerificationMutation(studentAttempt, 'STUDENT')
      ).toBe(true);

      const institutionalUpdate = {
        isVerified: true,
        verifiedByInstitutionId: 'inst-001',
      };
      expect(
        SecurityAudit.detectUnauthorizedVerificationMutation(institutionalUpdate, 'INSTITUTION')
      ).toBe(false);

      const standardStudentEdit = {
        name: 'Updated Name',
        bio: 'Aspiring Cloud Engineer',
      };
      expect(
        SecurityAudit.detectUnauthorizedVerificationMutation(standardStudentEdit, 'STUDENT')
      ).toBe(false);
    });
  });

  describe('2. Data Privacy & Minimization (Public Passport Sanitization)', () => {
    it('strips private PII such as email, phone, and internal documents', () => {
      const rawStudentProfile = {
        uid: 'std-99',
        fullName: 'Jane Doe',
        email: 'jane.private@example.com',
        phone: '+91 9876543210',
        phoneNumber: '+91 9876543210',
        address: '123 Main St, Tech City',
        internalNotes: 'Flagged for special scholarship interview',
        degree: 'B.Tech',
        branch: 'Computer Science',
        readinessScore: 92,
      };

      const sanitized = SecurityAudit.sanitizeForPublicPassport(rawStudentProfile);

      expect(sanitized.fullName).toBe('Jane Doe');
      expect(sanitized.degree).toBe('B.Tech');
      expect(sanitized.readinessScore).toBe(92);
      expect((sanitized as any).email).toBeUndefined();
      expect((sanitized as any).phone).toBeUndefined();
      expect((sanitized as any).phoneNumber).toBeUndefined();
      expect((sanitized as any).address).toBeUndefined();
      expect((sanitized as any).internalNotes).toBeUndefined();
      expect(sanitized.sanitized).toBe(true);
    });
  });

  describe('3. Production Observability & Resilient Retry Mechanics', () => {
    it('records telemetry events to in-memory buffer', () => {
      Observability.logEvent('SECURITY', 'AUTHENTICATION_ATTEMPT', { method: 'custom_claim' }, 'usr-1');
      const events = Observability.getRecentEvents();
      expect(events.length).toBeGreaterThan(0);
      const lastEvent = events[events.length - 1];
      expect(lastEvent.category).toBe('SECURITY');
      expect(lastEvent.eventName).toBe('AUTHENTICATION_ATTEMPT');
      expect(lastEvent.userId).toBe('usr-1');
    });

    it('successfully retries failing operations with backoff', async () => {
      let attempts = 0;
      const failingOp = vi.fn(async () => {
        attempts++;
        if (attempts < 3) {
          throw new Error('Network timeout');
        }
        return 'success_payload';
      });

      const result = await Observability.withRetry(failingOp, {
        maxRetries: 4,
        initialDelayMs: 10,
        maxDelayMs: 50,
        contextName: 'TestNetworkFetch',
      });

      expect(result).toBe('success_payload');
      expect(attempts).toBe(3);
    });

    it('throws error when max retries are exhausted', async () => {
      const alwaysFails = vi.fn(async () => {
        throw new Error('Persistent 503 Service Unavailable');
      });

      await expect(
        Observability.withRetry(alwaysFails, {
          maxRetries: 2,
          initialDelayMs: 10,
          maxDelayMs: 30,
          contextName: 'ExhaustedTest',
        })
      ).rejects.toThrow('Persistent 503 Service Unavailable');
    });
  });
});
