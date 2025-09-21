import { useState, useRef, useCallback } from 'react';

interface SwipeGestureOptions {
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  threshold?: number;
}

export function useSwipeGesture({ onSwipeLeft, onSwipeRight, threshold = 100 }: SwipeGestureOptions) {
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [dragDirection, setDragDirection] = useState<'left' | 'right' | null>(null);
  
  const startX = useRef(0);
  const currentX = useRef(0);

  const handleStart = useCallback((clientX: number) => {
    setIsDragging(true);
    startX.current = clientX;
    currentX.current = clientX;
    setDragOffset(0);
    setDragDirection(null);
  }, []);

  const handleMove = useCallback((clientX: number) => {
    if (!isDragging) return;
    
    currentX.current = clientX;
    const offset = clientX - startX.current;
    setDragOffset(offset);
    
    if (Math.abs(offset) > 20) {
      setDragDirection(offset < 0 ? 'left' : 'right');
    }
  }, [isDragging]);

  const handleEnd = useCallback(() => {
    if (!isDragging) return;
    
    const offset = currentX.current - startX.current;
    
    if (Math.abs(offset) > threshold) {
      if (offset < 0) {
        onSwipeLeft();
      } else {
        onSwipeRight();
      }
    }
    
    setIsDragging(false);
    setDragOffset(0);
    setDragDirection(null);
  }, [isDragging, threshold, onSwipeLeft, onSwipeRight]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    handleStart(e.clientX);
  }, [handleStart]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    handleMove(e.clientX);
  }, [handleMove]);

  const handleMouseUp = useCallback(() => {
    handleEnd();
  }, [handleEnd]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    handleStart(e.touches[0].clientX);
  }, [handleStart]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    handleMove(e.touches[0].clientX);
  }, [handleMove]);

  const handleTouchEnd = useCallback(() => {
    handleEnd();
  }, [handleEnd]);

  return {
    isDragging,
    dragOffset,
    dragDirection,
    gestureHandlers: {
      onMouseDown: handleMouseDown,
      onMouseMove: handleMouseMove,
      onMouseUp: handleMouseUp,
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd,
    }
  };
}
