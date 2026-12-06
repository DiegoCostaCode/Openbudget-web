import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PasswordResetState } from './password-reset-state';

describe('PasswordResetState', () => {
  let state: PasswordResetState;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    state = TestBed.inject(PasswordResetState);
  });

  it('stores resetToken strictly in memory and never touches web storage', () => {
    const localSetSpy = vi.spyOn(Storage.prototype, 'setItem');

    state.setResetToken('mem_only_token_xyz', 600);

    expect(state.resetToken()).toBe('mem_only_token_xyz');
    expect(state.hasValidResetToken()).toBe(true);
    expect(localSetSpy).not.toHaveBeenCalled();

    localSetSpy.mockRestore();
  });

  it('invalidates expired resetToken and clears all state cleanly', () => {
    const now = Date.now();
    state.prefillEmailFromLogin('  diego@openbudget.com  ');
    state.setResetToken('short_lived', 10);
    state.startResendCooldown(60);

    expect(state.email()).toBe('diego@openbudget.com');
    expect(state.emailPrefilledFromLogin()).toBe(true);
    expect(state.hasValidResetToken(now + 11_000)).toBe(false);
    expect(state.getRemainingCooldownSeconds(now + 15_000)).toBeGreaterThan(0);

    state.clearAll();
    expect(state.email()).toBe('');
    expect(state.resetToken()).toBeNull();
    expect(state.hasValidResetToken()).toBe(false);
    expect(state.getRemainingCooldownSeconds()).toBe(0);
  });
});
