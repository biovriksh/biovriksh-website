"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

interface PreloaderProps {
  onComplete: () => void;
}

export default function Preloader({ onComplete }: PreloaderProps) {
  const [isBlurring, setIsBlurring] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleFinish = () => {
    setIsBlurring((prev) => (prev ? prev : true));
  };

  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.play().catch(() => {
        // Autoplay blocked -> finish quickly so site isn't stuck
        setTimeout(() => handleFinish(), 600);
      });
    }

    // Fast safety fallback so slow networks never stall on the 13.5MB intro video
    const timer = setTimeout(() => {
      handleFinish();
    }, 4500);

    return () => clearTimeout(timer);
  }, []);

  return (
    <motion.div
      id="preloader-overlay"
      className="fixed inset-0 z-[999999] bg-[#F2F2ED] flex items-center justify-center overflow-hidden pointer-events-auto w-full h-full"
      style={{ backgroundColor: "#F2F2ED" }}
      initial={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
      animate={
        isBlurring
          ? {
              opacity: 0,
              filter: "blur(24px)",
              scale: 1.03,
            }
          : {
              opacity: 1,
              filter: "blur(0px)",
              scale: 1,
            }
      }
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      onAnimationComplete={() => {
        if (isBlurring) {
          onComplete();
        }
      }}
    >
      {/* Skip button for instant entry */}
      <button
        type="button"
        onClick={handleFinish}
        className="absolute top-5 right-5 z-20 px-4 py-1.5 rounded-full bg-white/80 hover:bg-white border border-gray-200 text-xs font-bold text-[#016737] shadow-xs transition cursor-pointer"
      >
        Skip Intro →
      </button>

      {/* Video Container */}
      <div
        className="relative w-full max-w-3xl md:max-w-4xl px-4 sm:px-8 flex items-center justify-center bg-[#F2F2ED]"
        style={{ backgroundColor: "#F2F2ED" }}
      >
        <video
          ref={videoRef}
          src="/hero_intro_video.mp4"
          playsInline
          autoPlay
          muted
          preload="metadata"
          onEnded={handleFinish}
          onError={handleFinish}
          className="w-full h-auto max-h-[68vh] md:max-h-[540px] object-contain select-none bg-[#F2F2ED] mix-blend-darken"
          style={{ backgroundColor: "#F2F2ED" }}
        />
      </div>
    </motion.div>
  );
}
