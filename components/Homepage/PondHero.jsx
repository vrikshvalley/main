'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Newsreader } from 'next/font/google';
import { ArrowRight } from 'lucide-react';
import '@/styles/pondHero.scss';

const serif = Newsreader({ weight: '500', subsets: ['latin'], display: 'swap' });

/**
 * Home hero: a bark photo that grows moss under the pointer (lib/moss.js), with
 * the headline, the buttons and, on wide screens, the collection cards on it.
 * styles/pondHero.scss places the photo so its dark foliage is always behind the
 * headline, which is why nothing is laid over the photo to make text readable.
 */

const PHONE = '(max-width: 599px) and (max-aspect-ratio: 3/4)';

const COLLECTIONS = [
  { name: 'Indoor Plants', href: '/category/plants/indoor-plants', image: 'indoor' },
  { name: 'Succulents', href: '/category/plants/succulents', image: 'succulents' },
  { name: 'Planters', href: '/category/planters', image: 'planters' },
  { name: 'Plant Care', href: '/category/plant-care', image: 'care' },
  { name: 'Home Decor', href: '/category/decor', image: 'decor' },
  { name: 'Seeds', href: '/category/seeds', image: 'seeds' },
  { name: 'Accessories', href: '/category/accessories', image: 'accessories' },
];

export default function PondHero() {
  const rootRef = useRef(null);
  const bareRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    let destroy;
    let cancelled = false;

    const start = async () => {
      const { createMoss } = await import('@/lib/moss');
      if (!cancelled) destroy = createMoss(rootRef.current, bareRef.current, canvasRef.current);
    };

    // wait until the intro loader is over before initializing the canvas
    const afterIntro = () => {
      if (document.documentElement.hasAttribute('data-initial-loader')) {
        window.addEventListener('vv:intro-done', start, { once: true });
      } else start();
    };

    if (document.readyState === 'complete') afterIntro();
    else window.addEventListener('load', afterIntro, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener('load', afterIntro);
      window.removeEventListener('vv:intro-done', start);
      destroy?.();
    };
  }, []);

  return (
    <div className="pondHero" ref={rootRef}>
      <div className="heroPhoto">
        {/* Made by tools/moss-layer.mjs. The phone copy is sharp only in the part a phone shows. */}
        <picture>
          <source type="image/avif" media={PHONE} srcSet="/hero/moss-bare-phone.avif" />
          <source type="image/avif" srcSet="/hero/moss-bare.avif" />
          {/* data-fade: app/layout.js shows it as soon as it has loaded */}
          <img
            ref={bareRef}
            src="/hero/moss-bare.webp"
            alt=""
            width={1920}
            height={1080}
            draggable={false}
            fetchPriority="high"
            className="img-fade"
            data-fade=""
            suppressHydrationWarning
          />
        </picture>
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>

      <h1 className="heroTitle pondFade" style={{ '--d': '0.05s' }}>
        Bring nature home,{' '}
        <br />
        <span className={serif.className}>One leaf at a time</span>
      </h1>
      <div className="heroActions pondFade" style={{ '--d': '0.15s' }}>
        <Link prefetch={false} href="/products" className="heroButton heroButton--primary">
          Shop now <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link href="#featured" className="heroButton">
          Get personalised picks
        </Link>
      </div>

      <nav className="heroCollections pondFade" style={{ '--d': '0.35s' }} aria-label="Shop by collection">
        <ul>
          {COLLECTIONS.map(({ name, href, image }) => (
            <li key={name}>
              <Link prefetch={false} href={href}>
                <img src={`/hero/tiles/${image}.webp`} alt="" width={224} height={224} decoding="async" />
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
