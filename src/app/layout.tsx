import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import {
  Playfair_Display,
  DM_Sans,
  Fraunces,
  Plus_Jakarta_Sans,
  Cormorant_Garamond,
  DM_Serif_Display,
  Manrope,
  Nunito_Sans,
  Inter,
  Caveat,
} from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers/Providers';
import { AppFrame } from '@/components/layout/AppFrame';

// Both palettes ship their own pair of faces. Each is exposed under its own CSS
// variable; globals.css points --font-display-face / --font-body at the chosen pair.
// Rose Quartz Romance: Playfair Display for display moments, DM Sans for UI text.
const roseDisplayFont = Playfair_Display({
  variable: '--font-display-rose',
  subsets: ['latin'],
  display: 'swap',
});

const roseBodyFont = DM_Sans({
  variable: '--font-body-rose',
  subsets: ['latin'],
  display: 'swap',
});

// Peach Fuzz Morning: Fraunces (SOFT axis up for a rounded, warm serif) + Plus Jakarta Sans.
const peachDisplayFont = Fraunces({
  variable: '--font-display-peach',
  subsets: ['latin'],
  axes: ['SOFT', 'opsz'],
  display: 'swap',
});

const peachBodyFont = Plus_Jakarta_Sans({
  variable: '--font-body-peach',
  subsets: ['latin'],
  display: 'swap',
});

// The immersive themes bring their own typography, so these five faces exist
// only for them. preload is off deliberately: preloading would fetch all five
// on every page for every visitor, when any one couple ever sees two. Nothing
// references a variable unless that theme is active, so the browser fetches
// the pair it needs and skips the rest.
const cormorantFont = Cormorant_Garamond({
  variable: '--font-cormorant',
  subsets: ['latin'],
  weight: ['400', '600'],
  display: 'swap',
  preload: false,
});

const dmSerifFont = DM_Serif_Display({
  variable: '--font-dm-serif',
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  preload: false,
});

const manropeFont = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
});

const nunitoFont = Nunito_Sans({
  variable: '--font-nunito',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
});

const interFont = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
});

// Handwriting for the little world's captions — the diary's own voice.
// Not preloaded: it is only ever used inside the world card.
const handFont = Caveat({
  variable: '--font-hand',
  subsets: ['latin'],
  weight: ['500', '700'],
  display: 'swap',
  preload: false,
});

// Applies the saved appearance (light / dark / system), palette (rose / peach) and
// couple theme before first paint so there is no flash of the other look. The theme
// is mirrored to localStorage by AppShell; the couple row stays the source of truth,
// this is only the cache that avoids a flash while that row loads. data-motion is
// resolved here too, so the scenery is either moving or still from the first frame
// rather than starting and then stopping.
const preferencesScript = `try{var d=document.documentElement,a=localStorage.getItem('ourdiary-appearance');d.dataset.appearance=a==='dark'||a==='system'?a:'light';var p=localStorage.getItem('ourdiary-palette')==='peach'?'peach':'rose';d.dataset.palette=p;var t=localStorage.getItem('ourdiary-theme');if(t&&/^[a-z]+$/.test(t))d.dataset.theme=t;var mo=localStorage.getItem('ourdiary-motion');d.dataset.motion=(mo==='on')||(mo!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)?'on':'off';var c=p==='peach'?['#FFF8F3','#1C130E']:['#FFF7FA','#1A1015'];[['light',c[0]],['dark',c[1]]].forEach(function(e){var m=document.createElement('meta');m.name='theme-color';m.media='(prefers-color-scheme: '+e[0]+')';m.content=e[1];document.head.appendChild(m)})}catch(e){}`;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://ourdiary.app';

// theme-color is injected by preferencesScript instead of declared here, so the
// browser chrome follows the chosen palette. Declaring it in the viewport export
// as well would render a second, fixed pair of metas that wins on document order.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'OurDiary 💕 - Modern Relationship Web Space',
    template: '%s | OurDiary 💕',
  },
  description:
    'A modern, playful, colorful relationship web space for couples. Celebrate milestones, travel through the interactive toy train journey, cherish memories, and send wax-sealed love letters.',
  applicationName: 'OurDiary',
  authors: [{ name: 'OurDiary Team', url: siteUrl }],
  generator: 'Next.js',
  keywords: [
    'relationship diary',
    'couples journal',
    'relationship milestones',
    'anniversary countdown',
    'toy train journey',
    'love letters',
    'couple bucket list',
    'photo gallery',
    'shared notes',
    'romantic web app',
  ],
  creator: 'OurDiary',
  publisher: 'OurDiary',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: siteUrl,
    title: 'OurDiary 💕 - Modern Relationship Web Space',
    description:
      'A modern, playful, colorful relationship web application for couples with interactive memories, animated train journey, shared notes, and time letters.',
    siteName: 'OurDiary',
    images: [
      {
        url: 'https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?w=1200&h=630&auto=format&fit=crop&q=80',
        width: 1200,
        height: 630,
        alt: 'OurDiary - Modern Relationship Web Space for Couples',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'OurDiary 💕 - Modern Relationship Web Space',
    description:
      'A modern, playful, colorful relationship web application for couples with interactive memories, animated train journey, shared notes, and time letters.',
    images: [
      'https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?w=1200&h=630&auto=format&fit=crop&q=80',
    ],
  },
  // No `icons` here: app/favicon.ico, app/icon.svg and app/apple-icon.png are
  // picked up by Next's file conventions, which add the <link> tags themselves.
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-appearance="light"
      data-palette="rose"
      suppressHydrationWarning
      className={`${roseDisplayFont.variable} ${roseBodyFont.variable} ${peachDisplayFont.variable} ${peachBodyFont.variable} ${cormorantFont.variable} ${dmSerifFont.variable} ${manropeFont.variable} ${nunitoFont.variable} ${interFont.variable} ${handFont.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: preferencesScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-canvas text-ink font-sans">
        <Providers>
          {/* AppFrame reads the path to decide whether to draw the sidebar. On a
              page whose address is only known at request time (a memory's id),
              that read waits, so it needs a boundary to prerender around. */}
          <Suspense fallback={<div className="min-h-screen bg-canvas" aria-busy="true" />}>
            <AppFrame>{children}</AppFrame>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
