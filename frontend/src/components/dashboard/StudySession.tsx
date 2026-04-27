import { useEffect, useState, useCallback, useRef } from "react";
import { X, ChevronLeft, ChevronRight, RotateCw } from "lucide-react";
import type { Flashcard } from "../../hooks/useFlashcards";

type StudySessionProps = {
  flashcards: Flashcard[];
  onClose: () => void;
};
export function StudySession({ flashcards, onClose }: StudySessionProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentCard = flashcards[currentIndex];

  const handleNext = useCallback(() => {
    if (currentIndex < flashcards.length - 1) {
      setIsFlipped(false);
      setTimeout(() => setCurrentIndex((prev) => prev + 1), 150);
    }
  }, [currentIndex, flashcards.length]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setIsFlipped(false);
      setTimeout(() => setCurrentIndex((prev) => prev - 1), 150);
    }
  }, [currentIndex]);

  const handleFlip = useCallback(() => {
    setIsFlipped((prev) => !prev);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        handleFlip();
      } else if (e.key === "ArrowRight") {
        handleNext();
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleFlip, handleNext, handlePrev, onClose]);

  // Set fullscreen on mount
  useEffect(() => {
    const enterFullscreen = () => {
      const el = containerRef.current || document.documentElement;
      if (el.requestFullscreen) {
        el.requestFullscreen();
        setIsFullscreen(true);
      }
    };
    enterFullscreen();
    return () => {
      if (document.fullscreenElement) {
        document.exitFullscreen();
        setIsFullscreen(false);
      }
    };
  }, []);

  // Exit fullscreen when closing
  const handleClose = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
    onClose();
  }, [onClose]);

  // Toggle fullscreen
  const handleToggleFullscreen = useCallback(() => {
    const el = containerRef.current || document.documentElement;
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) {
        el.requestFullscreen();
        setIsFullscreen(true);
      }
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  // If session is complete, show overlay
  if (currentIndex === flashcards.length) {
    return (
      <div
        ref={containerRef}
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gray-900/95 text-white backdrop-blur-sm">
        <div className="bg-gray-800 rounded-2xl border border-gray-700 shadow-2xl p-12 flex flex-col items-center justify-center text-center max-w-md">
          <span className="text-2xl font-bold text-green-400 mb-4">
            Session Complete!
          </span>
          <p className="text-lg text-gray-300 mb-8">
            You've finished studying all your flashcards.
          </p>
          <button
            onClick={handleClose}
            className="px-8 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-lg shadow-blue-900/20 transition-all active:scale-95">
            Close
          </button>
        </div>
      </div>
    );
  }

  if (!currentCard) return null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gray-900/95 text-white backdrop-blur-sm">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-center">
        <div className="text-gray-400 font-medium">
          Card {currentIndex + 1} of {flashcards.length}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleToggleFullscreen}
            className="p-2 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white"
            aria-label={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}>
            {isFullscreen ? (
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round">
                <path d="M9 9L5 5M5 5v4M5 5h4" />
                <path d="M15 9l4-4M19 5v4M19 5h-4" />
                <path d="M15 15l4 4M19 19v-4M19 19h-4" />
                <path d="M9 15l-4 4M5 19v-4M5 19h4" />
              </svg>
            ) : (
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 9h6v6H9z" />
              </svg>
            )}
          </button>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white"
            aria-label="Close study session">
            <X size={24} />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full max-w-2xl px-6 mb-6">
        <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500 transition-all duration-300 ease-out"
            style={{
              width: `${((currentIndex + 1) / flashcards.length) * 100}%`,
            }}
          />
        </div>
      </div>

      {/* Card Container */}
      <div className="w-full max-w-2xl aspect-3/2 px-6 mb-8 perspective-[1000px]">
        <div
          className="relative w-full h-full cursor-pointer transition-transform duration-500"
          style={{
            transformStyle: "preserve-3d",
            transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
          }}
          onClick={handleFlip}>
          {/* Front */}
          <div
            className="absolute inset-0 bg-gray-800 rounded-2xl border border-gray-700 shadow-2xl p-8 flex flex-col items-center justify-center text-center"
            style={{ backfaceVisibility: "hidden" }}>
            <span className="text-sm font-semibold text-blue-400 uppercase tracking-wider mb-6">
              Question
            </span>
            <div className="flex-1 flex items-center justify-center overflow-y-auto w-full scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-transparent">
              <p className="text-2xl md:text-3xl font-medium leading-relaxed">
                {currentCard.question}
              </p>
            </div>
            <p className="text-sm text-gray-500 mt-6">
              Click or press Space to flip
            </p>
          </div>

          {/* Back */}
          <div
            className="absolute inset-0 bg-gray-800 rounded-2xl border border-gray-700 shadow-2xl p-8 flex flex-col items-center justify-center text-center"
            style={{
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
            }}>
            <span className="text-sm font-semibold text-green-400 uppercase tracking-wider mb-6">
              Answer
            </span>
            <div className="flex-1 flex items-center justify-center overflow-y-auto w-full scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-transparent">
              <p className="text-2xl md:text-3xl font-medium leading-relaxed">
                {currentCard.answer}
              </p>
            </div>
            <p className="text-sm text-gray-500 mt-6">
              Click or press Space to flip back
            </p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-6">
        <button
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className="flex items-center gap-2 px-6 py-3 rounded-lg bg-gray-800 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium">
          <ChevronLeft size={20} />
          Previous
        </button>

        <button
          onClick={handleFlip}
          className="flex items-center gap-2 px-8 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold shadow-lg shadow-blue-900/20 transition-all active:scale-95">
          <RotateCw size={20} />
          Flip
        </button>

        <button
          onClick={() => {
            if (currentIndex < flashcards.length - 1) {
              handleNext();
            } else {
              setCurrentIndex(flashcards.length); // triggers session complete
            }
          }}
          disabled={currentIndex === flashcards.length}
          className="flex items-center gap-2 px-6 py-3 rounded-lg bg-gray-800 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium">
          {currentIndex < flashcards.length - 1 ? (
            <>
              Next
              <ChevronRight size={20} />
            </>
          ) : (
            <>
              Finish
              <ChevronRight size={20} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
