import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  BookHeart,
  Image as GalleryIcon,
  BookOpen,
  Globe2,
  Camera,
  Gift,
  BarChart3,
  Compass,
  Music4,
  CalendarDays,
  Dices,
  HeartHandshake,
  Hourglass,
  CheckSquare,
  Wallet,
  MessagesSquare,
  Gamepad2,
  HelpCircle,
  Sparkles,
  ThumbsDown,
  MailCheck,
  Ticket,
  MapPinned,
  ShoppingBag,
  Clock3,
  Plane,
  Package,
  SlidersHorizontal,
  Bell,
  ShieldCheck,
} from 'lucide-react';

export interface NavLink {
  name: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

// Every destination in the app, named once. The desktop sidebar and the phone
// menu both read this list, so a page is never called one thing on a laptop
// and another on a phone. Which section each link sits in lives in
// src/lib/features/nav-groups.ts.

/** Sits above the sections, on its own. */
export const TODAY_LINK: NavLink = { name: 'Today', href: '/dashboard', icon: LayoutDashboard };

export const NAV_LINKS: NavLink[] = [
  // Memories
  { name: 'Our Memories', href: '/memories', icon: BookHeart },
  { name: 'Photo Gallery', href: '/gallery', icon: GalleryIcon },
  { name: 'Memory Book', href: '/memory-book', icon: BookOpen },
  { name: 'Memory Globe', href: '/globe', icon: Globe2 },
  { name: 'Photo of My Day', href: '/photo-of-the-day', icon: Camera },
  { name: 'Year in Review', href: '/year-review', icon: Gift },
  { name: 'Love Stats', href: '/our-stats', icon: BarChart3 },
  { name: 'Train Journey', href: '/journey', icon: Compass, badge: 'Popular' },
  { name: 'Our Soundtrack', href: '/music', icon: Music4 },
  // Plan together
  { name: 'Calendar & Dates', href: '/calendar', icon: CalendarDays },
  { name: 'Let’s plan the date', href: '/spin-wheel', icon: Dices, badge: 'Fun' },
  { name: 'Date Ideas', href: '/date-ideas', icon: HeartHandshake },
  { name: 'Countdowns', href: '/countdowns', icon: Hourglass },
  { name: 'Bucket List', href: '/bucket-list', icon: CheckSquare },
  { name: 'Date Budget', href: '/budget', icon: Wallet },
  // Talk & play
  { name: 'Our Chat', href: '/chat', icon: MessagesSquare },
  { name: 'Couple Games', href: '/games', icon: Gamepad2 },
  { name: 'Couple Quizzes', href: '/quizzes', icon: HelpCircle },
  { name: 'Daily Spark', href: '/daily-spark', icon: Sparkles, badge: 'New' },
  { name: 'Bad Habits', href: '/habits', icon: ThumbsDown },
  // Little gestures
  { name: 'Time Letters', href: '/letters', icon: MailCheck },
  { name: 'Love Coupons', href: '/coupons', icon: Ticket, badge: 'Sweet' },
  { name: 'Surprise Notes', href: '/surprises', icon: MapPinned },
  { name: 'Gifts Wardrobe', href: '/gifts', icon: ShoppingBag },
  // Far apart
  { name: 'Long Distance', href: '/long-distance', icon: Clock3 },
  { name: 'Next Visit', href: '/trips', icon: Plane },
  { name: 'Care Packages', href: '/care-packages', icon: Package },
  // Settings & privacy
  { name: 'Settings', href: '/settings', icon: SlidersHorizontal },
  { name: 'Notifications', href: '/notifications', icon: Bell },
  { name: 'Privacy', href: '/privacy', icon: ShieldCheck },
];
