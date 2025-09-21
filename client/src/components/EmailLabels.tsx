import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useGmailLabels, useCreateLabel, useAddLabelToEmail, useRemoveLabelFromEmail, type GmailLabel } from '@/hooks/useGmailLabels';
import { useToast } from '@/hooks/use-toast';
import { Plus, Tag, X } from 'lucide-react';
import type { Email } from '@shared/schema';

interface EmailLabelsProps {
  email: Email;
  isExpanded?: boolean;
}

export function EmailLabels({ email, isExpanded = false }: EmailLabelsProps) {
  const [showLabelDialog, setShowLabelDialog] = useState(false);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState('#3b82f6');
  
  const { data: allLabels = [], isLoading: labelsLoading } = useGmailLabels();
  const createLabelMutation = useCreateLabel();
  const addLabelMutation = useAddLabelToEmail();
  const removeLabelMutation = useRemoveLabelFromEmail();
  const { toast } = useToast();

  // Filter out system labels and get user labels
  const userLabels = allLabels.filter(label => 
    label.type === 'user' && !['INBOX', 'SENT', 'DRAFT', 'TRASH', 'SPAM'].includes(label.id)
  );

  // Get labels currently applied to this email
  const emailLabels = email.labels || [];
  const appliedLabels = userLabels.filter(label => emailLabels.includes(label.id));

  const handleCreateLabel = async () => {
    if (!newLabelName.trim()) return;

    try {
      await createLabelMutation.mutateAsync({
        name: newLabelName.trim(),
        color: newLabelColor
      });
      
      setNewLabelName('');
      setNewLabelColor('#3b82f6');
      
      toast({
        title: "Libellé créé",
        description: `Le libellé "${newLabelName}" a été créé avec succès.`,
      });
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de créer le libellé.",
        variant: "destructive"
      });
    }
  };

  const handleAddLabel = async (labelId: string) => {
    try {
      await addLabelMutation.mutateAsync({
        emailId: email.gmailId,
        labelId
      });
      
      toast({
        title: "Libellé ajouté",
        description: "Le libellé a été ajouté à l'email.",
      });
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible d'ajouter le libellé.",
        variant: "destructive"
      });
    }
  };

  const handleRemoveLabel = async (labelId: string) => {
    try {
      await removeLabelMutation.mutateAsync({
        emailId: email.gmailId,
        labelId
      });
      
      toast({
        title: "Libellé supprimé",
        description: "Le libellé a été retiré de l'email.",
      });
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de retirer le libellé.",
        variant: "destructive"
      });
    }
  };

  if (!isExpanded) {
    // Compact view - show only applied labels
    return (
      <div className="flex flex-wrap gap-1" data-testid="email-labels-compact">
        {appliedLabels.slice(0, 3).map((label) => (
          <Badge 
            key={label.id} 
            variant="secondary" 
            className="text-xs"
            style={{
              backgroundColor: label.color?.backgroundColor || '#e5e7eb',
              color: label.color?.textColor || '#374151'
            }}
            data-testid={`label-${label.name.toLowerCase()}`}
          >
            {label.name}
          </Badge>
        ))}
        {appliedLabels.length > 3 && (
          <Badge variant="outline" className="text-xs">
            +{appliedLabels.length - 3}
          </Badge>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3" data-testid="email-labels-expanded">
      {/* Applied labels */}
      <div>
        <Label className="text-sm font-medium mb-2 block">Libellés appliqués</Label>
        <div className="flex flex-wrap gap-2">
          {appliedLabels.map((label) => (
            <Badge 
              key={label.id} 
              variant="secondary" 
              className="text-sm group cursor-pointer"
              style={{
                backgroundColor: label.color?.backgroundColor || '#e5e7eb',
                color: label.color?.textColor || '#374151'
              }}
              onClick={() => handleRemoveLabel(label.id)}
              data-testid={`applied-label-${label.name.toLowerCase()}`}
            >
              {label.name}
              <X className="w-3 h-3 ml-1 opacity-0 group-hover:opacity-100 transition-opacity" />
            </Badge>
          ))}
          {appliedLabels.length === 0 && (
            <p className="text-sm text-muted-foreground">Aucun libellé appliqué</p>
          )}
        </div>
      </div>

      {/* Available labels */}
      <div>
        <Label className="text-sm font-medium mb-2 block">Libellés disponibles</Label>
        <div className="flex flex-wrap gap-2">
          {userLabels
            .filter(label => !emailLabels.includes(label.id))
            .map((label) => (
              <Badge 
                key={label.id} 
                variant="outline" 
                className="text-sm cursor-pointer hover:bg-accent"
                onClick={() => handleAddLabel(label.id)}
                data-testid={`available-label-${label.name.toLowerCase()}`}
              >
                <Tag className="w-3 h-3 mr-1" />
                {label.name}
              </Badge>
            ))}
          
          {/* Create new label button */}
          <Dialog open={showLabelDialog} onOpenChange={setShowLabelDialog}>
            <DialogTrigger asChild>
              <Button 
                variant="outline" 
                size="sm" 
                className="h-6"
                data-testid="create-label-button"
              >
                <Plus className="w-3 h-3 mr-1" />
                Nouveau
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Créer un nouveau libellé</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="label-name">Nom du libellé</Label>
                  <Input
                    id="label-name"
                    value={newLabelName}
                    onChange={(e) => setNewLabelName(e.target.value)}
                    placeholder="Nom du libellé"
                    data-testid="label-name-input"
                  />
                </div>
                <div>
                  <Label htmlFor="label-color">Couleur</Label>
                  <div className="flex items-center space-x-2">
                    <Input
                      id="label-color"
                      type="color"
                      value={newLabelColor}
                      onChange={(e) => setNewLabelColor(e.target.value)}
                      className="w-16 h-8 p-1"
                      data-testid="label-color-input"
                    />
                    <Input
                      value={newLabelColor}
                      onChange={(e) => setNewLabelColor(e.target.value)}
                      placeholder="#3b82f6"
                      className="flex-1"
                    />
                  </div>
                </div>
                <div className="flex justify-end space-x-2">
                  <Button 
                    variant="outline" 
                    onClick={() => setShowLabelDialog(false)}
                    data-testid="cancel-label-button"
                  >
                    Annuler
                  </Button>
                  <Button 
                    onClick={handleCreateLabel}
                    disabled={!newLabelName.trim() || createLabelMutation.isPending}
                    data-testid="save-label-button"
                  >
                    {createLabelMutation.isPending ? "Création..." : "Créer"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
}