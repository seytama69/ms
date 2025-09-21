import { type User, type InsertUser, type Email, type InsertEmail, type Session, type InsertSession, users, emails, sessions } from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByGoogleId(googleId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;
  incrementUserEmailsProcessed(userId: string): Promise<void>;
  processEmailWithLimitCheck(userId: string, emailId: string, status: 'kept' | 'deleted'): Promise<{ success: boolean; limitReached: boolean; message: string; alreadyProcessed: boolean }>;

  // Email operations
  getEmailsByUserId(userId: string, status?: string): Promise<Email[]>;
  getEmailByGmailId(gmailId: string): Promise<Email | undefined>;
  createEmail(email: InsertEmail): Promise<Email>;
  updateEmail(id: string, updates: Partial<Email>): Promise<Email | undefined>;
  deleteUserEmails(userId: string): Promise<void>;

  // Session operations
  getActiveSession(userId: string): Promise<Session | undefined>;
  createSession(session: InsertSession): Promise<Session>;
  updateSession(id: string, updates: Partial<Session>): Promise<Session | undefined>;
}

export class DatabaseStorage implements IStorage {
  constructor() {}

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.googleId, googleId));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const [user] = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    return user || undefined;
  }

  async incrementUserEmailsProcessed(userId: string): Promise<void> {
    await db.update(users)
      .set({ 
        emailsProcessed: sql`${users.emailsProcessed} + 1`
      })
      .where(eq(users.id, userId));
  }

  async processEmailWithLimitCheck(userId: string, emailId: string, status: 'kept' | 'deleted'): Promise<{ success: boolean; limitReached: boolean; message: string; alreadyProcessed: boolean }> {
    return await db.transaction(async (trx) => {
      // Vérifier la limite en mode transaction avec verrou utilisateur
      const [user] = await trx.select().from(users).where(eq(users.id, userId)).for('update');
      
      if (!user) {
        return { success: false, limitReached: false, message: "User not found", alreadyProcessed: false };
      }

      // Vérifier si l'utilisateur a atteint la limite
      if (user.subscriptionStatus !== 'active' && user.emailsProcessed >= user.emailsLimit) {
        return { success: false, limitReached: true, message: "Email processing limit reached", alreadyProcessed: false };
      }

      // Mise à jour conditionnelle : seulement si l'email est en status 'pending'
      const updateResult = await trx.update(emails)
        .set({ 
          status,
          processedAt: new Date()
        })
        .where(and(
          eq(emails.gmailId, emailId),
          eq(emails.userId, userId),
          eq(emails.status, 'pending')
        ));

      // Vérifier si l'email a été trouvé et mis à jour
      if (updateResult.rowCount === 0) {
        // Vérifier si l'email existe mais n'est pas 'pending'
        const [existingEmail] = await trx.select().from(emails).where(
          and(eq(emails.gmailId, emailId), eq(emails.userId, userId))
        );
        
        if (!existingEmail) {
          return { success: false, limitReached: false, message: "Email not found", alreadyProcessed: false };
        } else {
          return { success: false, limitReached: false, message: "Email already processed", alreadyProcessed: true };
        }
      }

      // Incrémenter le compteur d'emails traités seulement si l'email a été mis à jour
      await trx.update(users)
        .set({ 
          emailsProcessed: sql`${users.emailsProcessed} + 1`
        })
        .where(eq(users.id, userId));

      return { success: true, limitReached: false, message: `Email ${status} successfully`, alreadyProcessed: false };
    });
  }

  async getEmailsByUserId(userId: string, status?: string): Promise<Email[]> {
    const whereConditions = status 
      ? and(eq(emails.userId, userId), eq(emails.status, status))
      : eq(emails.userId, userId);
    
    return await db.select().from(emails)
      .where(whereConditions)
      .orderBy(desc(emails.timestamp));
  }

  async getEmailByGmailId(gmailId: string): Promise<Email | undefined> {
    const [email] = await db.select().from(emails).where(eq(emails.gmailId, gmailId));
    return email || undefined;
  }

  async createEmail(insertEmail: InsertEmail): Promise<Email> {
    const [email] = await db.insert(emails).values({
      ...insertEmail,
      id: insertEmail.gmailId // Use Gmail ID as our primary key
    }).returning();
    return email;
  }

  async updateEmail(id: string, updates: Partial<Email>): Promise<Email | undefined> {
    const updateData = { ...updates };
    if (updates.status && updates.status !== 'pending') {
      updateData.processedAt = new Date();
    }
    
    const [email] = await db.update(emails).set(updateData).where(eq(emails.id, id)).returning();
    return email || undefined;
  }

  async deleteUserEmails(userId: string): Promise<void> {
    await db.delete(emails).where(eq(emails.userId, userId));
  }

  async getActiveSession(userId: string): Promise<Session | undefined> {
    const [session] = await db.select().from(sessions).where(eq(sessions.userId, userId));
    return session || undefined;
  }

  async createSession(insertSession: InsertSession): Promise<Session> {
    const [session] = await db.insert(sessions).values(insertSession).returning();
    return session;
  }

  async updateSession(id: string, updates: Partial<Session>): Promise<Session | undefined> {
    const [session] = await db.update(sessions).set(updates).where(eq(sessions.id, id)).returning();
    return session || undefined;
  }
}

export const storage = new DatabaseStorage();
