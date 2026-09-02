import { useEffect, useRef, useState } from "react";

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  /** Distância (px) antes de entrar na tela para começar a baixar. */
  rootMargin?: string;
  placeholderClassName?: string;
}

/**
 * Só baixa a imagem quando ela realmente se aproxima da viewport.
 * Diferente de loading="lazy", o <img> nem recebe `src` antes disso,
 * evitando que dezenas de capas sejam baixadas de uma vez.
 */
const LazyImage = ({ src, alt, rootMargin = "300px", placeholderClassName, className, ...rest }: LazyImageProps) => {
  const ref = useRef<HTMLImageElement>(null);
  const [visible, setVisible] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin, visible]);

  return (
    <img
      ref={ref}
      src={visible ? src : undefined}
      alt={alt}
      loading="lazy"
      decoding="async"
      onLoad={() => setLoaded(true)}
      className={`${className || ""} ${!loaded ? `bg-muted animate-pulse ${placeholderClassName || "min-h-[120px]"}` : ""}`}
      {...rest}
    />
  );
};

export default LazyImage;
