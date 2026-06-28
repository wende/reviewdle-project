/**
 * CSV Loader Module
 * Loads and indexes the Letterboxd reviews CSV at server startup.
 * Expected CSV columns: movie_title, movie_year, reviewer, rating, review_text
 */

import fs from "fs";
import path from "path";
import Papa from "papaparse";

export interface Review {
  movieTitle: string;
  movieYear?: number;
  reviewer: string;
  rating: number;
  reviewText: string;
  upvotes?: number;
}

export interface FilmData {
  title: string;
  year?: number;
  normalizedTitle: string;
  reviews: Review[];
}

// In-memory stores
const filmIndex = new Map<string, FilmData>();
const eligibleFilmKeys: string[] = [];
let isLoaded = false;
let totalReviews = 0;
let totalFilms = 0;

/**
 * Normalize a title for comparison:
 * - lowercase
 * - strip leading "the "
 * - remove punctuation
 * - collapse whitespace
 */
export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/^the\s+/i, "")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Check if a review is valid (not empty, not emoji-only, more than 2 words)
 */
function isValidReview(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const words = trimmed.split(/\s+/);
  if (words.length < 3) return false;
  // Check if emoji-only
  if (/^[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\s]+$/u.test(trimmed)) return false;
  return true;
}

/**
 * Load CSV from the data directory
 */
export function loadCSV(csvPath?: string): void {
  if (isLoaded) return;

  const dataDir = path.resolve(process.cwd(), "public", "data");
  const filePath = csvPath || path.join(dataDir, "letterboxd-reviews.csv");

  if (!fs.existsSync(filePath)) {
    console.warn(`[CSV Loader] CSV not found at ${filePath}. Creating mock data for development.`);
    loadMockData();
    return;
  }

  console.log(`[CSV Loader] Loading CSV from ${filePath}...`);
  const fileContent = fs.readFileSync(filePath, "utf-8");

  const result = Papa.parse(fileContent, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
  });

  if (result.errors.length > 0) {
    console.warn(`[CSV Loader] Parse errors:`, result.errors.slice(0, 5));
  }

  // Group reviews by normalized title
  const rawFilms = new Map<string, { title: string; year?: number; reviews: Review[] }>();

  for (const row of result.data as Record<string, unknown>[]) {
    const title = String(row["movie_title"] || row["film"] || row["title"] || "").trim();
    const year = row["movie_year"] || row["year"] ? Number(row["movie_year"] || row["year"]) : undefined;
    const reviewer = String(row["reviewer"] || row["user"] || row["reviewer_name"] || "Anonymous").trim();
    const rating = Number(row["rating"] || row["stars"] || 0);
    const reviewText = String(row["review_text"] || row["review"] || row["text"] || "").trim();
    const upvotes = row["upvotes"] ? Number(row["upvotes"]) : undefined;

    if (!title || !reviewText) continue;

    const normalized = normalizeTitle(title);
    if (!normalized) continue;

    if (!rawFilms.has(normalized)) {
      rawFilms.set(normalized, { title, year, reviews: [] });
    }

    rawFilms.get(normalized)!.reviews.push({
      movieTitle: title,
      movieYear: year,
      reviewer,
      rating,
      reviewText,
      upvotes,
    });
    totalReviews++;
  }

  // Build film index with sorted reviews
  for (const [normalizedTitle, data] of rawFilms) {
    const validReviews = data.reviews.filter((r) => isValidReview(r.reviewText));

    if (validReviews.length >= 5) {
      // Sort: upvoted first, then longest
      validReviews.sort((a, b) => {
        const upvoteDiff = (b.upvotes || 0) - (a.upvotes || 0);
        if (upvoteDiff !== 0) return upvoteDiff;
        return b.reviewText.length - a.reviewText.length;
      });

      filmIndex.set(normalizedTitle, {
        title: data.title,
        year: data.year,
        normalizedTitle,
        reviews: validReviews,
      });
      eligibleFilmKeys.push(normalizedTitle);
      totalFilms++;
    }
  }

  isLoaded = true;
  console.log(
    `[CSV Loader] Loaded ${totalReviews} reviews for ${rawFilms.size} films. ${totalFilms} films eligible (>=5 reviews).`
  );
}

/**
 * Load mock data for development when no CSV is present
 */
function loadMockData(): void {
  const mockFilms: { title: string; year?: number; reviews: Review[] }[] = [
    {
      title: "The Shawshank Redemption",
      year: 1994,
      reviews: [
        { movieTitle: "The Shawshank Redemption", movieYear: 1994, reviewer: "user1", rating: 5, reviewText: "Hope is a good thing, maybe the best of things. This film captures the human spirit in the most dire circumstances. Tim Robbins and Morgan Freeman deliver performances that stay with you forever." },
        { movieTitle: "The Shawshank Redemption", movieYear: 1994, reviewer: "user2", rating: 5, reviewText: "The way Andy crawls through sewage and emerges free is the most powerful metaphor for perseverance ever put on film. Absolutely masterful storytelling." },
        { movieTitle: "The Shawshank Redemption", movieYear: 1994, reviewer: "user3", rating: 5, reviewText: "I have watched this movie at least twenty times and it never fails to move me. The friendship between Andy and Red is beautifully portrayed." },
        { movieTitle: "The Shawshank Redemption", movieYear: 1994, reviewer: "user4", rating: 4, reviewText: "A prison drama that transcends its genre. The pacing is perfect, the score is haunting, and the ending is deeply satisfying." },
        { movieTitle: "The Shawshank Redemption", movieYear: 1994, reviewer: "user5", rating: 5, reviewText: "The opera scene where Andy locks himself in the warden's office and plays Mozart over the loudspeakers gives me chills every single time." },
        { movieTitle: "The Shawshank Redemption", movieYear: 1994, reviewer: "user6", rating: 5, reviewText: "Morgan Freeman's narration is iconic. His voice carries the entire film and makes every moment feel profound and meaningful." },
      ],
    },
    {
      title: "Inception",
      year: 2010,
      reviews: [
        { movieTitle: "Inception", movieYear: 2010, reviewer: "user1", rating: 5, reviewText: "Mind-bending in the best way possible. Nolan creates layers upon layers of reality that keep you guessing long after the credits roll." },
        { movieTitle: "Inception", movieYear: 2010, reviewer: "user2", rating: 4, reviewText: "The spinning top at the end is one of cinema's greatest mysteries. Is Cobb still dreaming? The ambiguity is brilliant." },
        { movieTitle: "Inception", movieYear: 2010, reviewer: "user3", rating: 5, reviewText: "A heist movie inside dreams inside dreams. The zero-gravity hallway fight scene is unlike anything I've ever seen." },
        { movieTitle: "Inception", movieYear: 2010, reviewer: "user4", rating: 4, reviewText: "Hans Zimmer's score with that deep brass BWAAAM sound has become iconic. The music alone elevates every scene." },
        { movieTitle: "Inception", movieYear: 2010, reviewer: "user5", rating: 5, reviewText: "Leonardo DiCaprio brings such emotional weight to Cobb. His grief over Mal drives the entire narrative in unexpected ways." },
        { movieTitle: "Inception", movieYear: 2010, reviewer: "user6", rating: 4, reviewText: "The concept of dream architecture is fascinating. Ellen Page's character Ariadne designing impossible spaces is pure visual delight." },
      ],
    },
    {
      title: "Parasite",
      year: 2019,
      reviews: [
        { movieTitle: "Parasite", movieYear: 2019, reviewer: "user1", rating: 5, reviewText: "A perfect blend of dark comedy and social thriller. Bong Joon-ho crafts a story about class warfare that is both entertaining and deeply unsettling." },
        { movieTitle: "Parasite", movieYear: 2019, reviewer: "user2", rating: 5, reviewText: "The basement reveal is one of the most shocking moments in modern cinema. I literally gasped in the theater." },
        { movieTitle: "Parasite", movieYear: 2019, reviewer: "user3", rating: 4, reviewText: "The way the poor family infiltrates the rich family's home is like watching a heist film, but the real crime is the system itself." },
        { movieTitle: "Parasite", movieYear: 2019, reviewer: "user4", rating: 5, reviewText: "The staircase scenes are pure visual poetry. Going up means wealth, going down means poverty. Every frame is carefully composed." },
        { movieTitle: "Parasite", movieYear: 2019, reviewer: "user5", rating: 5, reviewText: "The smell. That recurring theme of the poor family having a particular smell that the rich can detect. It's such a powerful metaphor." },
        { movieTitle: "Parasite", movieYear: 2019, reviewer: "user6", rating: 4, reviewText: "Deserved every Oscar it won. A film that works on multiple levels and rewards repeat viewings." },
      ],
    },
    {
      title: "The Dark Knight",
      year: 2008,
      reviews: [
        { movieTitle: "The Dark Knight", movieYear: 2008, reviewer: "user1", rating: 5, reviewText: "Heath Ledger's Joker is the greatest villain performance in cinema history. Every scene he's in is electric and terrifying." },
        { movieTitle: "The Dark Knight", movieYear: 2008, reviewer: "user2", rating: 5, reviewText: "An agent of chaos. The Joker doesn't want money or power, he just wants to prove that everyone is as ugly as him when pushed." },
        { movieTitle: "The Dark Knight", movieYear: 2008, reviewer: "user3", rating: 4, reviewText: "The ferry scene is one of the most tense sequences ever filmed. Two boats, two detonators, one impossible choice." },
        { movieTitle: "The Dark Knight", movieYear: 2008, reviewer: "user4", rating: 5, reviewText: "This is not a superhero movie. It's a crime thriller that happens to have Batman in it. Nolan elevated the genre completely." },
        { movieTitle: "The Dark Knight", movieYear: 2008, reviewer: "user5", rating: 5, reviewText: "The pencil trick. I still can't believe they pulled that off. Ledger's commitment to the character was absolute." },
        { movieTitle: "The Dark Knight", movieYear: 2008, reviewer: "user6", rating: 4, reviewText: "Gotham City feels like a real place with real problems. The corruption, the desperation, the moral decay. It's all so vivid." },
      ],
    },
    {
      title: "Pulp Fiction",
      year: 1994,
      reviews: [
        { movieTitle: "Pulp Fiction", movieYear: 1994, reviewer: "user1", rating: 5, reviewText: "Tarantino's non-linear storytelling changed cinema forever. The way the narratives intertwine is pure genius." },
        { movieTitle: "Pulp Fiction", movieYear: 1994, reviewer: "user2", rating: 5, reviewText: "Royale with Cheese. Ezekiel 25:17. The adrenaline shot to the heart. Every scene is quotable and unforgettable." },
        { movieTitle: "Pulp Fiction", movieYear: 1994, reviewer: "user3", rating: 4, reviewText: "Samuel L. Jackson as Jules is a force of nature. His transformation by the end is one of the best character arcs ever written." },
        { movieTitle: "Pulp Fiction", movieYear: 1994, reviewer: "user4", rating: 5, reviewText: "The dance scene at Jack Rabbit Slim's is iconic. Travolta and Thurman moving to Chuck Berry is pure cinematic joy." },
        { movieTitle: "Pulp Fiction", movieYear: 1994, reviewer: "user5", rating: 4, reviewText: "A film that rewards rewatches. Every time I see it I notice new connections between the different storylines." },
        { movieTitle: "Pulp Fiction", movieYear: 1994, reviewer: "user6", rating: 5, reviewText: "The briefcase. What's in it? The glowing light is never explained, and that's what makes it so compelling." },
      ],
    },
    {
      title: "Spirited Away",
      year: 2001,
      reviews: [
        { movieTitle: "Spirited Away", movieYear: 2001, reviewer: "user1", rating: 5, reviewText: "Hayao Miyazaki created a world so rich and imaginative that it makes our own feel dull by comparison." },
        { movieTitle: "Spirited Away", movieYear: 2001, reviewer: "user2", rating: 5, reviewText: "Chihiro's journey from a spoiled child to a brave young woman is beautiful. No Face is such a tragic figure." },
        { movieTitle: "Spirited Away", movieYear: 2001, reviewer: "user3", rating: 5, reviewText: "The bathhouse is one of the most vividly imagined locations in animation history. Every spirit is unique and memorable." },
        { movieTitle: "Spirited Away", movieYear: 2001, reviewer: "user4", rating: 4, reviewText: "The train scene where Chihiro rides with No Face and the river spirit is hauntingly beautiful. Pure Studio Ghibli magic." },
        { movieTitle: "Spirited Away", movieYear: 2001, reviewer: "user5", rating: 5, reviewText: "Haku's dragon form is gorgeous. The way he and Chihiro help each other remember their names is deeply moving." },
        { movieTitle: "Spirited Away", movieYear: 2001, reviewer: "user6", rating: 5, reviewText: "This film taught me that greed turns people into literal pigs. A powerful message wrapped in beautiful fantasy." },
      ],
    },
    {
      title: "The Matrix",
      year: 1999,
      reviews: [
        { movieTitle: "The Matrix", movieYear: 1999, reviewer: "user1", rating: 5, reviewText: "What if reality is just a simulation? This film posed that question in the most visually stunning way possible." },
        { movieTitle: "The Matrix", movieYear: 1999, reviewer: "user2", rating: 5, reviewText: "Bullet time changed action cinema forever. The lobby scene with Neo and Trinity is pure adrenaline." },
        { movieTitle: "The Matrix", movieYear: 1999, reviewer: "user3", rating: 4, reviewText: "The red pill or the blue pill. That choice has become one of the most referenced moments in pop culture history." },
        { movieTitle: "The Matrix", movieYear: 1999, reviewer: "user4", rating: 5, reviewText: "Keanu Reeves was perfect as Neo. His confusion and eventual acceptance of his destiny is compelling from start to finish." },
        { movieTitle: "The Matrix", movieYear: 1999, reviewer: "user5", rating: 4, reviewText: "The Wachowskis blended philosophy, anime, and Hong Kong action into something completely new. Groundbreaking." },
        { movieTitle: "The Matrix", movieYear: 1999, reviewer: "user6", rating: 5, reviewText: "Morpheus is the mentor we all wish we had. His calm wisdom in the face of impossible odds is inspiring." },
      ],
    },
    {
      title: "Interstellar",
      year: 2014,
      reviews: [
        { movieTitle: "Interstellar", movieYear: 2014, reviewer: "user1", rating: 5, reviewText: "A love story across space and time. The father-daughter bond transcends dimensions in the most emotional way." },
        { movieTitle: "Interstellar", movieYear: 2014, reviewer: "user2", rating: 5, reviewText: "The tesseract scene where Cooper is behind the bookshelf communicating through gravity broke me completely." },
        { movieTitle: "Interstellar", movieYear: 2014, reviewer: "user3", rating: 4, reviewText: "Hans Zimmer's organ score is transcendent. The music makes the vastness of space feel both beautiful and terrifying." },
        { movieTitle: "Interstellar", movieYear: 2014, reviewer: "user4", rating: 5, reviewText: "The time dilation on Miller's planet is brilliantly conceptualized. One hour there is seven years on Earth. Heartbreaking." },
        { movieTitle: "Interstellar", movieYear: 2014, reviewer: "user5", rating: 4, reviewText: "Anne Hathaway's speech about love being the only thing that transcends time and space is deeply moving." },
        { movieTitle: "Interstellar", movieYear: 2014, reviewer: "user6", rating: 5, reviewText: "The docking scene with the spinning Endurance station is the most tense and triumphant sequence Nolan has ever filmed." },
      ],
    },
    {
      title: "Fight Club",
      year: 1999,
      reviews: [
        { movieTitle: "Fight Club", movieYear: 1999, reviewer: "user1", rating: 5, reviewText: "The first rule of Fight Club is you do not talk about Fight Club. But I have to talk about how brilliant this film is." },
        { movieTitle: "Fight Club", movieYear: 1999, reviewer: "user2", rating: 5, reviewText: "Brad Pitt and Edward Norton are incredible together. The twist at the end recontextualizes everything you just watched." },
        { movieTitle: "Fight Club", movieYear: 1999, reviewer: "user3", rating: 4, reviewText: "A scathing critique of consumerism and toxic masculinity. Fincher's direction is dark, gritty, and hypnotic." },
        { movieTitle: "Fight Club", movieYear: 1999, reviewer: "user4", rating: 5, reviewText: "The IKEA catalog sequence is hilarious and depressing at the same time. Our possessions really do end up owning us." },
        { movieTitle: "Fight Club", movieYear: 1999, reviewer: "user5", rating: 4, reviewText: "Helena Bonham Carter as Marla brings such chaotic energy. She's the only one who sees through everything from the start." },
        { movieTitle: "Fight Club", movieYear: 1999, reviewer: "user6", rating: 5, reviewText: "We are all Jack's smirking revenge. This film gets more relevant with every passing year of consumer culture." },
      ],
    },
    {
      title: "Forrest Gump",
      year: 1994,
      reviews: [
        { movieTitle: "Forrest Gump", movieYear: 1994, reviewer: "user1", rating: 5, reviewText: "Life is like a box of chocolates. Tom Hanks gives one of the most endearing performances ever captured on film." },
        { movieTitle: "Forrest Gump", movieYear: 1994, reviewer: "user2", rating: 4, reviewText: "The way Forrest accidentally influences major historical events is both hilarious and oddly profound." },
        { movieTitle: "Forrest Gump", movieYear: 1994, reviewer: "user3", rating: 5, reviewText: "The bench scenes where Forrest tells his story to strangers are the heart of the film. Such a simple but powerful framing device." },
        { movieTitle: "Forrest Gump", movieYear: 1994, reviewer: "user4", rating: 4, reviewText: "Lieutenant Dan's arc from bitterness to acceptance is beautifully done. Gary Sinise is incredible." },
        { movieTitle: "Forrest Gump", movieYear: 1994, reviewer: "user5", rating: 5, reviewText: "Jenny's story adds such depth and sadness. She's the tragic counterpoint to Forrest's pure-hearted optimism." },
        { movieTitle: "Forrest Gump", movieYear: 1994, reviewer: "user6", rating: 4, reviewText: "Run Forrest run! That line has become iconic. The running montage across America is visually stunning." },
      ],
    },
    {
      title: "Goodfellas",
      year: 1990,
      reviews: [
        { movieTitle: "Goodfellas", movieYear: 1990, reviewer: "user1", rating: 5, reviewText: "As far back as I can remember, I always wanted to be a gangster. Scorsese's masterpiece of mob life is perfection." },
        { movieTitle: "Goodfellas", movieYear: 1990, reviewer: "user2", rating: 5, reviewText: "Ray Liotta's narration drives the entire film. The Copacabana tracking shot is one of cinema's greatest moments." },
        { movieTitle: "Goodfellas", movieYear: 1990, reviewer: "user3", rating: 4, reviewText: "Joe Pesci as Tommy is terrifying. The funny how scene is legendary for building tension through dialogue alone." },
        { movieTitle: "Goodfellas", movieYear: 1990, reviewer: "user4", rating: 5, reviewText: "The way Henry's life unravels in the final act is masterful. The paranoia and drug-fueled chaos is visceral." },
        { movieTitle: "Goodfellas", movieYear: 1990, reviewer: "user5", rating: 4, reviewText: "Robert De Niro as Jimmy is quietly menacing. He doesn't need to raise his voice to be the most dangerous person in the room." },
        { movieTitle: "Goodfellas", movieYear: 1990, reviewer: "user6", rating: 5, reviewText: "The montage of bodies being discovered while Piano Sonata plays is darkly comic and deeply disturbing." },
      ],
    },
    {
      title: "The Godfather",
      year: 1972,
      reviews: [
        { movieTitle: "The Godfather", movieYear: 1972, reviewer: "user1", rating: 5, reviewText: "I'm gonna make him an offer he can't refuse. Brando's performance is legendary for a reason." },
        { movieTitle: "The Godfather", movieYear: 1972, reviewer: "user2", rating: 5, reviewText: "The baptism scene intercut with the murders is the most powerful cross-cutting in film history. Pure genius editing." },
        { movieTitle: "The Godfather", movieYear: 1972, reviewer: "user3", rating: 5, reviewText: "Michael Corleone's transformation from war hero to ruthless don is the greatest character arc in cinema." },
        { movieTitle: "The Godfather", movieYear: 1972, reviewer: "user4", rating: 4, reviewText: "The opening wedding scene establishes the entire world of the Corleone family in a masterclass of storytelling." },
        { movieTitle: "The Godfather", movieYear: 1972, reviewer: "user5", rating: 5, reviewText: "Nino Rota's score is hauntingly beautiful. The main theme is instantly recognizable and perfectly captures the film's tone." },
        { movieTitle: "The Godfather", movieYear: 1972, reviewer: "user6", rating: 5, reviewText: "The restaurant scene where Michael shoots Sollozzo and McCluskey is one of the most suspenseful moments ever filmed." },
      ],
    },
  ];

  for (const film of mockFilms) {
    const normalized = normalizeTitle(film.title);
    const validReviews = film.reviews.filter((r) => isValidReview(r.reviewText));

    filmIndex.set(normalized, {
      title: film.title,
      year: film.year,
      normalizedTitle: normalized,
      reviews: validReviews,
    });
    eligibleFilmKeys.push(normalized);
    totalReviews += validReviews.length;
    totalFilms++;
  }

  isLoaded = true;
  console.log(`[CSV Loader] Loaded MOCK data: ${totalReviews} reviews across ${totalFilms} films.`);
}

/**
 * Get all eligible films (films with >=5 reviews)
 */
export function getEligibleFilms(): FilmData[] {
  return eligibleFilmKeys.map((key) => filmIndex.get(key)!).filter(Boolean);
}

/**
 * Get a specific film by normalized title
 */
export function getFilm(normalizedTitle: string): FilmData | undefined {
  return filmIndex.get(normalizedTitle);
}

/**
 * Get total counts
 */
export function getStats(): { totalReviews: number; totalFilms: number; eligibleFilms: number } {
  return { totalReviews, totalFilms, eligibleFilms: eligibleFilmKeys.length };
}

/**
 * Check if CSV is loaded
 */
export function csvIsLoaded(): boolean {
  return isLoaded;
}

/**
 * Get a random eligible film
 */
export function getRandomFilm(): FilmData {
  const key = eligibleFilmKeys[Math.floor(Math.random() * eligibleFilmKeys.length)];
  return filmIndex.get(key)!;
}

/**
 * Select the top N reviews from a film
 */
export function selectTopReviews(film: FilmData, count: number = 5): Review[] {
  return film.reviews.slice(0, count);
}

/**
 * Check if a guess matches a film title
 */
export function checkGuess(guess: string, targetNormalized: string): boolean {
  const normalizedGuess = normalizeTitle(guess);
  return normalizedGuess === targetNormalized;
}

/**
 * Calculate score based on reviews revealed
 */
export function calculateScore(reviewsRevealed: number, won: boolean): number {
  if (!won) return 0;
  const baseScores = [1000, 800, 600, 400, 200];
  return baseScores[Math.min(reviewsRevealed - 1, 4)] || 0;
}

/**
 * Generate shareable emoji grid
 */
export function generateShareGrid(
  guessHistory: { guess: string; correct: boolean; skipped: boolean }[],
  _won: boolean
): string {
  const emojis: string[] = guessHistory.map((g) => {
    if (g.correct) return "🟩";
    if (g.skipped) return "🟨";
    return "🟥";
  });

  while (emojis.length < 5) emojis.push("⬛");
  return emojis.join(" ");
}
