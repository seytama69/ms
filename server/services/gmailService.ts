import { google } from 'googleapis';
import { AuthService } from './authService';
import type { Email } from '@shared/schema';

export class GmailService {
  private authService: AuthService;

  constructor(authService: AuthService) {
    this.authService = authService;
  }

  async getEmails(accessToken: string, refreshToken: string, maxResults: number = 200): Promise<Partial<Email>[]> {
    const auth = this.authService.createAuthClient(accessToken, refreshToken);
    const gmail = google.gmail({ version: 'v1', auth });

    try {
      // Get list of messages - récupère tous les emails non supprimés
      const messagesResponse = await gmail.users.messages.list({
        userId: 'me',
        maxResults,
        q: '-in:trash -in:spam'
      });

      if (!messagesResponse.data.messages) {
        return [];
      }

      // Get detailed information for each message
      const emails: Partial<Email>[] = [];
      
      for (const message of messagesResponse.data.messages) {
        try {
          const messageDetails = await gmail.users.messages.get({
            userId: 'me',
            id: message.id!,
            format: 'full'
          });

          const headers = messageDetails.data.payload?.headers || [];
          const subject = headers.find((h: any) => h.name === 'Subject')?.value || 'No Subject';
          const from = headers.find((h: any) => h.name === 'From')?.value || 'Unknown Sender';
          const date = headers.find((h: any) => h.name === 'Date')?.value;

          // Parse sender info
          const senderMatch = from.match(/^(.*?)\s*<(.+)>$/) || [null, from, from];
          const senderName = senderMatch[1]?.trim().replace(/^["']|["']$/g, '') || senderMatch[2];
          const senderEmail = senderMatch[2] || from;

          // Check if message is unread
          const isUnread = messageDetails.data.labelIds?.includes('UNREAD') || false;
          const isStarred = messageDetails.data.labelIds?.includes('STARRED') || false;

          // Check for attachments
          const hasAttachment = this.hasAttachments(messageDetails.data.payload);

          emails.push({
            gmailId: message.id!,
            threadId: messageDetails.data.threadId!,
            subject,
            snippet: messageDetails.data.snippet || '',
            sender: senderName,
            senderEmail,
            timestamp: date ? new Date(date) : new Date(),
            isUnread,
            isStarred,
            hasAttachment,
            labels: messageDetails.data.labelIds || [],
            status: 'pending'
          });
        } catch (error) {
          console.error(`Error fetching message ${message.id}:`, error);
        }
      }

      return emails;
    } catch (error) {
      console.error('Error fetching emails:', error);
      throw new Error('Failed to fetch emails from Gmail');
    }
  }

  async deleteEmail(accessToken: string, refreshToken: string, gmailId: string): Promise<void> {
    const auth = this.authService.createAuthClient(accessToken, refreshToken);
    const gmail = google.gmail({ version: 'v1', auth });

    try {
      // Déplacer vers la corbeille au lieu de supprimer définitivement
      await gmail.users.messages.modify({
        userId: 'me',
        id: gmailId,
        requestBody: {
          addLabelIds: ['TRASH']
        }
      });
    } catch (error) {
      console.error(`Error deleting email ${gmailId}:`, error);
      throw new Error('Failed to delete email');
    }
  }

  async markAsRead(accessToken: string, refreshToken: string, gmailId: string): Promise<void> {
    const auth = this.authService.createAuthClient(accessToken, refreshToken);
    const gmail = google.gmail({ version: 'v1', auth });

    try {
      await gmail.users.messages.modify({
        userId: 'me',
        id: gmailId,
        requestBody: {
          removeLabelIds: ['UNREAD']
        }
      });
    } catch (error) {
      console.error(`Error marking email ${gmailId} as read:`, error);
      throw new Error('Failed to mark email as read');
    }
  }

  async addLabel(accessToken: string, refreshToken: string, gmailId: string, labelId: string): Promise<void> {
    const auth = this.authService.createAuthClient(accessToken, refreshToken);
    const gmail = google.gmail({ version: 'v1', auth });

    try {
      await gmail.users.messages.modify({
        userId: 'me',
        id: gmailId,
        requestBody: {
          addLabelIds: [labelId]
        }
      });
    } catch (error) {
      console.error(`Error adding label ${labelId} to email ${gmailId}:`, error);
      throw new Error('Failed to add label to email');
    }
  }

  async removeLabel(accessToken: string, refreshToken: string, gmailId: string, labelId: string): Promise<void> {
    const auth = this.authService.createAuthClient(accessToken, refreshToken);
    const gmail = google.gmail({ version: 'v1', auth });

    try {
      await gmail.users.messages.modify({
        userId: 'me',
        id: gmailId,
        requestBody: {
          removeLabelIds: [labelId]
        }
      });
    } catch (error) {
      console.error(`Error removing label ${labelId} from email ${gmailId}:`, error);
      throw new Error('Failed to remove label from email');
    }
  }

  async getLabels(accessToken: string, refreshToken: string): Promise<any[]> {
    const auth = this.authService.createAuthClient(accessToken, refreshToken);
    const gmail = google.gmail({ version: 'v1', auth });

    try {
      const response = await gmail.users.labels.list({
        userId: 'me'
      });
      
      return response.data.labels || [];
    } catch (error) {
      console.error('Error fetching labels:', error);
      throw new Error('Failed to fetch labels');
    }
  }

  async createLabel(accessToken: string, refreshToken: string, name: string, color?: string): Promise<any> {
    const auth = this.authService.createAuthClient(accessToken, refreshToken);
    const gmail = google.gmail({ version: 'v1', auth });

    try {
      const response = await gmail.users.labels.create({
        userId: 'me',
        requestBody: {
          name,
          labelListVisibility: 'labelShow',
          messageListVisibility: 'show',
          color: color ? { backgroundColor: color } : undefined
        }
      });
      
      return response.data;
    } catch (error) {
      console.error(`Error creating label ${name}:`, error);
      throw new Error('Failed to create label');
    }
  }

  async sendReply(accessToken: string, refreshToken: string, threadId: string, replyText: string, originalEmail: any): Promise<void> {
    const auth = this.authService.createAuthClient(accessToken, refreshToken);
    const gmail = google.gmail({ version: 'v1', auth });

    try {
      // Get the original email content to extract Message-ID
      const originalContent = await this.getEmailContent(accessToken, refreshToken, originalEmail.gmailId);
      
      // Extract Message-ID from original email headers
      let originalMessageId = originalEmail.gmailId; // fallback
      if (originalContent.payload && originalContent.payload.headers) {
        const messageIdHeader = originalContent.payload.headers.find((h: any) => h.name.toLowerCase() === 'message-id');
        if (messageIdHeader) {
          originalMessageId = messageIdHeader.value;
        }
      }

      // Create email content with proper headers
      const to = originalEmail.senderEmail;
      const subject = originalEmail.subject.startsWith('Re:') ? originalEmail.subject : `Re: ${originalEmail.subject}`;
      
      const emailContent = [
        `To: ${to}`,
        `Subject: ${subject}`,
        `MIME-Version: 1.0`,
        `Content-Type: text/plain; charset=UTF-8`,
        `In-Reply-To: ${originalMessageId}`,
        `References: ${originalMessageId}`,
        '',
        replyText
      ].join('\r\n');

      // Encode as base64url
      const encodedMessage = Buffer.from(emailContent)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      await gmail.users.messages.send({
        userId: 'me',
        requestBody: {
          raw: encodedMessage,
          threadId: threadId
        }
      });
    } catch (error) {
      console.error(`Error sending reply to thread ${threadId}:`, error);
      throw new Error('Failed to send reply');
    }
  }

  async getEmailContent(accessToken: string, refreshToken: string, gmailId: string): Promise<any> {
    const auth = this.authService.createAuthClient(accessToken, refreshToken);
    const gmail = google.gmail({ version: 'v1', auth });

    try {
      const response = await gmail.users.messages.get({
        userId: 'me',
        id: gmailId,
        format: 'full'
      });
      
      return response.data;
    } catch (error) {
      console.error(`Error fetching email content ${gmailId}:`, error);
      throw new Error('Failed to fetch email content');
    }
  }

  private hasAttachments(payload: any): boolean {
    if (!payload) return false;
    
    if (payload.parts) {
      return payload.parts.some((part: any) => 
        part.filename && part.filename.length > 0
      );
    }
    
    return payload.filename && payload.filename.length > 0;
  }
}

import { authService } from './authService';

export const gmailService = new GmailService(authService);
