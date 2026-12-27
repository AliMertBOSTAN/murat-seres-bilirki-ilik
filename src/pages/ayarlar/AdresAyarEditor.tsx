/**
 * Ayarlar › Genel › Kaza yeri adresi ve konum: çevrimiçi adres arama (OpenStreetMap Nominatim) izni.
 * Değişiklik taslaktır; Yayın sekmesinden yayınlanınca tüm kullanıcılara uygulanır.
 */
import type { Settings } from '@/store/settingsStore'
import { adresAyarBirlestir } from '@/engine/adres'
import { Badge, Toggle } from '@/ui/primitives'

type U = (patch: Partial<Settings> | ((s: Settings) => Partial<Settings>)) => void

export function AdresAyarEditor({ settings, update }: { settings: Settings; update: U }) {
  const a = adresAyarBirlestir(settings.adres)
  return (
    <div className="kart space-y-3 p-4" id="adres-ayar">
      <h3 className="flex flex-wrap items-center gap-2 font-semibold text-lacivert">Kaza yeri adresi ve konum {a.cevrimiciArama ? <Badge tone="altin">çevrimiçi arama açık</Badge> : <Badge tone="yesil">yalnız yerel veri</Badge>}</h3>
      <Toggle checked={a.cevrimiciArama} onChange={(v) => update((s) => ({ adres: { ...adresAyarBirlestir(s.adres), cevrimiciArama: v } }))}
        label="Çevrimiçi adres aramasına izin ver (OpenStreetMap Nominatim): “Koordinattan adresi doldur” ve “Adresi haritada bul”" />
      <p className="text-[11px] text-gri">
        Açıkken bile istek yalnız bilirkişi düğmeye bastığında, bildirimle gönderilir: ters aramada kaza yerinin <b>koordinatı</b>, ileri aramada <b>cadde / sokak, no, mahalle, ilçe, il</b> metni
        yurt dışındaki OpenStreetMap Vakfı sunucusuna gider (kişi adı, dosya no vb. gönderilmez; saniyede en çok 1 istek). Kaza yeri bilgisi dosyayla ilişkilendirilebilir kişisel veri sayılabileceğinden
        varsayılan <b>kapalıdır</b>; kurumun KVKK değerlendirmesinden sonra açın. Kapalıyken il / ilçe seçimi, harita ortalama ve “Konumumu kullan” yerel çalışır.
        Harita altlığı (karolar) her durumda tile.openstreetmap.org'dan yüklenir.
      </p>
      <Toggle checked={a.egimHesabi} onChange={(v) => update((s) => ({ adres: { ...adresAyarBirlestir(s.adres), egimHesabi: v } }))}
        label="Koordinattan yaklaşık eğim hesabına ve krokiye yol getirmeye izin ver (açık harita verisi)" />
      <p className="text-[11px] text-gri">Yalnız bilirkişi düğmeye basınca çalışır. Kesin koordinat gönderilmez: kaza yerini içeren harita karesi (birkaç km) yurt dışındaki açık veri sunucularından indirilir (AWS Open Data — yükseklik, OpenFreeMap — yol hattı), hesap tarayıcıda yapılır.</p>
    </div>
  )
}
