import { motion, AnimatePresence } from 'framer-motion';
import { useSwipeGesture } from '@/hooks/useSwipeGesture';
import { Trash2, Check } from 'lucide-react';

interface SwipeableCardProps {
  children: React.ReactNode;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  isVisible: boolean;
  zIndex: number;
  scale?: number;
  yOffset?: number;
}

export function SwipeableCard({ 
  children, 
  onSwipeLeft, 
  onSwipeRight, 
  isVisible,
  zIndex,
  scale = 1,
  yOffset = 0
}: SwipeableCardProps) {
  const {
    isDragging,
    dragOffset,
    dragDirection,
    gestureHandlers
  } = useSwipeGesture({
    onSwipeLeft,
    onSwipeRight,
    threshold: 100
  });

  const rotation = isDragging ? dragOffset / 10 : 0;
  const opacity = isDragging ? Math.max(0.7, 1 - Math.abs(dragOffset) / 200) : 1;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className="absolute inset-x-4 bg-card rounded-lg shadow-lg border border-border select-none touch-none"
          style={{ 
            zIndex,
            top: `${16 + yOffset}px`,
          }}
          initial={{ scale: 0.9, opacity: 0, y: 50 }}
          animate={{ 
            scale,
            opacity: 1,
            y: 0,
            x: isDragging ? dragOffset : 0,
            rotate: rotation
          }}
          exit={{ 
            scale: 0.8, 
            opacity: 0, 
            x: dragDirection === 'left' ? -300 : dragDirection === 'right' ? 300 : 0,
            rotate: dragDirection === 'left' ? -15 : dragDirection === 'right' ? 15 : 0,
            transition: { duration: 0.3 }
          }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 30
          }}
          {...gestureHandlers}
          data-testid="swipeable-card"
        >
          {/* Action indicators */}
          <motion.div
            className="absolute left-4 top-1/2 transform -translate-y-1/2 text-destructive"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ 
              opacity: dragDirection === 'left' ? 1 : 0,
              scale: dragDirection === 'left' ? 1 : 0.8
            }}
            transition={{ duration: 0.2 }}
          >
            <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
          </motion.div>

          <motion.div
            className="absolute right-4 top-1/2 transform -translate-y-1/2 text-success"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ 
              opacity: dragDirection === 'right' ? 1 : 0,
              scale: dragDirection === 'right' ? 1 : 0.8
            }}
            transition={{ duration: 0.2 }}
          >
            <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center">
              <Check className="w-6 h-6" />
            </div>
          </motion.div>

          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
