import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  avatar: text("avatar"),
  googleId: text("google_id").notNull().unique(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  // Stripe fields pour abonnements
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  subscriptionStatus: text("subscription_status").default("free"), // free, active, cancelled
  // Compteurs d'emails
  emailsProcessed: integer("emails_processed").default(0),
  emailsLimit: integer("emails_limit").default(20), // 20 pour free, illimité pour premium
  createdAt: timestamp("created_at").defaultNow(),
});

export const emails = pgTable("emails", {
  id: varchar("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  gmailId: text("gmail_id").notNull(),
  threadId: text("thread_id").notNull(),
  subject: text("subject").notNull(),
  snippet: text("snippet"),
  sender: text("sender").notNull(),
  senderEmail: text("sender_email").notNull(),
  timestamp: timestamp("timestamp").notNull(),
  isUnread: boolean("is_unread").default(true),
  isStarred: boolean("is_starred").default(false),
  hasAttachment: boolean("has_attachment").default(false),
  labels: text("labels").array(),
  status: text("status").notNull().default("pending"), // pending, kept, deleted
  processedAt: timestamp("processed_at"),
});

export const sessions = pgTable("sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  totalEmails: integer("total_emails").default(0),
  processedEmails: integer("processed_emails").default(0),
  deletedEmails: integer("deleted_emails").default(0),
  keptEmails: integer("kept_emails").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertEmailSchema = createInsertSchema(emails).omit({
  id: true,
  processedAt: true,
});

export const insertSessionSchema = createInsertSchema(sessions).omit({
  id: true,
  createdAt: true,
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  emails: many(emails),
  sessions: many(sessions),
}));

export const emailsRelations = relations(emails, ({ one }) => ({
  user: one(users, {
    fields: [emails.userId],
    references: [users.id],
  }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertEmail = z.infer<typeof insertEmailSchema>;
export type Email = typeof emails.$inferSelect;
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type Session = typeof sessions.$inferSelect;
