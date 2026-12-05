import { describe, expect, it } from 'vitest';
import { formatDay, formatNumericDay } from './labels.js';

describe('datas', () => {
  const year = new Date().getFullYear();

  it('mostra o ano só quando não é o atual', () => {
    expect(formatDay(`${year}-01-01`)).not.toContain(String(year));
    expect(formatDay(`${year + 1}-01-01`)).toContain(String(year + 1));
  });

  it('formata dia e mês em números para o gráfico estreito', () => {
    expect(formatNumericDay(`${year}-10-12`)).toBe('12/10');
  });
});
