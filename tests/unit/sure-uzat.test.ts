import { describe, it, expect } from 'vitest'
import { sureUzat } from '@/pages/ayarlar/KullanicilarPanel'

describe('hesap süresi hızlı uzatma', () => {
  const bugun = new Date(2026, 11, 7)
  it('süresiz / geçmiş son gün → bugünden itibaren', () => {
    expect(sureUzat('', 1, bugun)).toBe('2027-01-07')
    expect(sureUzat('2026-01-01', 12, bugun)).toBe('2027-12-07')
  })
  it('ileri son gün → o günden itibaren; ay sonu taşmaz', () => {
    expect(sureUzat('2027-03-15', 3, bugun)).toBe('2027-06-15')
    expect(sureUzat('2027-01-31', 1, bugun)).toBe('2027-02-28')
  })
})
