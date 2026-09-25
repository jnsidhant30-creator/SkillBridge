import { describe, it, expect, vi } from 'vitest';

const mockFn = vi.fn();

describe('Test', () => {
  it('test', async () => {
    mockFn.mockRejectedValue({ code: 'auth/email-already-in-use' });
    try {
      await mockFn();
    } catch (error: any) {
      console.log('Caught type:', typeof error);
      console.log('Caught error:', error);
      console.log('Error code:', error?.code);
    }
  });
});
