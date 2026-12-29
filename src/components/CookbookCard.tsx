'use client';

import React, { useId, useState } from 'react';
import { Check, ChevronDown, ShoppingBag } from 'lucide-react';
import { COOKBOOKS_DATA } from '../data';
import { Cookbook } from '../types';
import { bestOffer, offerAmounts } from '../lib/promo';
import { useSiteContent } from './SiteContentProvider';
import CookbookPreview from './CookbookPreview';
import SmartImage from './SmartImage';

export function cookbookRow(books: Cookbook[]) {
  const entries = books.map(book => ({ book, preview: false }));
  if (!books.length || books.length >= 3) return entries;
  const candidates = COOKBOOKS_DATA.filter(item => item.category !== 'bundle' && !books.some(book =>
    book.id === item.id || book.title.trim().toLowerCase() === item.title.toLowerCase() || book.image === item.image
  ));
  return entries.concat(candidates.slice(-(3 - books.length)).map(book => ({ book, preview: true })));
}

export default function CookbookCard({ book, onAdd, onLibrary, added = false }: {
  book: Cookbook;
  onLibrary?: () => void;
  onAdd?: () => void;
  added?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const { content, day } = useSiteContent();
  const copy = content.pages.Cookbooks;
  const offer = bestOffer(content.festivals, undefined, day);
  const { total } = offerAmounts(book.price, offer.rate);
  const details = useId();
  const discount = book.oldPrice > book.price;
  const handleCardPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const card = event.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    card.style.setProperty('--tilt-x', `${((0.5 - y) * 3).toFixed(2)}deg`);
    card.style.setProperty('--tilt-y', `${((x - 0.5) * 4).toFixed(2)}deg`);
    card.style.setProperty('--glow-x', `${(x * 100).toFixed(1)}%`);
    card.style.setProperty('--glow-y', `${(y * 100).toFixed(1)}%`);
  };

  const handleCardPointerLeave = (event: React.PointerEvent<HTMLElement>) => {
    const card = event.currentTarget;
    card.style.removeProperty('--tilt-x');
    card.style.removeProperty('--tilt-y');
    card.style.removeProperty('--glow-x');
    card.style.removeProperty('--glow-y');
  };

  return (
    <div className="cookbook-stage min-w-0">
      <article className="cookbook-card edition" onPointerMove={handleCardPointerMove} onPointerLeave={handleCardPointerLeave}>
        <span aria-hidden="true" className="cookbook-spine" />
        <button className="cookbook-cover" aria-expanded={expanded} aria-controls={details}
          aria-label={`Details for ${book.title}`} onClick={() => setExpanded(!expanded)}>
          <SmartImage src={book.image} alt={book.title} />
        </button>
        <div className="edition-copy">
          <div className="edition-meta">
            <span>{book.category.replaceAll('-', ' ')} · {copy.format}</span>
            {onAdd ? book.tag && <strong>{book.tag}</strong> : <strong>{copy.preview}</strong>}
          </div>
          <h3>{book.title}</h3>
          <p className={expanded ? '' : 'line-clamp-2'}>{book.description}</p>
          <div id={details} hidden={!expanded}>
            <ul>{book.features.map(feature => <li key={feature}><Check size={16} />{feature}</li>)}</ul>
            {book.macros && <p>{book.macros}</p>}
          </div>
          <button className="edition-details" aria-controls={details} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? copy.collapse : copy.inside} <ChevronDown size={16} />
          </button>
          <CookbookPreview key={book.pdfUrl || book.id} book={book}
            action={onLibrary ? 'Open My Library' : added ? undefined : `Add to cart · ₹${total.toLocaleString('en-IN')}`}
            onAction={onLibrary ?? (added ? undefined : onAdd)}/>
          <div className="edition-buy">
            {onLibrary ? <button className="cookbook-add" onClick={onLibrary} aria-label={`Find ${book.title} in My Library`}><Check size={16}/> In My Library</button> : onAdd ? <>
            {offer.valid && <div className="w-full break-words text-xs text-orange-200">{offer.label}</div>}
            <div>₹{total.toLocaleString('en-IN')} {(offer.valid || discount) && <s>₹{(offer.valid ? book.price : book.oldPrice).toLocaleString('en-IN')}</s>}</div>
            <button className="cookbook-add" onClick={onAdd} aria-label={`Add ${book.title} to cart`}>
              {added ? <Check size={16}/> : <ShoppingBag size={16}/>} {added ? copy.added : copy.add}
            </button>
            </> : <span className="text-sm text-white/70">{copy.unavailable}</span>}
          </div>
        </div>
      </article>
    </div>
  );
}
