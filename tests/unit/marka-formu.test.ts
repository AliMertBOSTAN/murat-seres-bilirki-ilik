import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MarkaRenkTipGirisi } from '@/components/MarkaRenkTipGirisi'
import { normalizeCase } from '@/model/case'
import { useCaseStore } from '@/store/caseStore'

describe('Marka formu: eski model yılı', () => {
  const yil = (a: object) => {
    const c = normalizeCase({ araclar: [a] } as never)
    useCaseStore.setState({ caseData: c }); useCaseStore.getInitialState().caseData = c
    return /name="mrt-modelYili"[^>]*value="([^"]*)"|value="([^"]*)"[^>]*name="mrt-modelYili"/.exec(renderToStaticMarkup(createElement(MarkaRenkTipGirisi, { idx: 0, label: 'Marka' })))!.slice(1).find((x) => x !== undefined)
  }
  it('eski kutudaki yıl formda görünür; formdaki yıl varsa o geçerlidir', () => {
    expect(yil({ modelYili: 2018 })).toBe('2018')
    expect(yil({ modelYili: 2018, markaRenkTipAyrinti: { modelYili: 2020 } })).toBe('2020')
    expect(yil({})).toBe('')
  })
})
