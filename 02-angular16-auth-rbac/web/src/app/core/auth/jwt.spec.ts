import { decodeJwtPayload, isExpired, MS_ROLE_CLAIM, rolesFromPayload } from './jwt';
import { fakeJwt } from '../../testing/test-helpers';

describe('jwt helpers', () => {
  it('decodes a base64url payload including non-ASCII characters', () => {
    const token = fakeJwt({ sub: 'bob', name: 'Bjørn Müller', role: 'Manager' });
    const payload = decodeJwtPayload(token);
    expect(payload?.sub).toBe('bob');
    expect(payload?.name).toBe('Bjørn Müller');
  });

  it('returns null for malformed tokens', () => {
    expect(decodeJwtPayload('')).toBeNull();
    expect(decodeJwtPayload('abc')).toBeNull();
    expect(decodeJwtPayload('a.%%%.c')).toBeNull();
    expect(decodeJwtPayload(null)).toBeNull();
  });

  it('normalizes a single role string and a role array', () => {
    expect(rolesFromPayload({ role: 'Admin' })).toEqual(['Admin']);
    expect(rolesFromPayload({ role: ['Admin', 'Manager'] })).toEqual(['Admin', 'Manager']);
    expect(rolesFromPayload({})).toEqual([]);
    expect(rolesFromPayload(null)).toEqual([]);
  });

  it('falls back to the long Microsoft role claim type', () => {
    expect(rolesFromPayload({ [MS_ROLE_CLAIM]: 'User' })).toEqual(['User']);
  });

  it('detects expiry', () => {
    const now = Date.now();
    expect(isExpired({ exp: Math.floor(now / 1000) - 1 }, now)).toBeTrue();
    expect(isExpired({ exp: Math.floor(now / 1000) + 60 }, now)).toBeFalse();
    expect(isExpired({ exp: Math.floor(now / 1000) + 10 }, now, 30)).toBeTrue(); // with skew
    expect(isExpired({}, now)).toBeTrue();
  });
});
