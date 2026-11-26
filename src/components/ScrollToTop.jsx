import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    // Always let the application control scroll position.
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    // Reset immediately when the route changes.
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

export default ScrollToTop;