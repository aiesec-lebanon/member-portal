"use client";

import { useEffect, useState } from "react";

export function useScrollDirection() {
  const [scrollDirection, setScrollDirection] =
    useState("up");

  useEffect(() => {
    let lastScrollY = window.scrollY;

    const updateDirection = () => {
      const scrollY = window.scrollY;

      if (Math.abs(scrollY - lastScrollY) < 25)
        return;

      const direction =
        scrollY > lastScrollY
          ? "down"
          : "up";

      setScrollDirection(direction);

      lastScrollY =
        scrollY > 0
          ? scrollY
          : 0;
    };

    window.addEventListener(
      "scroll",
      updateDirection
    );

    return () =>
      window.removeEventListener(
        "scroll",
        updateDirection
      );
  }, []);

  return scrollDirection;
}