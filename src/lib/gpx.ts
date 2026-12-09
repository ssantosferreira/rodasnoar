import { XMLParser } from 'fast-xml-parser';

export interface Ponto {
  lat: number;
  lon: number;
  ele?: number;
  time?: number;
}

export interface Percurso {
  /** Endereço do ficheiro GPX, pronto para usar num link */
  url: string;
  /** Pontos simplificados para desenhar o mapa: [lat, lon] */
  linha: [number, number][];
  distanciaKm: number;
  desnivelM: number | null;
  tempoMovimentoMin: number | null;
  velocidadeMediaKmh: number | null;
  altitudeMaxM: number | null;
  pontoMaisAlto: [number, number] | null;
  /** Caminho SVG (viewBox 0 0 600 110) com o perfil de altimetria */
  perfil: { linha: string; area: string } | null;
}

const asArray = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

function distanciaMetros(a: Ponto, b: Ponto): number {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function lerPontos(xml: string): Ponto[] {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '' });
  const doc = parser.parse(xml);
  const pontos: Ponto[] = [];
  for (const trk of asArray(doc?.gpx?.trk)) {
    for (const seg of asArray(trk?.trkseg)) {
      for (const p of asArray(seg?.trkpt)) {
        const lat = Number(p.lat);
        const lon = Number(p.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
        const ele = p.ele !== undefined ? Number(p.ele) : undefined;
        const time = p.time ? Date.parse(p.time) : undefined;
        pontos.push({
          lat,
          lon,
          ele: Number.isFinite(ele) ? ele : undefined,
          time: Number.isFinite(time) ? time : undefined,
        });
      }
    }
  }
  return pontos;
}

function amostrar<T>(lista: T[], max: number): T[] {
  if (lista.length <= max) return lista;
  const passo = (lista.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => lista[Math.round(i * passo)]);
}

// Os GPX são incluídos no próprio código durante a construção do site,
// para não depender do sistema de ficheiros de quem constrói (ex.: Cloudflare).
const ficheirosGpx = import.meta.glob('/public/gpx/**/*.gpx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const chave = (s: string) => {
  let v = s;
  try {
    v = decodeURIComponent(v);
  } catch {}
  return v.replace(/^\/+/, '').replace(/^public\//, '').normalize('NFC').toLowerCase();
};
const indiceGpx = new Map(
  Object.entries(ficheirosGpx).map(([caminho, xml]) => [chave(caminho), { caminho, xml }]),
);

function encontrarGpx(ficheiro: string): { url: string; xml: string } | null {
  const f = indiceGpx.get(chave(ficheiro));
  if (!f) return null;
  const relativo = f.caminho.replace(/^\/public\//, '');
  return { url: '/' + relativo.split('/').map(encodeURIComponent).join('/'), xml: f.xml };
}

/** Lê um ficheiro GPX guardado em /public (ex.: "/gpx/volta.gpx") e calcula as estatísticas. */
export async function lerPercurso(ficheiro: string | undefined): Promise<Percurso | null> {
  if (!ficheiro) return null;
  const gpx = encontrarGpx(ficheiro);
  if (gpx === null) {
    console.warn(`[gpx] Ficheiro não encontrado: ${ficheiro}`);
    return null;
  }
  const pontos = lerPontos(gpx.xml);
  if (pontos.length < 2) return null;

  // Distância acumulada e tempo em movimento
  const acumulado = [0];
  let tempoMovimentoMs = 0;
  let temTempo = true;
  for (let i = 1; i < pontos.length; i++) {
    const d = distanciaMetros(pontos[i - 1], pontos[i]);
    acumulado.push(acumulado[i - 1] + d);
    const t0 = pontos[i - 1].time;
    const t1 = pontos[i].time;
    if (t0 === undefined || t1 === undefined) {
      temTempo = false;
      continue;
    }
    const dt = t1 - t0;
    // Conta como movimento acima de 2 km/h; ignora pausas longas
    if (dt > 0 && d / (dt / 1000) > 2 / 3.6) tempoMovimentoMs += dt;
  }
  const distanciaM = acumulado[acumulado.length - 1];

  // Altimetria: suavizar antes de somar subidas, para não contar o "ruído" do GPS
  const comAltitude = pontos.every((p) => p.ele !== undefined);
  let desnivelM: number | null = null;
  let altitudeMaxM: number | null = null;
  let pontoMaisAlto: [number, number] | null = null;
  let perfil: Percurso['perfil'] = null;
  if (comAltitude) {
    const ele = pontos.map((p) => p.ele as number);
    const janela = 5;
    const suave = ele.map((_, i) => {
      const ini = Math.max(0, i - janela);
      const fim = Math.min(ele.length, i + janela + 1);
      let soma = 0;
      for (let j = ini; j < fim; j++) soma += ele[j];
      return soma / (fim - ini);
    });
    desnivelM = 0;
    for (let i = 1; i < suave.length; i++) {
      const delta = suave[i] - suave[i - 1];
      if (delta > 0) desnivelM += delta;
    }
    let iMax = 0;
    ele.forEach((e, i) => {
      if (e > ele[iMax]) iMax = i;
    });
    altitudeMaxM = ele[iMax];
    pontoMaisAlto = [pontos[iMax].lat, pontos[iMax].lon];

    const indices = amostrar(
      ele.map((_, i) => i),
      200,
    );
    const min = Math.min(...suave);
    const max = Math.max(...suave);
    const alcance = Math.max(max - min, 1);
    const coords = indices.map((i) => {
      const x = (acumulado[i] / distanciaM) * 600;
      const y = 100 - ((suave[i] - min) / alcance) * 85;
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    });
    const linha = 'M' + coords.join(' L');
    perfil = { linha, area: `${linha} L600 110 L0 110 Z` };
  }

  const tempoMovimentoMin = temTempo && tempoMovimentoMs > 0 ? tempoMovimentoMs / 60000 : null;

  return {
    url: gpx.url,
    linha: amostrar(pontos, 800).map((p) => [p.lat, p.lon]),
    distanciaKm: distanciaM / 1000,
    desnivelM,
    tempoMovimentoMin,
    velocidadeMediaKmh: tempoMovimentoMin ? distanciaM / 1000 / (tempoMovimentoMin / 60) : null,
    altitudeMaxM,
    pontoMaisAlto,
    perfil,
  };
}

export const formatar = {
  km: (v: number | null | undefined) =>
    v == null ? '—' : v.toLocaleString('pt-PT', { maximumFractionDigits: 1 }),
  inteiro: (v: number | null | undefined) =>
    v == null ? '—' : Math.round(v).toLocaleString('pt-PT'),
  duracao: (min: number | null | undefined) => {
    if (min == null) return '—';
    const h = Math.floor(min / 60);
    const m = Math.round(min % 60);
    return `${h} h ${String(m).padStart(2, '0')} min`;
  },
  data: (d: Date) =>
    d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }),
};

/** Extrai o ID de um link do YouTube (youtu.be, watch?v=, shorts, embed). */
export function idYoutube(url: string): string | null {
  const m = url.match(
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/,
  );
  return m ? m[1] : /^[\w-]{11}$/.test(url.trim()) ? url.trim() : null;
}
