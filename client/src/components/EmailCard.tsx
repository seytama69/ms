import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Paperclip, Star, Tag } from 'lucide-react';
import { useState } from 'react';
import { EmailLabels } from './EmailLabels';
import { QuickReply } from './QuickReply';
import { Button } from '@/components/ui/button';
import type { Email } from '@shared/schema';

interface EmailCardProps {
  email: Email;
}

export function EmailCard({ email }: EmailCardProps) {
  const [showLabels, setShowLabels] = useState(false);
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getAvatarColor = (name: string) => {
    const colors = [
      'from-blue-500 to-purple-600',
      'from-green-500 to-teal-600',
      'from-red-500 to-pink-600',
      'from-yellow-500 to-orange-600',
      'from-indigo-500 to-blue-600',
      'from-purple-500 to-pink-600',
    ];
    const index = name.length % colors.length;
    return colors[index];
  };

  const formatTimestamp = (timestamp: Date | string) => {
    const date = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;
    return formatDistanceToNow(date, { addSuffix: true, locale: fr });
  };

  const getPriorityBorder = () => {
    // Simple priority detection based on subject keywords
    const urgentKeywords = ['urgent', 'asap', 'important', 'critical', 'emergency'];
    const isUrgent = urgentKeywords.some(keyword => 
      email.subject.toLowerCase().includes(keyword)
    );
    return isUrgent ? 'border-l-4 border-l-destructive' : 'border-l-4 border-l-border';
  };

  const getLabelColor = (label: string) => {
    const labelColors: Record<string, string> = {
      'IMPORTANT': 'bg-red-100 text-red-800',
      'CATEGORY_PROMOTIONS': 'bg-purple-100 text-purple-800',
      'CATEGORY_SOCIAL': 'bg-blue-100 text-blue-800',
      'CATEGORY_UPDATES': 'bg-green-100 text-green-800',
      'CATEGORY_FORUMS': 'bg-yellow-100 text-yellow-800',
      'Business': 'bg-blue-100 text-blue-800',
      'Personal': 'bg-green-100 text-green-800',
    };
    return labelColors[label] || 'bg-gray-100 text-gray-800';
  };

  const getVisibleLabels = () => {
    if (!email.labels) return [];
    
    // Filter out system labels and show only relevant ones
    const systemLabels = ['INBOX', 'UNREAD', 'STARRED', 'IMPORTANT', 'SENT', 'DRAFT'];
    const userLabels = email.labels.filter(label => !systemLabels.includes(label));
    
    // Add some common category labels for display
    const displayLabels = [];
    if (email.labels.includes('IMPORTANT')) displayLabels.push('Important');
    if (email.labels.includes('CATEGORY_PROMOTIONS')) displayLabels.push('Promotions');
    if (email.labels.includes('CATEGORY_SOCIAL')) displayLabels.push('Social');
    if (email.labels.includes('CATEGORY_UPDATES')) displayLabels.push('Updates');
    
    // Add a generic "Business" label for professional emails
    if (email.senderEmail.includes('.com') && !displayLabels.length) {
      displayLabels.push('Business');
    }
    
    return [...displayLabels, ...userLabels.slice(0, 2)];
  };

  return (
    <div className={`p-4 ${getPriorityBorder()}`} data-testid={`email-card-${email.gmailId}`}>
      {/* Email header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center space-x-3 flex-1 min-w-0">
          <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${getAvatarColor(email.sender)} flex items-center justify-center flex-shrink-0`}>
            <span className="text-white font-semibold text-sm" data-testid="sender-initials">
              {getInitials(email.sender)}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2">
              <h3 className="font-semibold text-foreground truncate" data-testid="sender-name">
                {email.sender}
              </h3>
              {email.isUnread && (
                <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0" data-testid="unread-indicator" />
              )}
            </div>
            <p className="text-sm text-muted-foreground truncate" data-testid="sender-email">
              {email.senderEmail}
            </p>
          </div>
        </div>
        <div className="text-right flex-shrink-0 ml-3">
          <p className="text-xs text-muted-foreground" data-testid="email-timestamp">
            {formatTimestamp(email.timestamp)}
          </p>
          <div className="flex items-center justify-end mt-1 space-x-1">
            {email.hasAttachment && (
              <Paperclip className="w-3 h-3 text-muted-foreground" data-testid="attachment-icon" />
            )}
            {email.isStarred && (
              <Star className="w-3 h-3 text-yellow-500 fill-current" data-testid="star-icon" />
            )}
          </div>
        </div>
      </div>
      
      {/* Email subject */}
      <h4 className="font-medium text-foreground mb-2 line-clamp-2" data-testid="email-subject">
        {email.subject}
      </h4>
      
      {/* Email preview */}
      <p className="text-sm text-muted-foreground line-clamp-3 mb-4" data-testid="email-snippet">
        {email.snippet || 'Aucun aperçu disponible'}
      </p>
      
      {/* Email labels */}
      <div className="space-y-3">
        <EmailLabels email={email} isExpanded={false} />
        
        {/* Labels management button */}
        <div className="flex justify-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowLabels(!showLabels)}
            className="text-muted-foreground hover:text-foreground"
            data-testid="manage-labels-button"
          >
            <Tag className="w-4 h-4 mr-2" />
            {showLabels ? 'Masquer' : 'Gérer'} les libellés
          </Button>
        </div>
        
        {/* Expanded labels management */}
        {showLabels && (
          <div className="border-t border-border pt-3">
            <EmailLabels email={email} isExpanded={true} />
          </div>
        )}
        
        {/* Quick reply */}
        <div className="pt-3 border-t border-border">
          <QuickReply email={email} />
        </div>
      </div>
    </div>
  );
}
