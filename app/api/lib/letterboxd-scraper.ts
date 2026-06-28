/**
 * Letterboxd Scraper Module
 * Fetches a user's public watched list by scraping their Letterboxd profile.
 */

import * as cheerio from "cheerio";
import { normalizeTitle } from "./csv-loader";

export interface WatchedFilm {
  title: string;
  year?: number;
  normalizedTitle: string;
  posterUrl?: string;
}

interface CacheEntry {
  films: WatchedFilm[];
  timestamp: number;
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL = 60 * 60 * 1000;
const MAX_PAGES = 50;
const REQUEST_DELAY = 300;
const LETTERBOXD_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
type CheerioElement = Parameters<cheerio.CheerioAPI>[0];

export async function fetchWatchedList(username: string): Promise<WatchedFilm[]> {
  const cleanUsername = username.trim().toLowerCase();
  if (!cleanUsername || !/^[a-z0-9_-]+$/.test(cleanUsername)) {
    throw new Error("Invalid username. Only letters, numbers, hyphens and underscores allowed.");
  }

  const cached = cache.get(cleanUsername);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.films;
  }

  const profileUrl = `https://letterboxd.com/${cleanUsername}/films/`;
  const session = new LetterboxdSession();
  let profileHtml: string;

  try {
    const res = await session.fetchWithRetry(profileUrl, "https://letterboxd.com/");

    if (!res.ok) {
      if (res.status === 404) {
        throw new Error("Profile not found. Check your username spelling.");
      }
      throw new Error("Letterboxd returned an error. Try again later.");
    }

    profileHtml = await res.text();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    if (msg.includes("not found") || msg.includes("404")) {
      throw new Error("Profile not found. Check your username spelling.");
    }
    throw new Error("Cannot reach Letterboxd right now. Their servers may be blocking our request. Try playing with 'Any Film' mode instead.");
  }

  // Check for explicit private profile page
  if (
    profileHtml.includes("This profile is private") ||
    profileHtml.includes("This account is private")
  ) {
    throw new Error("That Letterboxd profile is private. Only public profiles work. Try playing with 'Any Film' mode instead.");
  }

  // Check for not-found page
  if (
    profileHtml.includes("Sorry, we can't find") ||
    profileHtml.includes("Page not found")
  ) {
    throw new Error("Profile not found. Check your username spelling.");
  }

  const $profile = cheerio.load(profileHtml);

  // Parse films — try multiple selectors
  const films: WatchedFilm[] = [];
  let pageFilms = parseFilmPage($profile);
  if (pageFilms.length === 0) {
    pageFilms = parseFilmPageAlternate($profile);
  }
  films.push(...pageFilms);

  // Detect pagination
  let totalPages = 1;
  const paginateLinks = $profile('.paginate-pages .paginate-page a, .paginate-pages > .page > a');
  if (paginateLinks.length > 0) {
    const pageNumbers = paginateLinks
      .map((_, el) => parseInt($profile(el).text(), 10))
      .get()
      .filter((n) => !isNaN(n));
    if (pageNumbers.length > 0) {
      totalPages = Math.min(Math.max(...pageNumbers), MAX_PAGES);
    }
  }

  // Fetch remaining pages
  for (let page = 2; page <= totalPages; page++) {
    await sleep(REQUEST_DELAY);
    try {
      const pageUrl = `https://letterboxd.com/${cleanUsername}/films/page/${page}/`;
      const referer = page === 2
        ? `https://letterboxd.com/${cleanUsername}/films/`
        : `https://letterboxd.com/${cleanUsername}/films/page/${page - 1}/`;
      const pageRes = await session.fetchWithRetry(pageUrl, referer);
      if (!pageRes.ok) {
        if (pageRes.status === 403 || pageRes.status === 429) {
          throw new Error("Letterboxd is blocking access to additional pages for this profile.");
        }
        continue;
      }
      const pageHtml = await pageRes.text();
      const $page = cheerio.load(pageHtml);
      let moreFilms = parseFilmPage($page);
      if (moreFilms.length === 0) {
        moreFilms = parseFilmPageAlternate($page);
      }
      films.push(...moreFilms);
      if (moreFilms.length === 0) break;
    } catch (err) {
      if (err instanceof Error && err.message.includes("blocking access to additional pages")) {
        throw new Error("Letterboxd blocked pagination for this profile, so we can only read the first page right now.");
      }
      throw new Error("Letterboxd blocked pagination for this profile, so we can only read the first page right now.");
    }
  }

  if (films.length === 0) {
    throw new Error("We couldn't read any films from that profile. The watchlist may be empty, or Letterboxd may be blocking our scraper. Try playing with 'Any Film' mode instead.");
  }

  cache.set(cleanUsername, { films, timestamp: Date.now() });
  return films;
}

/** Parse using the standard poster-container structure */
function parseFilmPage($: cheerio.CheerioAPI): WatchedFilm[] {
  const films: WatchedFilm[] = [];

  $('li.poster-container, li.griditem').each((_, el) => {
    const film = extractFilmFromElement($, el);
    if (film) films.push(film);
  });

  return films;
}

/** Alternative parser for different page layouts */
function parseFilmPageAlternate($: cheerio.CheerioAPI): WatchedFilm[] {
  const films: WatchedFilm[] = [];

  $('ul.poster-list li, .poster-list li, .react-component[data-component-class="LazyPoster"]').each((_, el) => {
    const film = extractFilmFromElement($, el);
    if (film) {
      films.push(film);
    }
  });

  return films;
}

function extractFilmFromElement(
  $: cheerio.CheerioAPI,
  el: CheerioElement,
): WatchedFilm | null {
  const $el = $(el);
  const $component = $el.is('.react-component')
    ? $el
    : $el.find('.react-component[data-component-class="LazyPoster"]').first();
  const $poster = $el.find('.film-poster').first();

  let title = $component.attr('data-item-full-display-name')?.trim()
    || $component.attr('data-item-name')?.trim()
    || $poster.attr('data-film-name')?.trim()
    || $el.find('img').attr('alt')?.trim()
    || '';

  let year: number | undefined;
  const modernYearMatch = title.match(/\((\d{4})\)\s*$/);
  if (modernYearMatch) {
    year = parseInt(modernYearMatch[1], 10);
    title = title.replace(/\s*\(\d{4}\)\s*$/, "").trim();
  }

  if (!title) {
    const slug = $component.attr('data-item-slug')
      || $poster.attr('data-film-slug')
      || '';
    title = slug.replace(/-/g, ' ').trim();
  }

  if (!year) {
    const releaseYear = $poster.attr('data-film-release-year');
    if (releaseYear) {
      year = parseInt(releaseYear, 10);
    }
  }

  if (!title) return null;

  return {
    title,
    year: isNaN(year!) ? undefined : year,
    normalizedTitle: normalizeTitle(title),
  };
}

class LetterboxdSession {
  private readonly cookies = new Map<string, string>();

  async fetchWithRetry(url: string, referer: string, maxRetries = 3): Promise<Response> {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const res = await fetch(url, {
          headers: this.createHeaders(referer),
          redirect: 'follow',
        });

        this.storeCookies(res.headers);

        if (res.status === 429 || res.status === 403) {
          const delay = Math.pow(2, attempt) * 800;
          await sleep(delay);
          continue;
        }

        return res;
      } catch {
        if (attempt === maxRetries - 1) throw new Error("Network request failed");
        await sleep(Math.pow(2, attempt) * 400);
      }
    }
    throw new Error("Max retries exceeded");
  }

  private createHeaders(referer: string): Record<string, string> {
    const headers: Record<string, string> = {
      'User-Agent': LETTERBOXD_USER_AGENT,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
      'Cache-Control': 'no-cache',
      'Pragma': 'no-cache',
      'Referer': referer,
      'Sec-CH-UA': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
      'Sec-CH-UA-Mobile': '?0',
      'Sec-CH-UA-Platform': '"Windows"',
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Fetch-User': '?1',
      'Upgrade-Insecure-Requests': '1',
    };
    const cookieHeader = this.cookieHeader();
    if (cookieHeader) {
      headers['Cookie'] = cookieHeader;
    }
    return headers;
  }

  private storeCookies(headers: Headers): void {
    for (const header of getSetCookieHeaders(headers)) {
      const [pair, ...attributes] = header.split(';');
      const separatorIndex = pair.indexOf('=');
      if (separatorIndex <= 0) continue;

      const name = pair.slice(0, separatorIndex).trim();
      const value = pair.slice(separatorIndex + 1).trim();
      const normalizedAttributes = attributes.map((attr) => attr.trim().toLowerCase());
      const isExpired = normalizedAttributes.includes('max-age=0')
        || normalizedAttributes.some((attr) => attr.startsWith('expires=') && Date.parse(attr.slice(8)) <= Date.now());

      if (isExpired) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  private cookieHeader(): string {
    return Array.from(this.cookies.entries())
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
  }
}

function getSetCookieHeaders(headers: Headers): string[] {
  const getSetCookie = (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  const directHeaders = getSetCookie?.call(headers);
  if (directHeaders?.length) {
    return directHeaders;
  }

  const combinedHeader = headers.get('set-cookie');
  if (!combinedHeader) return [];

  return combinedHeader.split(/,(?=\s*[^;,=\s]+=)/g).map((header) => header.trim());
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getCachedWatchedList(username: string): WatchedFilm[] | null {
  const cleanUsername = username.trim().toLowerCase();
  const cached = cache.get(cleanUsername);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.films;
  }
  return null;
}
