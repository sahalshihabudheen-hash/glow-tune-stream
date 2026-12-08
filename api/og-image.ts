import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

/** Branded 1200x630 share artwork for Discord and other social previews. */
const decodeEntities = (s: string): string =>
  s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

const PRESET_COLORS = ['#ffd300', '#00f0ff', '#3b82f6', '#a855f7', '#ec4899', '#ef4444', '#10b981'];
const NYRA_BLUE = '#1688ff';
const NYRA_CYAN = '#35d5ff';

const pickColor = (hint: string, seed: string): string => {
  const clean = hint.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  return PRESET_COLORS[Math.abs(hash) % PRESET_COLORS.length];
};

const barHeights = (seed: string, count: number): number[] => {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
  return Array.from({ length: count }, (_, i) => {
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
    const random = ((hash >>> 0) % 1000) / 1000;
    const envelope = 0.45 + 0.55 * Math.sin((i / (count - 1)) * Math.PI);
    return Math.round(18 + random * 74 * envelope);
  });
};

const bestThumbnail = async (thumb: string): Promise<string> => {
  const match = thumb.match(/^https:\/\/i\.ytimg\.com\/vi\/([\w-]{11})\//);
  if (!match) return thumb;
  const hq720 = `https://i.ytimg.com/vi/${match[1]}/hq720.jpg`;
  try {
    const res = await fetch(hq720, { method: 'HEAD' });
    if (res.ok) return hq720;
  } catch {
    /* fall through */
  }
  return `https://i.ytimg.com/vi/${match[1]}/mqdefault.jpg`;
};

const loadFont = async (origin: string, file: string): Promise<ArrayBuffer | null> => {
  try {
    const { readFile } = await import('node:fs/promises');
    const { join } = await import('node:path');
    const buffer = await readFile(join(process.cwd(), 'public', 'fonts', file));
    return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
  } catch {
    /* Fall back to the deployed static font. */
  }
  try {
    const res = await fetch(`${origin}/fonts/${file}`);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
};

type Node = { type: string; props: Record<string, unknown> };
const el = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({
  type,
  props: { style: { display: 'flex', ...style }, children },
});

async function handler(req: Request) {
  const url = new URL(req.url);
  const query = (key: string) => url.searchParams.get(key) || '';
  const rawType = query('type').toLowerCase();
  const type = ['playlist', 'artist', 'album'].includes(rawType) ? rawType : 'song';
  const title = decodeEntities(query('title') || 'Great Music').slice(0, 120);
  const artist = decodeEntities(query('artist') || query('channel') || query('creator') || 'NYRA').slice(0, 80);
  const tracks = query('tracks');
  const id = query('id') || query('videoId');
  const bare = query('bare') === '1';
  const color = type === 'song' ? NYRA_BLUE : pickColor(query('color'), title + artist);
  const rawThumbnail = query('thumbnail') || query('artwork') || (id && type === 'song' ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '');

  const [art, bold, medium] = await Promise.all([
    rawThumbnail ? bestThumbnail(rawThumbnail) : Promise.resolve(''),
    loadFont(url.origin, 'Inter-800.woff'),
    loadFont(url.origin, 'Inter-500.woff'),
  ]);

  const subtitle = type === 'playlist'
    ? `${tracks ? `${tracks} tracks · ` : ''}Playlist`
    : type === 'album' ? `${artist} · Album` : type === 'artist' ? 'Artist' : artist;
  const cta = type === 'playlist' ? 'Open playlist' : type === 'artist' ? 'View artist' : type === 'album' ? 'Open album' : 'Open NYRA player';
  const titleSize = title.length <= 16 ? 58 : title.length <= 28 ? 50 : 42;
  const bars = barHeights(title + artist, 34);

  const brandMark = el('div', {
    width: 42, height: 42, borderRadius: 12, background: `${color}22`,
    border: `1px solid ${color}88`, alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  }, [
    el('div', { width: 4, height: 12, borderRadius: 2, background: NYRA_CYAN, marginRight: 3 }),
    el('div', { width: 4, height: 22, borderRadius: 2, background: color, marginRight: 3 }),
    el('div', { width: 4, height: 15, borderRadius: 2, background: NYRA_CYAN }),
  ]);

  const artBox = el('div', {
    width: 390, height: 390, flexShrink: 0, borderRadius: 30,
    overflow: 'hidden', background: '#12131c', border: `2px solid ${color}88`,
    alignItems: 'center', justifyContent: 'center',
  }, art
    ? { type: 'img', props: { src: art, width: 390, height: 390, style: { width: 390, height: 390, objectFit: 'cover' } } }
    : el('div', { fontSize: 190, color, fontWeight: 800 }, 'N'));

  const playButton = el('div', {
    width: 58, height: 58, borderRadius: 29, background: color,
    alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 28px ${color}66`,
  }, el('div', {
    width: 0, height: 0, marginLeft: 6, borderLeft: '20px solid #07080d',
    borderTop: '13px solid transparent', borderBottom: '13px solid transparent',
  }));

  const tree = el('div', {
    width: 1200, height: 630, position: 'relative', overflow: 'hidden',
    background: '#07080d', fontFamily: bold ? 'Inter' : 'sans-serif',
  }, [
    art && type !== 'song'
      ? { type: 'img', props: { src: art, width: 1200, height: 630, style: { position: 'absolute', top: 0, left: 0, width: 1200, height: 630, objectFit: 'cover', opacity: 0.24 } } }
      : el('div', {}),
    el('div', { position: 'absolute', top: 0, left: 0, width: 1200, height: 630, backgroundImage: 'linear-gradient(112deg, #07080d 4%, #0c111b 55%, #07080d 100%)' }),
    el('div', { position: 'absolute', top: -210, right: -120, width: 700, height: 700, backgroundImage: `radial-gradient(circle, ${color}30 0%, rgba(0,0,0,0) 70%)` }),
    el('div', { position: 'absolute', top: 0, left: 0, width: 1200, height: 5, backgroundImage: `linear-gradient(90deg, ${color}, ${NYRA_CYAN} 48%, rgba(0,0,0,0))` }),
    el('div', { position: 'relative', width: 1200, height: 630, padding: '0 64px', alignItems: 'center' }, [
      artBox,
      el('div', { flexDirection: 'column', marginLeft: 58, flex: 1, minWidth: 0 }, [
        el('div', { alignItems: 'center' }, [
          brandMark,
          el('div', { flexDirection: 'column', marginLeft: 14 }, [
            el('div', { color: '#ffffff', fontSize: 25, fontWeight: 800, letterSpacing: 2 }, 'NYRA'),
            el('div', { marginTop: 2, color: NYRA_CYAN, fontSize: 11, fontWeight: 700, letterSpacing: 3 }, 'FEEL THE PULSE'),
          ]),
          el('div', { marginLeft: 'auto', padding: '8px 12px', borderRadius: 999, background: '#ffffff0d', border: '1px solid #ffffff20', color: '#d8e8ff', fontSize: 11, fontWeight: 700, letterSpacing: 1.5 }, 'NOW PLAYING'),
        ]),
        el('div', { marginTop: 30, color: '#ffffff', fontSize: titleSize, fontWeight: 800, lineHeight: 1.08, lineClamp: 2 }, title),
        el('div', { marginTop: 12, color: '#b8c2d4', fontSize: 25, fontWeight: 500, lineClamp: 1 }, subtitle),
        el('div', { marginTop: 28, alignItems: 'flex-end', height: 70 },
          (bare ? [] : bars).map((height, index) => el('div', {
            width: 7, height: Math.round(height * 0.72), marginRight: 6, borderRadius: 4,
            background: index % 4 === 0 ? NYRA_CYAN : color,
            opacity: index % 3 === 0 ? 1 : index % 3 === 1 ? 0.72 : 0.48,
          }))),
        el('div', { marginTop: 24, alignItems: 'center' }, [
          playButton,
          el('div', { marginLeft: 18, color: '#ffffff', fontSize: 25, fontWeight: 800, letterSpacing: 1 }, cta),
        ]),
      ]),
    ]),
    el('div', { position: 'absolute', left: 64, bottom: 22, width: 1072, alignItems: 'center', color: '#a6b0c1', fontSize: 16, fontWeight: 600 },
      `NYRA MUSIC  •  MUSIC THAT MOVES WITH YOU  •  ${url.host}`),
  ]);

  const fonts = [
    ...(bold ? [{ name: 'Inter', data: bold, weight: 800 as const, style: 'normal' as const }] : []),
    ...(medium ? [{ name: 'Inter', data: medium, weight: 500 as const, style: 'normal' as const }] : []),
  ];

  try {
    if (!fonts.length) throw new Error('fonts unavailable');
    const svg = await satori(tree as never, { width: 1200, height: 630, fonts: fonts as never });
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
    return new Response(new Uint8Array(png), {
      headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400' },
    });
  } catch {
    return Response.redirect(rawThumbnail || `${url.origin}/headphones.png`, 302);
  }
}

export default { fetch: handler };
