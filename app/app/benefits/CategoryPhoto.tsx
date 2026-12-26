"use client";

import Image from "next/image";
import { useCallback, useState } from "react";

import styles from "./benefits.module.css";

// Stays invisible until the photo loads, so a category without one keeps its icon.
export function CategoryPhoto({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);
  const ref = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth > 0) setLoaded(true);
  }, []);
  return (
    <Image
      ref={ref}
      src={src}
      alt=""
      fill
      sizes="(max-width: 640px) 100vw, 400px"
      className={loaded ? styles.photoShown : styles.photo}
      // Next calls onLoad for failed images too, so check the photo really arrived.
      onLoad={(event) => setLoaded(event.currentTarget.naturalWidth > 0)}
    />
  );
}
