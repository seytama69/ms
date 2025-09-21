import { useState, useCallback } from 'react';
import { SwipeableCard } from './SwipeableCard';
import { EmailCard } from './EmailCard';
import { useDeleteEmail, useKeepEmail } from '@/hooks/useGmailEmails';
import { useToast } from '@/hooks/use-toast';
import type { Email } from '@shared/schema';
import { motion, AnimatePresence } from 'framer-motion';
import { Inbox } from 'lucide-react';

interface EmailStackProps {
  emails: Email[];
  isLoading?: boolean;
}

export function EmailStack({ emails, isLoading }: EmailStackProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [removedEmails, setRemovedEmails] = useState<Set<string>>(new Set());
  
  const deleteEmailMutation = useDeleteEmail();
  const keepEmailMutation = useKeepEmail();
  const { toast } = useToast();

  const visibleEmails = emails.filter((_, index) => 
    index >= currentIndex && 
    index < currentIndex + 3 &&
    !removedEmails.has(emails[index]?.gmailId || '')
  );


  const handleSwipeLeft = useCallback(async (email: Email) => {
    try {
      setRemovedEmails(prev => new Set([...Array.from(prev), email.gmailId]));
      await deleteEmailMutation.mutateAsync(email.gmailId);
      
      toast({
        title: "Email supprimé",
        description: `L'email de ${email.sender} a été supprimé avec succès.`,
        variant: "destructive"
      });
      
      setCurrentIndex(prev => prev + 1);
    } catch (error) {
      setRemovedEmails(prev => {
        const newSet = new Set(prev);
        newSet.delete(email.gmailId);
        return newSet;
      });
      
      toast({
        title: "Erreur",
        description: "Impossible de supprimer l'email. Veuillez réessayer.",
        variant: "destructive"
      });
    }
  }, [deleteEmailMutation, toast]);

  const handleSwipeRight = useCallback(async (email: Email) => {
    try {
      setRemovedEmails(prev => new Set([...Array.from(prev), email.gmailId]));
      await keepEmailMutation.mutateAsync(email.gmailId);
      
      toast({
        title: "Email conservé",
        description: `L'email de ${email.sender} a été conservé.`,
        variant: "default"
      });
      
      setCurrentIndex(prev => prev + 1);
    } catch (error) {
      setRemovedEmails(prev => {
        const newSet = new Set(prev);
        newSet.delete(email.gmailId);
        return newSet;
      });
      
      toast({
        title: "Erreur",
        description: "Impossible de traiter l'email. Veuillez réessayer.",
        variant: "destructive"
      });
    }
  }, [keepEmailMutation, toast]);

  if (isLoading) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-background" data-testid="loading-state">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Chargement des emails...</p>
        </div>
      </div>
    );
  }

  // DEBUG TEMPORAIRE - AFFICHAGE DÉTAILLÉ
  if (emails.length === 0) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-background" data-testid="empty-state">
        <div className="text-center px-8 max-w-lg">
          <div className="bg-red-100 dark:bg-red-900 p-4 rounded-lg mb-4">
            <h4 className="font-bold text-red-800 dark:text-red-200 mb-2">🚨 DEBUG: Aucun email reçu</h4>
            <div className="text-sm text-left space-y-1">
              <p><strong>emails.length:</strong> {emails.length}</p>
              <p><strong>isLoading:</strong> {isLoading ? 'OUI' : 'NON'}</p>
              <p><strong>currentIndex:</strong> {currentIndex}</p>
              <p><strong>removedEmails:</strong> {removedEmails.size}</p>
            </div>
          </div>
          <Inbox className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-foreground mb-2">Aucun email</h3>
          <p className="text-muted-foreground">
            Vos emails apparaîtront ici. Reconnectez-vous et actualisez.
          </p>
        </div>
      </div>
    );
  }

  if (currentIndex >= emails.length) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-background" data-testid="completed-state">
        <div className="text-center px-8">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center mx-auto mb-4">
              <motion.div
                initial={{ rotate: 0 }}
                animate={{ rotate: 360 }}
                transition={{ duration: 1, delay: 0.2 }}
                className="text-success"
              >
                ✓
              </motion.div>
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">Terminé !</h3>
            <p className="text-muted-foreground">
              Vous avez traité tous vos emails. Excellent travail !
            </p>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 p-4" data-testid="email-stack">
      <AnimatePresence mode="sync">
        {visibleEmails.map((email, stackIndex) => {
          const emailIndex = currentIndex + stackIndex;
          const isTopCard = stackIndex === 0;
          const scale = isTopCard ? 1 : 1 - (stackIndex * 0.02);
          const yOffset = stackIndex * 8;
          const zIndex = 10 - stackIndex;

          return (
            <SwipeableCard
              key={`${email.gmailId}-${emailIndex}`}
              isVisible={!removedEmails.has(email.gmailId)}
              zIndex={zIndex}
              scale={scale}
              yOffset={yOffset}
              onSwipeLeft={() => isTopCard && handleSwipeLeft(email)}
              onSwipeRight={() => isTopCard && handleSwipeRight(email)}
            >
              <EmailCard email={email} />
            </SwipeableCard>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
