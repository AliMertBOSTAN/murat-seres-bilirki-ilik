/**
 * UYAP Doküman Formatı (.udf) dışa aktarımı — UYAP Bilirkişi Portalı'nda "Mahkemeye Rapor Gönder" için rapor UYAP Editör'de
 * açılıp e-imza / m-imza ile imzalanmalıdır (rayp.adalet.gov.tr › Bilirkişi Portal Kullanımı). Bu dosya imzasız .udf üretir;
 * bilirkişi UYAP Doküman Editörü'nde açar, gözden geçirir, imzalar ve portaldan gönderir.
 *
 * Biçim (kamuya açık belgeler: UDF-Toolkit Docs.md; word-to-udf ve udfpdf kaynakları ile karşılaştırıldı):
 *   ZIP (Deflate) içinde tek `content.xml`:
 *   <template format_id="1.8">
 *     <content><![CDATA[ tüm düz metin (gövde, sonra altbilgi) ]]></content>
 *     <properties><pageFormat mediaSizeName="1" leftMargin=… (punto) paperOrientation="1" … /></properties>
 *     <elements resolver="hvl-default"> <paragraph>/<table>/<page-break/> … <footer> </elements>
 *     <styles> default + hvl-default </styles>
 *   </template>
 *   Elemanlar metni `startOffset` / `length` ile (KOD NOKTASI sayısı, bayt değil) gösterir. Resim: metinde U+FFFC, `<image imageData=base64>`.
 *   Boş paragraf U+200B. Tablo hücresinde paragraflar arasında '\n'. Renkler işaretli 32-bit ARGB.
 *
 * UYAP Editör'ün bu dosyayı nasıl dizdiği resmî olarak belgelenmemiştir: ilk kullanımda dosya UYAP Editör'de açılıp kontrol edilmelidir.
 * Bu modül `docx` kütüphanesine bağımlı değildir; aynı rapor modelini (lib/raporModeli) kullanır, bölüm sırası PDF / DOCX ile aynıdır.
 */
import { ciktiAdi } from './raporTuru'
import { raporModeli, type DocxBlok, type RaporOzeti } from './raporModeli'
import type { CaseData } from '@/model/case'
import type { EvaluatedCard } from '@/engine/selectors'
import type { Settings } from '@/store/settingsStore'
import type { RaporSecimi } from './rapor'
import { download } from './io'
import type { RaporMetin } from '@/modules/types'
import { gorselBilgisi, sigdir } from './ekler'
import { parcala, RENKLER, YAZI_TIPLERI } from './yaziBicimi'

export const UDF_FONT = 'Times New Roman'
/** A4, punto. Kenar boşlukları: sol 2,5 cm, sağ / üst / alt 2 cm. */
export const SAYFA = { genislik: 595.28, sol: 70.87, sag: 56.69, ust: 56.69, alt: 56.69 }
export const ICERIK_GENISLIGI = Math.round((SAYFA.genislik - SAYFA.sol - SAYFA.sag) * 100) / 100

export interface UdfParca { metin: string; kalin?: boolean; italik?: boolean; boyut?: number; altCizgi?: boolean; ustCizgi?: boolean; font?: string; /** RRGGBB */ renk?: string }
export interface UdfParagrafAyar { hiza?: 'sol' | 'orta' | 'sag' | 'iki-yana'; ustBosluk?: number; altBosluk?: number; boyut?: number }
export type GorselHaritasi = Map<string, ArrayBuffer | Uint8Array>

const HIZA = { sol: 0, orta: 1, sag: 2, 'iki-yana': 3 } as const
/** Kod noktası uzunluğu (UDF ofsetleri bayt / UTF-16 birimi değil, karakter sayar). */
export const uzunluk = (s: string) => [...s].length
/** XML 1.0'da yasak denetim karakterlerini atar (sekme ve satır sonu kalır). */
// eslint-disable-next-line no-control-regex
const temiz = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '').replace(/\r\n?/g, '\n')
const attr = (s: string | number) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const pt = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(Math.round(n * 100) / 100))
/** CDATA içinde "]]>" geçemez: bölünerek yazılır. */
const cdata = (s: string) => `<![CDATA[${s.split(']]>').join(']]]]><![CDATA[>')}]]>`

function base64(b: Uint8Array): string {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}

/** content.xml yazıcı: metin havuzu + eleman listesi, ofsetler kod noktası olarak izlenir. */
export class UdfYazici {
  private metin = ''
  private ofset = 0
  private elemanlar: string[] = []
  private altbilgi: string | null = null

  private ekle(s: string): number { const bas = this.ofset; this.metin += s; this.ofset += uzunluk(s); return bas }

  private parcaEleman(p: UdfParca, varsayilanBoyut: number): string {
    const s = temiz(p.metin)
    const bas = this.ekle(s)
    return `<content startOffset="${bas}" length="${uzunluk(s)}" family="${p.font ?? UDF_FONT}" size="${p.boyut ?? varsayilanBoyut}"${p.kalin ? ' bold="true"' : ''}${p.italik ? ' italic="true"' : ''}${p.altCizgi ? ' underline="true"' : ''}${p.ustCizgi ? ' strikethrough="true"' : ''}${p.renk ? ` foreground="${(0xff000000 | parseInt(p.renk, 16)) | 0}"` : ''} />`
  }

  private paragrafEleman(parcalar: UdfParca[], a: UdfParagrafAyar = {}, hucrede = false): string {
    const boyut = a.boyut ?? 11
    const dolu = parcalar.filter((p) => temiz(p.metin) !== '')
    const icerik = dolu.length
      ? dolu.map((p) => this.parcaEleman(p, boyut)).join('')
      : (() => { const bas = this.ekle(hucrede ? ' ' : '​'); return `<content startOffset="${bas}" length="1" family="${UDF_FONT}" size="${boyut}" />` })()
    const ek = `${a.ustBosluk ? ` SpaceAbove="${pt(a.ustBosluk)}"` : ''}${a.altBosluk ? ` SpaceBelow="${pt(a.altBosluk)}"` : ''}`
    return `<paragraph Alignment="${HIZA[a.hiza ?? 'sol']}" LeftIndent="0.0" RightIndent="0.0"${ek}>${icerik}</paragraph>`
  }

  paragraf(parcalar: UdfParca[] | string, a: UdfParagrafAyar = {}): this {
    this.elemanlar.push(this.paragrafEleman(typeof parcalar === 'string' ? [{ metin: parcalar }] : parcalar, a))
    return this
  }

  /** Resimli paragraf (ortalı) ve altında etiket. */
  private resimEleman(veri: Uint8Array, w: number, h: number): string {
    const bas = this.ekle('￼')
    return `<image startOffset="${bas}" length="1" imageData="${base64(veri)}" width="${pt(w)}" height="${pt(h)}" />`
  }

  /**
   * Tablo. `genislikler` punto (toplamı içerik genişliği); hücre: paragraflar ya da resim + etiket.
   * kenarsiz: fotoğraf ızgarası gibi çizgisiz tablolar.
   */
  tablo(satirlar: UdfHucre[][], o: { genislikler?: number[]; kenarsiz?: boolean; baslikSatiri?: boolean } = {}): this {
    const sutun = Math.max(1, ...satirlar.map((r) => r.length))
    const g = o.genislikler && o.genislikler.length === sutun ? o.genislikler : Array.from({ length: sutun }, () => ICERIK_GENISLIGI / sutun)
    const kenar = o.kenarsiz ? 'borderNone' : 'borderCell'
    const rows = satirlar.map((r, i) => {
      const hucreler = Array.from({ length: sutun }, (_, j) => {
        const h = r[j] ?? { paragraflar: [[{ metin: '' }]] }
        const govde: string[] = []
        const paragraflar = h.paragraflar ?? []
        if (h.resim) {
          govde.push(`<paragraph Alignment="1" LeftIndent="0.0" RightIndent="0.0">${this.resimEleman(h.resim.veri, h.resim.w, h.resim.h)}</paragraph>`)
          if (paragraflar.length) this.ekle('\n')
        }
        paragraflar.forEach((p, k) => {
          govde.push(this.paragrafEleman(p, { boyut: 10, hiza: h.hiza }, true))
          if (k < paragraflar.length - 1) this.ekle('\n')
        })
        if (!govde.length) govde.push(this.paragrafEleman([], { boyut: 10 }, true))
        return `<cell${h.dolgu ? ` fillColor="${h.dolgu}"` : ''}${o.kenarsiz ? ' border="borderNone"' : ''}>${govde.join('')}</cell>`
      })
      return `<row rowName="row${i + 1}" rowType="${o.baslikSatiri && i === 0 ? 'headerRow' : 'dataRow'}">${hucreler.join('')}</row>`
    })
    this.elemanlar.push(`<table tableName="Tablo" columnCount="${sutun}" columnSpans="${g.map(pt).join(',')}" border="${kenar}">${rows.join('')}</table>`)
    return this
  }

  sayfaSonu(): this { if (this.elemanlar.length && this.elemanlar[this.elemanlar.length - 1] !== '<page-break />') this.elemanlar.push('<page-break />'); return this }

  /** Altbilgi (her sayfada): metni havuzun SONUNA yazılır, bu yüzden en son çağrılmalı (xml() içinde eklenir). */
  altbilgiYaz(metin: string): this { this.altbilgi = metin; return this }

  xml(): string {
    if (!this.elemanlar.length) this.paragraf('')
    let footer = ''
    if (this.altbilgi) {
      const s = temiz(this.altbilgi)
      const bas = this.ekle(s)
      footer = `\n<footer><paragraph Alignment="1" LeftIndent="0.0" RightIndent="0.0"><content startOffset="${bas}" length="${uzunluk(s)}" family="Courier New" size="7" /></paragraph></footer>`
    }
    return `<?xml version="1.0" encoding="UTF-8" ?>
<template format_id="1.8">
<content>${cdata(this.metin)}</content>
<properties><pageFormat mediaSizeName="1" leftMargin="${pt(SAYFA.sol)}" rightMargin="${pt(SAYFA.sag)}" topMargin="${pt(SAYFA.ust)}" bottomMargin="${pt(SAYFA.alt)}" paperOrientation="1" headerFOffset="20.0" footerFOffset="20.0" /></properties>
<elements resolver="hvl-default">
${this.elemanlar.join('\n')}${footer}
</elements>
<styles><style name="default" description="Geçerli" family="Dialog" size="12" bold="false" italic="false" foreground="-13421773" FONT_ATTRIBUTE_KEY="javax.swing.plaf.FontUIResource[family=Dialog,name=Dialog,style=plain,size=12]" /><style name="hvl-default" family="${UDF_FONT}" size="12" description="Gövde" /></styles>
</template>`
  }
}

export interface UdfHucre { paragraflar?: UdfParca[][]; resim?: { veri: Uint8Array; w: number; h: number }; hiza?: UdfParagrafAyar['hiza']; dolgu?: number }

/** Başlık satırı dolgusu (açık gri, işaretli ARGB). */
const BASLIK_DOLGU = (0xffeeeeee | 0)
/** Önizlemede verilen biçim (lib/yaziBicimi) UYAP özniteliklerine çevrilir */
const bicimliParca = (s: string, t: Omit<UdfParca, 'metin'>): UdfParca[] => {
  const ps = parcala(s)
  return ps.length ? ps.map((p) => ({ ...t, metin: p.metin, kalin: t.kalin || p.k, italik: t.italik || p.i, boyut: p.p ?? t.boyut, altCizgi: p.a, ustCizgi: p.u, font: p.f !== undefined ? YAZI_TIPLERI[p.f] : undefined, renk: p.r !== undefined ? RENKLER[p.r]?.kod : undefined })) : [{ ...t, metin: '' }]
}
const metinParcalari = (m: string | RaporMetin[], boyut: number, italik?: boolean): UdfParca[] =>
  (typeof m === 'string' ? [{ metin: m }] : m).flatMap((x) => bicimliParca(x.metin, { kalin: x.kalin, italik: x.italik || italik, boyut }))
const hucreMetni = (t: string, kalin = false): UdfHucre => ({ paragraflar: String(t ?? '').split('\n').map((s) => bicimliParca(s, { kalin })) })
/** Fotoğraf kutusu (iki sütunlu ızgarada), punto */
const FOTO_W = ICERIK_GENISLIGI / 2 - 14, FOTO_H = 200

/** Rapor modeli → content.xml. `gorseller`: ek fotoğraflarının baytları (JPEG / PNG gömülür; yoksa yer tutucu metin). */
export function udfIcerigi(bloklar: DocxBlok[], gorseller?: GorselHaritasi, damga?: string): string {
  const y = new UdfYazici()
  for (const b of bloklar) {
    switch (b.tur) {
      case 'kapak': y.paragraf([{ metin: b.metin, kalin: b.boyut === 'buyuk', boyut: b.boyut === 'buyuk' ? 16 : b.boyut === 'orta' ? 13 : 11 }], { hiza: 'orta', altBosluk: 4 }); break
      case 'bosluk': y.paragraf(''); break
      case 'sayfa-sonu': y.sayfaSonu(); break
      // UYAP Editör sayfa numarası alanı belgelenmediğinden içindekiler yalnız başlıkları sıralar
      case 'icindekiler':
        y.paragraf([{ metin: 'İÇİNDEKİLER', kalin: true, boyut: 13 }], { hiza: 'orta', altBosluk: 8 })
        for (const t of b.basliklar) y.paragraf([{ metin: t, kalin: true, boyut: 11 }], { altBosluk: 4 })
        break
      case 'baslik': y.paragraf([{ metin: b.metin, kalin: true, boyut: 13 }], { ustBosluk: 12, altBosluk: 6 }); break
      case 'altbaslik': y.paragraf([{ metin: b.metin, kalin: true, boyut: b.duzey === 3 ? 11 : 11.5 }], { ustBosluk: 8, altBosluk: 4 }); break
      case 'paragraf': y.paragraf(metinParcalari(b.metin, b.kucuk ? 8 : 11, b.italik), { hiza: b.hiza === 'sag' ? 'sag' : b.kucuk ? 'sol' : 'iki-yana', altBosluk: 4 }); break
      case 'tablo': {
        const sutun = Math.max(b.basliklar?.length ?? 0, ...b.satirlar.map((r) => r.length), 1)
        const genislikler = b.etiketSutunu && sutun === 2 ? [ICERIK_GENISLIGI * 0.3, ICERIK_GENISLIGI * 0.7] : undefined
        const satirlar: UdfHucre[][] = [
          ...(b.basliklar ? [b.basliklar.map((h) => ({ ...hucreMetni(h, true), dolgu: BASLIK_DOLGU }))] : []),
          ...b.satirlar.map((r) => Array.from({ length: sutun }, (_, i) => hucreMetni(r[i] ?? '', !!b.etiketSutunu && i === 0))),
        ]
        y.tablo(satirlar.length ? satirlar : [[hucreMetni('')]], { genislikler, baslikSatiri: !!b.basliklar })
        break
      }
      case 'gorseller': {
        const hucre = (o?: { id: string; etiket: string; w?: number; h?: number }): UdfHucre => {
          if (!o) return { paragraflar: [[{ metin: '' }]] }
          const ham = gorseller?.get(o.id)
          const bytes = ham ? (ham instanceof Uint8Array ? ham : new Uint8Array(ham)) : undefined
          const bilgi = bytes ? gorselBilgisi(bytes) : null
          const etiket = [{ metin: o.etiket, boyut: 9 }]
          if (bytes && bilgi && (bilgi.tur === 'jpg' || bilgi.tur === 'png')) {
            const { w, h } = sigdir(bilgi.w || o.w, bilgi.h || o.h, b.tek ? ICERIK_GENISLIGI - 14 : FOTO_W, b.tek ? 520 : FOTO_H)
            return { resim: { veri: bytes, w, h }, paragraflar: [etiket], hiza: 'orta' }
          }
          return { paragraflar: [[{ metin: bytes ? '(görsel biçimi UDF\'ye gömülemedi; JPEG / PNG olmalı)' : '(görsel bu cihazda bulunamadı)', italik: true, boyut: 9 }], etiket], hiza: 'orta' }
        }
        const satirlar: UdfHucre[][] = []
        if (b.tek) satirlar.push([hucre(b.ogeler[0])])
        else for (let i = 0; i < b.ogeler.length; i += 2) satirlar.push([hucre(b.ogeler[i]), hucre(b.ogeler[i + 1])])
        if (satirlar.length) y.tablo(satirlar, { kenarsiz: true })
        break
      }
    }
  }
  if (damga) y.altbilgiYaz(damga)
  return y.xml()
}

/** .udf (ZIP, Deflate, tek content.xml). jszip, docx kütüphanesiyle zaten pakette; yine de yalnız tıklanınca yüklenir. */
export async function udfPaketle(xml: string): Promise<Blob> {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  zip.file('content.xml', xml)
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/octet-stream' })
}

/** Dosya adı: dosya no'dan güvenli ad. */
export const udfDosyaAdi = (c: CaseData) => `${ciktiAdi(c)}.udf`

/** Raporu .udf olarak indirir (DOCX ile aynı model, aynı bölüm seçimi; `damga` her sayfanın altbilgisinde). */
export async function exportUdf(c: CaseData, summary: RaporOzeti, all: Map<string, EvaluatedCard>, settings: Settings, secim: RaporSecimi = { bolumler: {}, haricKartlar: new Set() }, gorseller?: GorselHaritasi, damga?: string) {
  download(udfDosyaAdi(c), await udfPaketle(udfIcerigi(raporModeli(c, summary, all, settings, secim), gorseller, damga)))
}
