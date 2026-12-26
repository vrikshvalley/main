'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import { 
  Home, 
  Grid3x3, 
  Star, 
  Heart, 
  Sparkles, 
  Leaf, 
  MessageCircle, 
  HelpCircle, 
  MapPin, 
  ImageIcon, 
  Info,
  Users,
  BookOpen,
  Crown
} from 'lucide-react';
import '@/styles/homeSidebar.scss';

export default function HomeSidebar() {
  const pathname = usePathname();
  const [activeSection, setActiveSection] = useState('hero');
  const [hoveredSection, setHoveredSection] = useState(null);
  const [pastHero, setPastHero] = useState(false);
  const sectionRefs = useRef({});
  // Keep sidebar fixed by default

  // Same order as the sections in app/page.jsx
  const sections = [
    { id: 'hero', label: 'Home', icon: Home },
    { id: 'impact', label: 'Impact', icon: Leaf },
    { id: 'featured', label: 'Featured', icon: Star },
    { id: 'why-choose', label: 'Why Us', icon: Heart },
    { id: 'shop-by-category', label: 'Categories', icon: Grid3x3 },
    { id: 'new-arrivals', label: 'New Arrivals', icon: Sparkles },
    { id: 'premium-collection', label: 'Premium', icon: Crown },
    { id: 'testimonials', label: 'Reviews', icon: MessageCircle },
    { id: 'faqs', label: 'FAQs', icon: HelpCircle },
    { id: 'location', label: 'Location', icon: MapPin },
    { id: 'gallery', label: 'Gallery', icon: ImageIcon },
    { id: 'about', label: 'About', icon: Info },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'blogs', label: 'Blogs', icon: BookOpen },
  ];
  
  // Only show on homepage
  const isHomePage = pathname === '/';

  useEffect(() => {
    if (!isHomePage) return;
    
    // Store references to all sections
    sections.forEach(section => {
      if (!section.divider) {
        const element = document.getElementById(section.id);
        if (element) {
          sectionRefs.current[section.id] = element;
        }
      }
    });

    // Throttled to one pass per animation frame (it reads section positions).
    let frame = 0;
    const update = () => {
      frame = 0;
      // Stay hidden over the hero so it never covers the hero copy.
      setPastHero(window.scrollY > window.innerHeight * 0.75);

      const scrollPosition = window.scrollY + window.innerHeight / 3;
      for (const section of sections) {
        const element = sectionRefs.current[section.id];
        if (element) {
          const { offsetTop, offsetHeight } = element;
          if (scrollPosition >= offsetTop && scrollPosition < offsetTop + offsetHeight) {
            setActiveSection(section.id);
            break;
          }
        }
      }
    };
    const handleScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    update(); // Initial check

    // Keep sidebar fixed; only track active section on scroll
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [isHomePage]);

  const scrollToSection = (id) => {
    const element = sectionRefs.current[id];
    if (element) {
      element.scrollIntoView({ 
        behavior: 'smooth',
        block: 'start'
      });
    }
  };

  if (!isHomePage) return null;

  const sidebar = (
    <aside className={`home-sidebar fixed ${pastHero ? 'is-visible' : ''}`} aria-hidden={!pastHero}>
      <nav className="sidebar-nav">
            {sections.map((section, idx) => {
              if (section.divider) {
                return (
                  <div key={`divider-${idx}`} className="sidebar-divider" />
                );
              }
              
              const Icon = section.icon;
              return (
                <button
                  key={section.id}
                  className={`sidebar-item ${activeSection === section.id ? 'active' : ''}`}
                  onClick={() => scrollToSection(section.id)}
                  onMouseEnter={() => setHoveredSection(section.id)}
                  onMouseLeave={() => setHoveredSection(null)}
                  aria-label={section.label}
                >
                  <Icon size={20} />
                  {hoveredSection === section.id && (
                    <span className="sidebar-tooltip">{section.label}</span>
                  )}
                  {activeSection === section.id && (
                    <motion.div
                      className="active-indicator"
                      layoutId="activeSection"
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    />
                  )}
                </button>
              );
            })}
          </nav>
    </aside>
  );

  // Render into document.body to avoid containment by transformed ancestors
  if (typeof document !== 'undefined') {
    return createPortal(sidebar, document.body);
  }

  return sidebar;
}
