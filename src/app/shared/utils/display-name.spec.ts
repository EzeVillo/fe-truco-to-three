import { describe, expect, it } from 'vitest';
import { displayNameOf } from './display-name';

describe('displayNameOf', () => {
  it('usa el username y, para invitados, el nombre que arma el backend', () => {
    expect(displayNameOf('ana', 'x')).toBe('ana');
    expect(displayNameOf(null, '12345678-abcd')).toBe('Invitado-12345678');
    expect(displayNameOf(null, null)).toBeNull();
  });
});
