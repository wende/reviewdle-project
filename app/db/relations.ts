import { relations } from "drizzle-orm";
import { users, localUsers, gameStates, scores } from "./schema";

export const usersRelations = relations(users, ({ many }) => ({
  gameStates: many(gameStates),
  scores: many(scores),
}));

export const localUsersRelations = relations(localUsers, ({ many }) => ({
  gameStates: many(gameStates),
  scores: many(scores),
}));

export const gameStatesRelations = relations(gameStates, ({ one }) => ({
  user: one(users, { fields: [gameStates.userId], references: [users.id] }),
}));

export const scoresRelations = relations(scores, ({ one }) => ({
  user: one(users, { fields: [scores.userId], references: [users.id] }),
}));
