import { fechaLocal } from './fechas';

describe('fechaLocal', () => {
  afterEach(() => vi.useRealTimers());

  it('da el día del dispositivo, no el de UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 26, 23, 30));
    expect(fechaLocal()).toBe('2026-12-26');
    expect(fechaLocal(6)).toBe('2027-01-01');
  });
});
