import { useState, useEffect } from 'react';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { useGmailEmails, useRefreshEmails, useEmailStats, useDeleteEmail, useKeepEmail } from '@/hooks/useGmailEmails';
import { Button } from '@/components/ui/button';
import { RefreshCw, Trash2, Check, Undo, Settings, LogOut, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { User } from '@shared/schema';

export default function HomePage() {
  const [currentEmailIndex, setCurrentEmailIndex] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [, navigate] = useLocation();
  
  // Gestion du swipe
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [startX, setStartX] = useState(0);
  const [isExiting, setIsExiting] = useState(false);
  const [exitDirection, setExitDirection] = useState<'left' | 'right' | null>(null);
  
  const { data: user } = useQuery<User>({ queryKey: ['/api/user'] });
  const { data: emails = [], isLoading: emailsLoading } = useGmailEmails({ status: 'pending' }); // Emails en attente seulement
  const { data: limitInfo } = useQuery<{
    canProcess: boolean;
    emailsProcessed: number;
    emailsLimit: number;
    subscriptionStatus: string;
    isLimitReached: boolean;
  }>({
    queryKey: ['/api/check-limit'],
    enabled: !!user,
  });
  const { data: stats } = useEmailStats();
  const refreshEmailsMutation = useRefreshEmails();
  const deleteEmailMutation = useDeleteEmail();
  const keepEmailMutation = useKeepEmail();
  const { toast } = useToast();
  
  // Redirection vers l'abonnement si la limite est atteinte
  React.useEffect(() => {
    if (limitInfo?.isLimitReached) {
      navigate('/subscribe');
    }
  }, [limitInfo?.isLimitReached, navigate]);

  // Email courant (seulement les pending)
  const currentEmail = emails && emails.length > 0 ? emails[currentEmailIndex] : null;
  
  // Debug pour voir l'état d'authentification
  console.log('🔐 User:', user ? 'connecté' : 'non connecté');
  console.log('📧 Emails loading:', emailsLoading);
  console.log('📧 Emails data:', emails?.length || 0, 'emails');
  console.log('📧 Emails array:', emails);
  console.log('👆 Current email index:', currentEmailIndex);
  console.log('👆 Current email:', currentEmail);
  console.log('📊 Stats:', stats);
  
  // Clamp index within bounds only (no auto-reset to 0)
  React.useEffect(() => {
    if (emails && emails.length > 0 && currentEmailIndex >= emails.length) {
      setCurrentEmailIndex(Math.max(0, emails.length - 1));
    }
  }, [emails?.length, currentEmailIndex]);
  
  // Swipe handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    setIsDragging(true);
    setStartX(e.touches[0].clientX);
  };
  
  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;
    const currentX = e.touches[0].clientX;
    const diff = currentX - startX;
    setDragOffset(diff);
  };
  
  const handleTouchEnd = async () => {
    if (!isDragging) return;
    
    if (Math.abs(dragOffset) > 100 && currentEmail) {
      if (dragOffset > 0) {
        await animateExit('right', handleKeepCurrent);
      } else {
        await animateExit('left', handleDeleteCurrent);
      }
    } else {
      setIsDragging(false);
      setDragOffset(0);
    }
  };
  
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setStartX(e.clientX);
  };
  
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const diff = e.clientX - startX;
    setDragOffset(diff);
  };
  
  const handleMouseUp = async () => {
    if (!isDragging) return;
    
    if (Math.abs(dragOffset) > 100 && currentEmail) {
      if (dragOffset > 0) {
        await animateExit('right', handleKeepCurrent);
      } else {
        await animateExit('left', handleDeleteCurrent);
      }
    } else {
      setIsDragging(false);
      setDragOffset(0);
    }
  };

  // Actions
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshEmailsMutation.mutateAsync();
      toast({
        title: "Emails actualisés",
        description: "Vos emails ont été synchronisés avec Gmail.",
      });
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de synchroniser les emails.",
        variant: "destructive"
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDeleteCurrent = async () => {
    if (!currentEmail) return;
    
    try {
      await deleteEmailMutation.mutateAsync(currentEmail.gmailId);
      toast({
        title: "Email supprimé",
        description: `L'email de ${currentEmail.sender} a été supprimé.`,
        variant: "destructive"
      });
      // L'email sera supprimé de la liste après refetch, l'index restera sur l'email suivant automatiquement
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer l'email.",
        variant: "destructive"
      });
      throw error;
    }
  };

  const handleKeepCurrent = async () => {
    if (!currentEmail) return;
    
    try {
      await keepEmailMutation.mutateAsync(currentEmail.gmailId);
      toast({
        title: "Email conservé",
        description: `L'email de ${currentEmail.sender} a été conservé.`,
      });
      // L'email sera supprimé de la liste après refetch, l'index restera sur l'email suivant automatiquement
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de traiter l'email.",
        variant: "destructive"
      });
      throw error;
    }
  };

  const handleSkipCurrent = () => {
    if (emails && emails.length > 0 && currentEmailIndex < emails.length - 1) {
      setCurrentEmailIndex(prev => prev + 1);
    }
    // Reset drag state
    setIsDragging(false);
    setDragOffset(0);
    setIsExiting(false);
  };
  
  // Animation de sortie de carte
  const animateExit = async (direction: 'left' | 'right', onComplete: () => Promise<void>) => {
    setIsExiting(true);
    setExitDirection(direction);
    setIsDragging(false);
    
    const targetOffset = direction === 'right' ? window.innerWidth : -window.innerWidth;
    setDragOffset(targetOffset);
    
    await new Promise(resolve => setTimeout(resolve, 300));
    
    try {
      await onComplete();
    } catch (error) {
      setDragOffset(0);
      setIsExiting(false);
      setExitDirection(null);
      return;
    }
    
    setIsExiting(false);
    setExitDirection(null);
    setDragOffset(0);
    setIsDragging(false);
  };

  const handleLogout = () => {
    window.location.href = '/api/auth/logout';
  };

  return (
    <div className="h-full max-w-md mx-auto bg-background flex flex-col">
      {/* Header */}
      <header className="bg-card border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-gradient-to-r from-primary to-accent rounded-lg flex items-center justify-center">
            <span className="text-primary-foreground font-bold text-sm">📧</span>
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">SwipeInbox</h1>
            <p className="text-xs text-muted-foreground">
              {user?.email || 'Connexion...'}
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            data-testid="button-logout"
            className="p-2"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </header>

      {/* Stats Bar */}
      {stats && (
        <div className="bg-muted/30 px-4 py-2 flex items-center justify-between text-sm">
          <div className="text-muted-foreground">
            📊 {stats.total} emails • {stats.unread} non lus • {stats.processed} traités
          </div>
        </div>
      )}

      {/* DEBUG SIMPLE - AFFICHAGE DIRECT */}
      <div className="flex-1 relative overflow-hidden bg-yellow-100 p-4">
        
        <div className="bg-white p-4 rounded-lg mb-4">
          <h2 className="text-xl font-bold mb-2">🐛 DEBUG INFO</h2>
          <p><strong>User connecté:</strong> {user ? 'OUI' : 'NON'}</p>
          <p><strong>Emails loading:</strong> {emailsLoading ? 'OUI' : 'NON'}</p>
          <p><strong>Emails count:</strong> {emails?.length || 0}</p>
          <p><strong>Current index:</strong> {currentEmailIndex}</p>
          <p><strong>Current email:</strong> {currentEmail ? currentEmail.subject : 'AUCUN'}</p>
        </div>
        
        {/* CHARGEMENT */}
        {emailsLoading && (
          <div className="absolute inset-0 bg-white flex items-center justify-center z-50">
            <div className="text-center p-8">
              <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-6"></div>
              <p className="text-2xl font-semibold text-gray-700">Chargement des emails...</p>
            </div>
          </div>
        )}
        
        {/* LISTE SIMPLE DES EMAILS */}
        {!emailsLoading && emails && emails.length > 0 && (
          <div className="bg-white p-4 rounded-lg">
            <h2 className="text-xl font-bold mb-4">📧 EMAILS ({emails.length})</h2>
            {emails.slice(0, 5).map((email, i) => (
              <div key={email.id} className="border-b py-2">
                <p><strong>#{i}:</strong> {email.subject || 'Sans sujet'}</p>
                <p><small>De: {email.sender}</small></p>
                <p><small>Status: {email.status}</small></p>
              </div>
            ))}
          </div>
        )}
        
        {/* AUCUN EMAIL */}
        {!emailsLoading && (!emails || emails.length === 0) && (
          <div className="absolute inset-0 bg-white flex items-center justify-center">
            <div className="text-center p-8">
              <div className="text-8xl mb-6">📭</div>
              <h2 className="text-3xl font-bold mb-4">Aucun email</h2>
              <p className="text-xl text-gray-600 mb-6">Connectez-vous pour voir vos emails</p>
              <Button onClick={handleRefresh} disabled={isRefreshing} size="lg">
                <RefreshCw className={`w-5 h-5 mr-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                Actualiser
              </Button>
            </div>
          </div>
        )}
        
        {/* AFFICHAGE EMAIL COURANT - UN PAR UN EN GROS */}
        {!emailsLoading && user && emails && emails.length > 0 && (
          <div className="absolute inset-4">
            {/* Carte email swipeable */}
            <div 
              className="h-full bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden"
              style={{
                transform: `translateX(${dragOffset}px) rotate(${dragOffset / 20}deg)`,
                transition: isDragging ? 'none' : isExiting ? 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)' : 'transform 0.3s ease-out',
              }}
              data-testid="email-card"
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
            >
              {/* Indicateurs d'action */}
              <div 
                className="absolute inset-0 flex items-center justify-center text-white text-4xl font-bold bg-red-500/90 z-10"
                style={{
                  opacity: Math.max(0, -dragOffset / 100),
                  visibility: dragOffset < -50 ? 'visible' : 'hidden'
                }}
              >
                🗑️ SUPPRIMER
              </div>
              
              <div 
                className="absolute inset-0 flex items-center justify-center text-white text-4xl font-bold bg-green-500/90 z-10"
                style={{
                  opacity: Math.max(0, dragOffset / 100),
                  visibility: dragOffset > 50 ? 'visible' : 'hidden'
                }}
              >
                ✅ CONSERVER
              </div>

              {/* Contenu de l'email */}
              {currentEmail ? (
                <div className="h-full flex flex-col">
                  {/* 👤 EXPÉDITEUR EN GROS */}
                  <div className="p-6 border-b-4 border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50">
                    <div className="flex items-center space-x-4">
                      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                        <span className="text-white font-bold text-xl">
                          {currentEmail.sender.split(' ').map(n => n[0]).join('').slice(0, 2)}
                        </span>
                      </div>
                      <div className="flex-1">
                        <h2 className="text-xl font-bold text-gray-900 leading-tight">{currentEmail.sender}</h2>
                        <p className="text-base text-gray-600 mt-1">{currentEmail.senderEmail}</p>
                        <p className="text-sm text-gray-500 mt-2">
                          {new Date(currentEmail.timestamp).toLocaleDateString('fr-FR', {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'long',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 📝 SUJET EN GROS */}
                  <div className="px-6 py-4 bg-yellow-50 border-b-2 border-yellow-200">
                    <h3 className="text-xl font-bold leading-tight text-gray-900">
                      {currentEmail.subject || 'Sans sujet'}
                    </h3>
                  </div>

                  {/* 📄 CONTENU EN GROS */}
                  <div className="flex-1 p-6 overflow-y-auto bg-white">
                    <div className="prose prose-base max-w-none">
                      <p className="text-lg leading-relaxed whitespace-pre-wrap text-gray-800">
                        {currentEmail.snippet || 'Aucun aperçu disponible pour cet email.'}
                      </p>
                    </div>
                  </div>

                  {/* 📊 FOOTER EN GROS */}
                  <div className="p-4 bg-gray-100 border-t-2 border-gray-200">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        {currentEmail.isUnread && (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-red-500 text-white">
                            🔴 Non lu
                          </span>
                        )}
                        {currentEmail.hasAttachment && (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-blue-500 text-white">
                            📎 Pièce jointe
                          </span>
                        )}
                      </div>
                      <span className="text-lg font-bold text-gray-700">
                        {currentEmailIndex + 1} / {emails.length}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-full flex items-center justify-center bg-red-50">
                  <div className="text-center p-8">
                    <div className="text-6xl mb-4">⚠️</div>
                    <h2 className="text-2xl font-bold mb-4 text-red-600">Email introuvable</h2>
                    <p className="text-lg text-gray-600">Index {currentEmailIndex} / {emails.length}</p>
                  </div>
                </div>
              )}
            </div>

            {/* 📋 INSTRUCTIONS EN GROS */}
            <div className="absolute bottom-20 left-4 right-4">
              <div className="bg-black/80 text-white text-center py-3 px-4 rounded-xl">
                <p className="text-base font-semibold">⬅️ Glissez pour SUPPRIMER • Glissez pour CONSERVER ➡️</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Actions */}
      <div className="bg-card border-t border-border p-4">
        <div className="flex items-center justify-center space-x-8 mb-4">
          <Button
            size="lg"
            variant="destructive"
            className="w-16 h-16 rounded-full shadow-lg"
            onClick={() => animateExit('left', handleDeleteCurrent)}
            disabled={!currentEmail || deleteEmailMutation.isPending || isExiting}
            data-testid="delete-button"
          >
            <Trash2 className="w-6 h-6" />
          </Button>
          
          <Button
            size="lg"
            variant="secondary"
            className="w-20 h-20 rounded-full shadow-lg"
            onClick={handleSkipCurrent}
            disabled={!currentEmail || isExiting}
            data-testid="skip-button"
          >
            <Undo className="w-8 h-8" />
          </Button>
          
          <Button
            size="lg"
            className="w-16 h-16 rounded-full shadow-lg bg-green-500 hover:bg-green-600 text-white"
            onClick={() => animateExit('right', handleKeepCurrent)}
            disabled={!currentEmail || keepEmailMutation.isPending || isExiting}
            data-testid="keep-button"
          >
            <Check className="w-6 h-6" />
          </Button>
        </div>
        
        {/* Progress indicator */}
        <div className="flex items-center justify-center">
          <span className="text-lg font-bold text-gray-700" data-testid="progress-text">
            {emails ? currentEmailIndex + 1 : 0} / {emails?.length || 0}
          </span>
        </div>
      </div>
    </div>
  );
}