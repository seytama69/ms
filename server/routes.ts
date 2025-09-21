import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { authService } from "./services/authService";
import { gmailService } from "./services/gmailService";
import session from "express-session";
import { insertUserSchema, insertEmailSchema } from "@shared/schema";
import Stripe from "stripe";

// Initialize Stripe
const stripeKey = process.env.TESTING_STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY;
if (!stripeKey) {
  throw new Error('Missing required Stripe secret: TESTING_STRIPE_SECRET_KEY or STRIPE_SECRET_KEY');
}
const stripe = new Stripe(stripeKey, {
  apiVersion: "2024-06-20",
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Session middleware
  app.use(session({
    secret: process.env.SESSION_SECRET || 'your-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { 
      secure: false,
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
  }));

  // Auth routes
  app.get("/api/auth/url", async (req, res) => {
    try {
      const authUrl = authService.getAuthUrl();
      res.json({ authUrl });
    } catch (error) {
      console.error("Error generating auth URL:", error);
      res.status(500).json({ message: "Failed to generate auth URL" });
    }
  });

  app.get("/api/auth/callback", async (req, res) => {
    try {
      const { code } = req.query;
      
      if (!code || typeof code !== 'string') {
        return res.status(400).json({ message: "Missing authorization code" });
      }

      const { tokens, userInfo } = await authService.exchangeCodeForTokens(code);
      
      if (!userInfo.id || !userInfo.email || !userInfo.name) {
        return res.status(400).json({ message: "Invalid user information" });
      }

      // Check if user exists
      let user = await storage.getUserByGoogleId(userInfo.id);
      
      if (!user) {
        // Create new user
        const newUser = await storage.createUser({
          email: userInfo.email,
          name: userInfo.name,
          avatar: userInfo.picture || null,
          googleId: userInfo.id,
          accessToken: tokens.access_token || null,
          refreshToken: tokens.refresh_token || null
        });
        user = newUser;
      } else {
        // Update existing user with new tokens
        user = await storage.updateUser(user.id, {
          accessToken: tokens.access_token || user.accessToken,
          refreshToken: tokens.refresh_token || user.refreshToken,
          avatar: userInfo.picture || user.avatar
        });
      }

      if (!user) {
        return res.status(500).json({ message: "Failed to create or update user" });
      }

      // Store user in session
      (req.session as any).userId = user.id;
      
      // Redirect to frontend
      res.redirect('/');
    } catch (error) {
      console.error("Auth callback error:", error);
      res.status(500).json({ message: "Authentication failed" });
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    try {
      req.session.destroy((err) => {
        if (err) {
          return res.status(500).json({ message: "Failed to logout" });
        }
        res.json({ message: "Logged out successfully" });
      });
    } catch (error) {
      console.error("Logout error:", error);
      res.status(500).json({ message: "Logout failed" });
    }
  });

  // User routes
  app.get("/api/user", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Don't send sensitive data
      const { accessToken, refreshToken, ...safeUser } = user;
      res.json(safeUser);
    } catch (error) {
      console.error("Get user error:", error);
      res.status(500).json({ message: "Failed to get user" });
    }
  });

  // Email routes
  app.get("/api/emails", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      const { search, sender, status } = req.query;
      
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.accessToken || !user.refreshToken) {
        return res.status(401).json({ message: "User not properly authenticated with Gmail" });
      }

      // Get emails from storage first
      let emails = await storage.getEmailsByUserId(userId, status as string || 'pending');
      
      // If no pending emails, fetch from Gmail
      if (emails.length === 0 && (status === 'pending' || !status)) {
        try {
          const gmailEmails = await gmailService.getEmails(user.accessToken, user.refreshToken, 200);
          
          // Clear old emails and store new ones
          await storage.deleteUserEmails(userId);
          
          for (const gmailEmail of gmailEmails) {
            // Clean and validate data before insertion
            const cleanEmail = {
              ...gmailEmail,
              userId,
              id: undefined,
              // Ensure boolean fields are actually booleans
              isUnread: gmailEmail.isUnread === true,
              isStarred: gmailEmail.isStarred === true,
              hasAttachment: gmailEmail.hasAttachment === true,
              // Ensure required fields are present
              snippet: gmailEmail.snippet || '',
              labels: gmailEmail.labels || []
            };
            
            await storage.createEmail(cleanEmail as any);
          }
          
          emails = await storage.getEmailsByUserId(userId, status as string || 'pending');
        } catch (gmailError) {
          console.error("Gmail fetch error:", gmailError);
          return res.status(500).json({ message: "Failed to fetch emails from Gmail" });
        }
      }
      
      // Apply search filters
      if (search) {
        const searchTerm = (search as string).toLowerCase();
        emails = emails.filter(email => 
          email.subject.toLowerCase().includes(searchTerm) ||
          email.sender.toLowerCase().includes(searchTerm) ||
          email.senderEmail.toLowerCase().includes(searchTerm) ||
          (email.snippet && email.snippet.toLowerCase().includes(searchTerm))
        );
      }
      
      if (sender) {
        const senderFilter = (sender as string).toLowerCase();
        emails = emails.filter(email => 
          email.sender.toLowerCase().includes(senderFilter) ||
          email.senderEmail.toLowerCase().includes(senderFilter)
        );
      }

      res.json(emails);
    } catch (error) {
      console.error("Get emails error:", error);
      res.status(500).json({ message: "Failed to get emails" });
    }
  });

  app.post("/api/emails/refresh", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.accessToken || !user.refreshToken) {
        return res.status(401).json({ message: "User not properly authenticated with Gmail" });
      }

      // Fetch fresh emails from Gmail
      const gmailEmails = await gmailService.getEmails(user.accessToken, user.refreshToken);
      
      // Clear pending emails and store new ones
      const existingEmails = await storage.getEmailsByUserId(userId);
      const pendingEmails = existingEmails.filter(email => email.status === 'pending');
      
      for (const email of pendingEmails) {
        await storage.updateEmail(email.id, { status: 'kept' });
      }
      
      // Add new emails
      for (const gmailEmail of gmailEmails) {
        const existingEmail = await storage.getEmailByGmailId(gmailEmail.gmailId!);
        if (!existingEmail) {
          // Clean and validate data before insertion
          const cleanEmail = {
            ...gmailEmail,
            userId,
            id: undefined,
            // Ensure boolean fields are actually booleans
            isUnread: gmailEmail.isUnread === true,
            isStarred: gmailEmail.isStarred === true,
            hasAttachment: gmailEmail.hasAttachment === true,
            // Ensure required fields are present
            snippet: gmailEmail.snippet || '',
            labels: gmailEmail.labels || []
          };
          
          await storage.createEmail(cleanEmail as any);
        }
      }
      
      const emails = await storage.getEmailsByUserId(userId, 'pending');
      res.json(emails);
    } catch (error) {
      console.error("Refresh emails error:", error);
      res.status(500).json({ message: "Failed to refresh emails" });
    }
  });

  app.post("/api/emails/:id/delete", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      const emailId = req.params.id;
      
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      if (!user.accessToken || !user.refreshToken) {
        return res.status(401).json({ message: "User not properly authenticated with Gmail" });
      }

      // Traitement atomique avec vérification de limite
      const result = await storage.processEmailWithLimitCheck(userId, emailId, 'deleted');
      
      if (!result.success) {
        if (result.limitReached) {
          return res.status(403).json({ 
            message: result.message,
            isLimitReached: true
          });
        }
        return res.status(404).json({ message: result.message });
      }

      // Delete from Gmail (after successful database transaction)
      try {
        await gmailService.deleteEmail(user.accessToken, user.refreshToken, emailId);
      } catch (gmailError) {
        console.error("Gmail deletion error:", gmailError);
        // Note: Email status is already updated in DB, this is just a Gmail sync issue
      }

      res.json({ message: result.message });
    } catch (error) {
      console.error("Delete email error:", error);
      res.status(500).json({ message: "Failed to delete email" });
    }
  });

  app.post("/api/emails/:id/keep", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      const emailId = req.params.id;
      
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      if (!user.accessToken || !user.refreshToken) {
        return res.status(401).json({ message: "User not properly authenticated with Gmail" });
      }

      // Traitement atomique avec vérification de limite
      const result = await storage.processEmailWithLimitCheck(userId, emailId, 'kept');
      
      if (!result.success) {
        if (result.limitReached) {
          return res.status(403).json({ 
            message: result.message,
            isLimitReached: true
          });
        }
        return res.status(404).json({ message: result.message });
      }

      // Mark as read in Gmail (after successful database transaction)
      try {
        await gmailService.markAsRead(user.accessToken, user.refreshToken, emailId);
      } catch (gmailError) {
        console.error("Gmail mark as read error:", gmailError);
        // Note: Email status is already updated in DB, this is just a Gmail sync issue
      }

      res.json({ message: result.message });
    } catch (error) {
      console.error("Keep email error:", error);
      res.status(500).json({ message: "Failed to keep email" });
    }
  });

  // Label routes
  app.get("/api/labels", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.accessToken || !user.refreshToken) {
        return res.status(401).json({ message: "User not properly authenticated with Gmail" });
      }

      const labels = await gmailService.getLabels(user.accessToken, user.refreshToken);
      res.json(labels);
    } catch (error) {
      console.error("Get labels error:", error);
      res.status(500).json({ message: "Failed to get labels" });
    }
  });

  app.post("/api/labels", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      const { name, color } = req.body;
      
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      if (!name) {
        return res.status(400).json({ message: "Label name is required" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.accessToken || !user.refreshToken) {
        return res.status(401).json({ message: "User not properly authenticated with Gmail" });
      }

      const label = await gmailService.createLabel(user.accessToken, user.refreshToken, name, color);
      res.json(label);
    } catch (error) {
      console.error("Create label error:", error);
      res.status(500).json({ message: "Failed to create label" });
    }
  });

  app.post("/api/emails/:id/labels/:labelId", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      const emailId = req.params.id;
      const labelId = req.params.labelId;
      
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.accessToken || !user.refreshToken) {
        return res.status(401).json({ message: "User not properly authenticated with Gmail" });
      }

      const email = await storage.getEmailByGmailId(emailId);
      if (!email || email.userId !== userId) {
        return res.status(404).json({ message: "Email not found" });
      }

      await gmailService.addLabel(user.accessToken, user.refreshToken, email.gmailId, labelId);
      res.json({ message: "Label added successfully" });
    } catch (error) {
      console.error("Add label error:", error);
      res.status(500).json({ message: "Failed to add label" });
    }
  });

  app.delete("/api/emails/:id/labels/:labelId", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      const emailId = req.params.id;
      const labelId = req.params.labelId;
      
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.accessToken || !user.refreshToken) {
        return res.status(401).json({ message: "User not properly authenticated with Gmail" });
      }

      const email = await storage.getEmailByGmailId(emailId);
      if (!email || email.userId !== userId) {
        return res.status(404).json({ message: "Email not found" });
      }

      await gmailService.removeLabel(user.accessToken, user.refreshToken, email.gmailId, labelId);
      res.json({ message: "Label removed successfully" });
    } catch (error) {
      console.error("Remove label error:", error);
      res.status(500).json({ message: "Failed to remove label" });
    }
  });

  // Email reply routes
  app.get("/api/emails/:id/content", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      const emailId = req.params.id;
      
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.accessToken || !user.refreshToken) {
        return res.status(401).json({ message: "User not properly authenticated with Gmail" });
      }

      const email = await storage.getEmailByGmailId(emailId);
      if (!email || email.userId !== userId) {
        return res.status(404).json({ message: "Email not found" });
      }

      const content = await gmailService.getEmailContent(user.accessToken, user.refreshToken, email.gmailId);
      res.json(content);
    } catch (error) {
      console.error("Get email content error:", error);
      res.status(500).json({ message: "Failed to get email content" });
    }
  });

  app.post("/api/emails/:id/reply", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      const emailId = req.params.id;
      const { replyText } = req.body;
      
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      if (!replyText || typeof replyText !== 'string') {
        return res.status(400).json({ message: "Reply text is required" });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.accessToken || !user.refreshToken) {
        return res.status(401).json({ message: "User not properly authenticated with Gmail" });
      }

      const email = await storage.getEmailByGmailId(emailId);
      if (!email || email.userId !== userId) {
        return res.status(404).json({ message: "Email not found" });
      }

      await gmailService.sendReply(user.accessToken, user.refreshToken, email.threadId, replyText, email);
      res.json({ message: "Reply sent successfully" });
    } catch (error) {
      console.error("Send reply error:", error);
      res.status(500).json({ message: "Failed to send reply" });
    }
  });

  // Stripe subscription route
  app.post('/api/create-subscription', async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      let user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Si l'utilisateur a déjà un abonnement actif
      if (user.stripeSubscriptionId) {
        const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
        
        if (subscription.status === 'active') {
          return res.json({
            subscriptionId: subscription.id,
            clientSecret: null,
            message: "Subscription already active"
          });
        }
      }

      // Créer un client Stripe si nécessaire
      if (!user.stripeCustomerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          name: user.name,
        });
        
        user = await storage.updateUser(user.id, {
          stripeCustomerId: customer.id
        });
      }

      // Créer l'abonnement
      const subscription = await stripe.subscriptions.create({
        customer: user.stripeCustomerId!,
        items: [{
          price_data: {
            currency: 'eur',
            product_data: {
              name: 'SwipeInbox Premium',
              description: 'Accès illimité aux emails'
            },
            recurring: {
              interval: 'month'
            },
            unit_amount: 999, // 9.99€ en centimes
          }
        }],
        payment_behavior: 'default_incomplete',
        expand: ['latest_invoice.payment_intent'],
      });

      // Mettre à jour l'utilisateur
      await storage.updateUser(user.id, {
        stripeSubscriptionId: subscription.id,
        subscriptionStatus: subscription.status
      });

      res.json({
        subscriptionId: subscription.id,
        clientSecret: (subscription.latest_invoice as any)?.payment_intent?.client_secret,
      });
    } catch (error: any) {
      console.error('Create subscription error:', error);
      return res.status(400).json({ error: { message: error.message } });
    }
  });

  // Vérifier la limite d'emails avant traitement
  app.get("/api/check-limit", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const canProcess = user.subscriptionStatus === 'active' || user.emailsProcessed < user.emailsLimit;
      
      res.json({
        canProcess,
        emailsProcessed: user.emailsProcessed,
        emailsLimit: user.emailsLimit,
        subscriptionStatus: user.subscriptionStatus,
        isLimitReached: user.emailsProcessed >= user.emailsLimit && user.subscriptionStatus !== 'active'
      });
    } catch (error) {
      console.error("Check limit error:", error);
      res.status(500).json({ message: "Failed to check limit" });
    }
  });

  // Stats route
  app.get("/api/stats", async (req, res) => {
    try {
      const userId = (req.session as any).userId;
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const allEmails = await storage.getEmailsByUserId(userId);
      const stats = {
        total: allEmails.length,
        unread: allEmails.filter(e => e.isUnread && e.status === 'pending').length,
        processed: allEmails.filter(e => e.status === 'kept').length,
        deleted: allEmails.filter(e => e.status === 'deleted').length,
        pending: allEmails.filter(e => e.status === 'pending').length
      };

      res.json(stats);
    } catch (error) {
      console.error("Get stats error:", error);
      res.status(500).json({ message: "Failed to get stats" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
