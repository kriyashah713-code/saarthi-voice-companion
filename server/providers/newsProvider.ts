import type { NewsProvider } from './interfaces.ts';
import type { NewsArticle } from '../types.ts';
import { normalizeText } from '../../shared/textUtils.ts';

const SAMPLE_NEWS: NewsArticle[] = [
  {
    id: 'guj-1',
    category: 'gujarat',
    title: 'Sabarmati Riverfront Senior Wellness Walk Opens New Shaded Pavilions',
    summary: 'Ahmedabad Municipal Corporation inaugurated three shaded walking zones with drinking water and seating benches along the Sabarmati Riverfront for senior citizens.',
    source: 'Gujarat Samachar Digest (Demo)',
    publishedLabel: 'Today · 8:30 AM',
  },
  {
    id: 'guj-2',
    category: 'gujarat',
    title: 'Pleasant December Morning Temperatures Across Ahmedabad, Surat & Vadodara',
    summary: 'Morning temperatures dipped to 16°C across central Gujarat with clear sunny skies expected all week, ideal for morning walks and outdoor community gatherings.',
    source: 'IMD Gujarat Bulletin (Demo)',
    publishedLabel: 'Today · 7:45 AM',
  },
  {
    id: 'guj-3',
    category: 'gujarat',
    title: 'Gujarat State Transport Adds Priority Low-Floor Electric Buses',
    summary: 'Fifty new low-floor electric buses with senior citizen priority seating have started operating across major city routes in Ahmedabad and Rajkot.',
    source: 'Gujarat Today (Demo)',
    publishedLabel: 'Today · 9:15 AM',
  },
  {
    id: 'ind-1',
    category: 'india',
    title: 'Digital Life Certificate Camps Held Across Indian Post Offices',
    summary: 'India Post and pension welfare centres are running doorstep Jeevan Pramaan assistance camps throughout December for senior pensioners.',
    source: 'National Public Desk (Demo)',
    publishedLabel: 'Today · 10:00 AM',
  },
  {
    id: 'ind-2',
    category: 'india',
    title: 'ISRO Prepares Next Earth Observation Satellite Launch',
    summary: 'Indian space scientists completed final integration checks at Sriharikota for an upcoming weather and agriculture monitoring mission.',
    source: 'All India News Brief (Demo)',
    publishedLabel: 'Today · 11:00 AM',
  },
  {
    id: 'spt-1',
    category: 'sports',
    title: 'India Registers Strong Opening Day in Domestic Test Cricket',
    summary: 'Indian batters stitched together a patient 160-run partnership on a turning track while spinners kept tight control in the final session.',
    source: 'Sports Desk India (Demo)',
    publishedLabel: 'Today · 1:10 PM',
  },
  {
    id: 'spt-2',
    category: 'sports',
    title: 'Gujarat Badminton & Table Tennis Veterans Shine at National Meet',
    summary: 'Senior players from Ahmedabad and Surat won four medals in the masters category at the western zonal championship.',
    source: 'Sports Gujarat (Demo)',
    publishedLabel: 'Today · 12:20 PM',
  },
  {
    id: 'wth-1',
    category: 'weather',
    title: 'Clear Winter Skies & Gentle Breeze Across Western India',
    summary: 'Ahmedabad: 16°C morning, 28°C afternoon, clear skies, gentle north-easterly breeze. No rain expected for the next five days.',
    source: 'Weather Watch (Demo)',
    publishedLabel: 'Today · 6:00 AM',
  },
  {
    id: 'biz-1',
    category: 'business',
    title: 'Senior Citizen Savings Scheme Rates Remain Steady This Quarter',
    summary: 'Small savings schemes and senior citizen bank fixed deposit offerings continue to provide steady quarterly interest payouts.',
    source: 'Arth Samachar (Demo)',
    publishedLabel: 'Today · 9:40 AM',
  },
  {
    id: 'biz-2',
    category: 'business',
    title: 'Reserve Bank Highlights Senior-Friendly Doorstep Banking Guidelines',
    summary: 'Major public and private banks expanded doorstep cheque pickup and pension slip support for citizens aged 70 and above.',
    source: 'Finance Digest (Demo)',
    publishedLabel: 'Today · 11:15 AM',
  },
  {
    id: 'ent-1',
    category: 'entertainment',
    title: 'Classic 90s Hindi Melody Concert Series Announces Winter Tour',
    summary: 'Tribute concerts celebrating classic 1990s film melodies will visit Ahmedabad and Surat later this month.',
    source: 'Culture & Music (Demo)',
    publishedLabel: 'Today · 10:30 AM',
  },
];

function stripXmlTags(raw: string): string {
  return normalizeText(
    raw
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ')
  );
}

function parseRssItems(
  xml: string,
  category: NewsArticle['category']
): NewsArticle[] {
  if (!xml || typeof xml !== 'string') return [];
  const items: NewsArticle[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = itemRegex.exec(xml)) !== null && idx < 4) {
    const block = match[1] || '';
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
    const descMatch = block.match(/<description>([\s\S]*?)<\/description>/i);
    const sourceMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i);

    const title = stripXmlTags(titleMatch?.[1] || '');
    const rawDesc = stripXmlTags(descMatch?.[1] || '');
    const source = stripXmlTags(sourceMatch?.[1] || '') || 'Google News Live';

    if (title) {
      items.push({
        id: `live-${category}-${idx}`,
        category,
        title,
        summary: rawDesc && rawDesc.length > 20 ? rawDesc.slice(0, 220) : title,
        source,
        publishedLabel: 'Live · Today',
      });
      idx += 1;
    }
  }
  return items;
}

async function tryFetchLiveRss(category: NewsArticle['category']): Promise<NewsArticle[]> {
  const queryMap: Record<NewsArticle['category'], string> = {
    gujarat: 'Gujarat Ahmedabad news',
    india: 'India top news',
    sports: 'India cricket sports news',
    business: 'India economy senior citizen finance',
    weather: 'Gujarat Ahmedabad weather forecast',
    entertainment: 'Indian classical music culture news',
  };
  const q = encodeURIComponent(queryMap[category] || 'India news');
  const url = `https://news.google.com/rss/search?q=${q}&hl=en-IN&gl=IN&ceid=IN:en`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 900);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'SAARTHI-Senior-Companion/1.0' },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRssItems(xml, category);
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

const NEWS_CACHE = new Map<
  string,
  { articles: NewsArticle[]; sourceType: 'live' | 'demo'; expiresAt: number }
>();
const NEWS_CACHE_TTL_MS = 3 * 60 * 1000;

export function normalizeNewsArticles(
  raw: unknown,
  fallbackCategory: NewsArticle['category'] = 'gujarat'
): NewsArticle[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return SAMPLE_NEWS.filter((item) => item.category === fallbackCategory);
  }
  const clean = raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: normalizeText(item.id) || `news-${idx}`,
      category: (normalizeText(item.category).toLowerCase() || fallbackCategory) as NewsArticle['category'],
      title: normalizeText(item.title) || 'Daily News Update',
      summary: normalizeText(item.summary) || normalizeText(item.title) || 'Update available.',
      source: normalizeText(item.source) || 'SAARTHI News',
      publishedLabel: normalizeText(item.publishedLabel) || 'Today',
    }));
  return clean.length > 0 ? clean : SAMPLE_NEWS.filter((item) => item.category === fallbackCategory);
}

export class CuratedNewsProvider implements NewsProvider {
  readonly name = 'CuratedNewsProvider (Live + Safe Demo Fallback)';

  async getNewsWithMeta(category: string): Promise<{ articles: NewsArticle[]; sourceType: 'live' | 'demo' }> {
    const normalized = (normalizeText(category).toLowerCase() || 'gujarat') as NewsArticle['category'];
    const validCategory: NewsArticle['category'] =
      normalized === 'gujarat' ||
      normalized === 'india' ||
      normalized === 'sports' ||
      normalized === 'weather' ||
      normalized === 'business' ||
      normalized === 'entertainment'
        ? normalized
        : 'gujarat';

    const cached = NEWS_CACHE.get(validCategory);
    if (cached && cached.expiresAt > Date.now()) {
      return { articles: cached.articles, sourceType: cached.sourceType };
    }

    const liveItems = await tryFetchLiveRss(validCategory);
    if (liveItems.length > 0) {
      const result = {
        articles: normalizeNewsArticles(liveItems, validCategory),
        sourceType: 'live' as const,
      };
      NEWS_CACHE.set(validCategory, { ...result, expiresAt: Date.now() + NEWS_CACHE_TTL_MS });
      return result;
    }

    const demoMatches = SAMPLE_NEWS.filter((item) => item.category === validCategory);
    const fallback =
      demoMatches.length > 0
        ? demoMatches
        : SAMPLE_NEWS.filter((item) => item.category === 'gujarat' || item.category === 'india').slice(0, 3);

    const demoResult = {
      articles: normalizeNewsArticles(fallback, validCategory),
      sourceType: 'demo' as const,
    };
    NEWS_CACHE.set(validCategory, { ...demoResult, expiresAt: Date.now() + 30_000 });
    return demoResult;
  }

  async getNews(category: string): Promise<NewsArticle[]> {
    const res = await this.getNewsWithMeta(category);
    return res.articles;
  }
}
