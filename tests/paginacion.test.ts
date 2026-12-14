import { describe, expect, it } from 'vitest'
import { ajustarPagina, paginar, paginasVisibles, totalDePaginas } from '../app/utils/paginacion'

describe('paginación del panel', () => {
  it('calcula total de páginas y ajusta páginas fuera de rango', () => {
    expect(totalDePaginas(0, 15)).toBe(1)
    expect(totalDePaginas(15, 15)).toBe(1)
    expect(totalDePaginas(16, 15)).toBe(2)
    expect(ajustarPagina(0, 40, 15)).toBe(1)
    expect(ajustarPagina(9, 40, 15)).toBe(3)
    expect(ajustarPagina(Number.NaN, 40, 15)).toBe(1)
  })

  it('corta la porción correcta de elementos por página', () => {
    const items = Array.from({ length: 35 }, (_, i) => i + 1)
    expect(paginar(items, 1, 15)).toHaveLength(15)
    expect(paginar(items, 2, 15)[0]).toBe(16)
    expect(paginar(items, 3, 15)).toEqual([31, 32, 33, 34, 35])
    expect(paginar(items, 99, 15)).toEqual([31, 32, 33, 34, 35])
  })

  it('genera secuencia compacta con puntos suspensivos', () => {
    expect(paginasVisibles(1, 5)).toEqual([1, 2, 3, 4, 5])
    expect(paginasVisibles(1, 12)).toEqual([1, 2, 3, 4, '…', 12])
    expect(paginasVisibles(3, 12)).toEqual([1, 2, 3, 4, '…', 12])
    expect(paginasVisibles(6, 12)).toEqual([1, '…', 5, 6, 7, '…', 12])
    expect(paginasVisibles(10, 12)).toEqual([1, '…', 9, 10, 11, 12])
    expect(paginasVisibles(12, 12)).toEqual([1, '…', 9, 10, 11, 12])
  })
})
