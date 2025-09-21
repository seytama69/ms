import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Mail, Smartphone, Hand } from 'lucide-react';
import { motion } from 'framer-motion';

export default function AuthPage() {
  const { data: authUrl, isLoading } = useQuery<{ authUrl: string }>({
    queryKey: ['/api/auth/url'],
  });

  const handleLogin = () => {
    if (authUrl?.authUrl) {
      window.location.href = authUrl.authUrl;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/20 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="text-center mb-8">
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="w-20 h-20 rounded-full bg-gradient-to-br from-primary to-accent mx-auto mb-6 flex items-center justify-center"
            >
              <Mail className="w-10 h-10 text-primary-foreground" />
            </motion.div>
            <h1 className="text-3xl font-bold text-foreground mb-2">SwipeInbox</h1>
            <p className="text-muted-foreground text-lg">
              Gérez vos emails Gmail d'un simple geste
            </p>
          </div>

          <Card className="mb-8">
            <CardContent className="pt-6">
              <div className="space-y-6">
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: 0.4 }}
                  className="flex items-center space-x-4"
                >
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <Hand className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Hand pour trier</h3>
                    <p className="text-sm text-muted-foreground">
                      Gauche pour supprimer, droite pour conserver
                    </p>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: 0.5 }}
                  className="flex items-center space-x-4"
                >
                  <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center">
                    <Smartphone className="w-6 h-6 text-success" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Interface mobile</h3>
                    <p className="text-sm text-muted-foreground">
                      Optimisé pour l'utilisation tactile
                    </p>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: 0.6 }}
                  className="flex items-center space-x-4"
                >
                  <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                    <Mail className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">Synchronisation Gmail</h3>
                    <p className="text-sm text-muted-foreground">
                      Accès sécurisé à votre boîte de réception
                    </p>
                  </div>
                </motion.div>
              </div>
            </CardContent>
          </Card>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.8 }}
          >
            <Button
              onClick={handleLogin}
              disabled={isLoading || !authUrl}
              className="w-full h-12 text-lg font-semibold"
              data-testid="login-button"
            >
              {isLoading ? (
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                  <span>Chargement...</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <Mail className="w-5 h-5" />
                  <span>Se connecter avec Gmail</span>
                </div>
              )}
            </Button>
          </motion.div>

          <p className="text-xs text-muted-foreground text-center mt-6">
            En vous connectant, vous acceptez l'accès sécurisé à votre compte Gmail pour la gestion des emails.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
