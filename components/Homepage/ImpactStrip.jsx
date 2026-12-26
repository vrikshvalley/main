import Link from 'next/link';
import { Droplets, Leaf, RotateCcw, ShieldCheck, TreeDeciduous, Truck } from 'lucide-react';
import { Counter } from '@/components/Homepage/ImpactCounter';
import '@/styles/impactStrip.scss';

const FIGURES = [
  { icon: Droplets, value: 500, unit: 'L', label: 'water saved' },
  { icon: Leaf, value: 10, unit: 'kg', label: 'waste composted' },
  { icon: TreeDeciduous, value: 1000, unit: '+', label: 'trees planted' },
];

const PROMISES = [
  { icon: Truck, title: 'Free shipping', text: 'Across India' },
  { icon: RotateCcw, title: 'Arrives damaged?', text: 'Report it in 48 hours' },
  { icon: ShieldCheck, title: 'Healthy plants', text: 'Checked before dispatch' },
  { icon: Leaf, title: 'Eco packaging', text: 'Sustainable planters' },
];

export default function ImpactStrip() {
  return (
    <div className="impactStrip">
      <h2>Our impact</h2>
      <p className="impactStrip__lead">
        A curated experience for plant lovers: discover, shop and care for plants,
        planters and home greens, all in one place.
      </p>
      <ul className="impactStrip__figures">
        {FIGURES.map(({ icon: Icon, value, unit, label }) => (
          <li key={label}>
            <span className="impactStrip__icon"><Icon size={20} aria-hidden="true" /></span>
            <span className="impactStrip__value"><Counter value={value} /><small>{unit}</small></span>
            <span className="impactStrip__label">{label}</span>
          </li>
        ))}
      </ul>
      <Link href="/where-nature-meets-nurture">Where Nature Meets Nurture</Link>
      <ul className="impactStrip__promises">
        {PROMISES.map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
            <span>
              <strong>{title}</strong>
              <span>{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
