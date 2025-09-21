import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useSendReply } from '@/hooks/useEmailReply';
import { useToast } from '@/hooks/use-toast';
import { Reply, Send, X } from 'lucide-react';
import type { Email } from '@shared/schema';

interface QuickReplyProps {
  email: Email;
}

export function QuickReply({ email }: QuickReplyProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [showTemplates, setShowTemplates] = useState(false);
  
  const sendReplyMutation = useSendReply();
  const { toast } = useToast();

  const quickTemplates = [
    {
      name: "Merci",
      text: "Merci pour votre email. Je vous confirme avoir bien reçu votre message."
    },
    {
      name: "En cours",
      text: "J'ai bien reçu votre demande et je m'en occupe. Je reviendrai vers vous prochainement."
    },
    {
      name: "Rendez-vous",
      text: "Je vous remercie pour votre proposition. Pourriez-vous me proposer quelques créneaux qui vous conviennent ?"
    },
    {
      name: "Pas intéressé",
      text: "Je vous remercie pour votre proposition mais cela ne correspond pas à mes besoins actuels."
    },
    {
      name: "Plus d'infos",
      text: "Votre proposition m'intéresse. Pourriez-vous me fournir plus d'informations à ce sujet ?"
    }
  ];

  const handleSendReply = async () => {
    if (!replyText.trim()) {
      toast({
        title: "Erreur",
        description: "Veuillez saisir un message.",
        variant: "destructive"
      });
      return;
    }

    try {
      await sendReplyMutation.mutateAsync({
        emailId: email.gmailId,
        replyText: replyText.trim()
      });
      
      toast({
        title: "Réponse envoyée",
        description: `Votre réponse à ${email.sender} a été envoyée avec succès.`,
      });
      
      setReplyText('');
      setIsOpen(false);
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible d'envoyer la réponse. Veuillez réessayer.",
        variant: "destructive"
      });
    }
  };

  const insertTemplate = (template: string) => {
    setReplyText(template);
    setShowTemplates(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          data-testid="quick-reply-button"
        >
          <Reply className="w-4 h-4 mr-2" />
          Réponse rapide
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Réponse rapide</DialogTitle>
          <div className="text-sm text-muted-foreground space-y-1">
            <p><strong>À :</strong> {email.sender} ({email.senderEmail})</p>
            <p><strong>Sujet :</strong> {email.subject.startsWith('Re:') ? email.subject : `Re: ${email.subject}`}</p>
          </div>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Quick templates */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium">Modèles rapides</label>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowTemplates(!showTemplates)}
                data-testid="toggle-templates-button"
              >
                {showTemplates ? 'Masquer' : 'Afficher'} les modèles
              </Button>
            </div>
            
            {showTemplates && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
                {quickTemplates.map((template, index) => (
                  <Button
                    key={index}
                    variant="outline"
                    size="sm"
                    onClick={() => insertTemplate(template.text)}
                    className="text-left h-auto py-2 px-3 justify-start"
                    data-testid={`template-${template.name.toLowerCase()}`}
                  >
                    <div>
                      <div className="font-medium text-xs">{template.name}</div>
                      <div className="text-xs text-muted-foreground line-clamp-2">
                        {template.text}
                      </div>
                    </div>
                  </Button>
                ))}
              </div>
            )}
          </div>

          {/* Reply text area */}
          <div>
            <label className="text-sm font-medium mb-2 block">Votre réponse</label>
            <Textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Tapez votre réponse ici..."
              className="min-h-[120px] resize-y"
              data-testid="reply-textarea"
            />
            <div className="text-xs text-muted-foreground mt-1">
              {replyText.length} caractères
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex justify-end space-x-2 pt-4 border-t">
            <Button
              variant="outline"
              onClick={() => {
                setIsOpen(false);
                setReplyText('');
              }}
              data-testid="cancel-reply-button"
            >
              <X className="w-4 h-4 mr-2" />
              Annuler
            </Button>
            <Button
              onClick={handleSendReply}
              disabled={!replyText.trim() || sendReplyMutation.isPending}
              data-testid="send-reply-button"
            >
              <Send className="w-4 h-4 mr-2" />
              {sendReplyMutation.isPending ? 'Envoi...' : 'Envoyer'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}