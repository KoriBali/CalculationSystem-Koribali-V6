import { useState, useEffect } from "react";
import { ChevronUp } from "lucide-react";

export function ScrollToTopButton() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsVisible(window.scrollY > 250);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Scroll to top"
      title="Back to top"
      className={`print:hidden fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-[60] flex items-center justify-center w-11 h-11 bg-[#0d3b66]/65 backdrop-blur-[2px] text-white border border-white/25 rounded-full shadow-md hover:bg-[#0d3b66] hover:shadow-xl hover:scale-105 active:bg-[#0a2e50] active:scale-95 transition-all duration-300 ease-in-out cursor-pointer ${
        isVisible
          ? "opacity-100 translate-y-0"
          : "opacity-0 translate-y-10 pointer-events-none"
      }`}
    >
      <ChevronUp className="w-5 h-5" />
    </button>
  );
}
