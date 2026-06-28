import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  timestamp,
  int,
  boolean,
  json,
  bigint,
} from "drizzle-orm/mysql-core";

// ── OAuth users ──
export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  unionId: varchar("unionId", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  lastSignInAt: timestamp("lastSignInAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ── Local auth users ──
export const localUsers = mysqlTable("local_users", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 255 }).notNull().unique(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  displayName: varchar("display_name", { length: 255 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type LocalUser = typeof localUsers.$inferSelect;
export type InsertLocalUser = typeof localUsers.$inferInsert;

// ── Game states (active games) ──
export const gameStates = mysqlTable("game_states", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: "number", unsigned: true }),
  userType: varchar("user_type", { length: 20 }).notNull().default("anonymous"),
  letterboxdUsername: varchar("letterboxd_username", { length: 255 }).notNull(),
  targetMovieTitle: varchar("target_movie_title", { length: 255 }).notNull(),
  targetMovieYear: int("target_movie_year"),
  targetMovieNormalizedTitle: varchar("target_movie_normalized_title", { length: 255 }).notNull(),
  reviews: json("reviews").notNull(),
  currentReviewIndex: int("current_review_index").notNull().default(0),
  guessesUsed: int("guesses_used").notNull().default(0),
  guessHistory: json("guess_history").notNull(),
  status: mysqlEnum("status", ["playing", "won", "lost"]).default("playing").notNull(),
  score: int("score").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull().$onUpdate(() => new Date()),
});

export type GameState = typeof gameStates.$inferSelect;
export type InsertGameState = typeof gameStates.$inferInsert;

// ── Scores (completed games history) ──
export const scores = mysqlTable("scores", {
  id: serial("id").primaryKey(),
  userId: bigint("user_id", { mode: "number", unsigned: true }),
  userType: varchar("user_type", { length: 20 }).notNull().default("anonymous"),
  userDisplayName: varchar("user_display_name", { length: 255 }).notNull(),
  letterboxdUsername: varchar("letterboxd_username", { length: 255 }).notNull(),
  movieTitle: varchar("movie_title", { length: 255 }).notNull(),
  movieYear: int("movie_year"),
  reviewsRevealed: int("reviews_revealed").notNull(),
  score: int("score").notNull(),
  won: boolean("won").notNull(),
  guessHistory: json("guess_history").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Score = typeof scores.$inferSelect;
export type InsertScore = typeof scores.$inferInsert;

// ── Messages (contact form) ──
export const messages = mysqlTable("messages", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Message = typeof messages.$inferSelect;
export type InsertMessage = typeof messages.$inferInsert;
