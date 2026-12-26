import { KonumHaritasi } from '@/components/harita/KonumHaritasi'

/** Güneş modülü sayfasındaki harita: ortak KonumHaritasi (tıkla / sürükle ile kaza yeri) + araç yön okları ve güneş azimutu. */
export function KonumSecici({ konum, headings, sunAzimuth, onKonum, onHeading, il, ilce, aracAdlari }: { aracAdlari?: (string | undefined)[]; konum?: { lat: number; lon: number }; headings: (number | undefined)[]; sunAzimuth?: number; onKonum: (lat: number, lon: number) => void; onHeading: (i: number, h: number) => void; il?: string; ilce?: string }) {
  return <KonumHaritasi konum={konum} onKonum={onKonum} il={il} ilce={ilce} yonler={headings} aracAdlari={aracAdlari} onYon={onHeading} gunesAzimut={sunAzimuth} />
}
