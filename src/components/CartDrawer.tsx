'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Trash2, Plus, Minus, Sparkles, BookOpen, CheckCircle, Loader2 } from 'lucide-react';
import { CartItem, PurchasePayload } from '../types';
import { kindLabel } from '../lib/products';
import { authedFetch } from '../lib/api';
import { useSiteContent } from './SiteContentProvider';
import { bestOffer, offerAmounts, rupeesToPaise, evaluatePromo, paiseToRupees } from '../lib/promo';
import SmartImage from './SmartImage';
import BrandMark from './BrandMark';

interface CartDrawerProps {
  onRefreshCatalog: () => void;
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  onUpdateQuantity: (kind: string, id: string, delta: number) => void;
  onRemoveItem: (kind: string, id: string) => void;
  onClearCart: () => void;
  isSignedIn: boolean;
  userName: string;
  userEmail: string;
  onLogin: () => void;
  onPurchaseComplete: (payload: PurchasePayload) => Promise<void>;
  onOpenLibrary: () => void;
}

export default function CartDrawer({
  onRefreshCatalog,
  isOpen,
  onClose,
  cartItems,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  isSignedIn,
  userName,
  userEmail,
  onLogin,
  onPurchaseComplete,
  onOpenLibrary,
}: CartDrawerProps) {
  const [promoCode, setPromoCode] = useState<string>('');
  const [promoApplied, setPromoApplied] = useState<boolean>(false);
  const [promoError, setPromoError] = useState<string>('');
  const [isProcessingCheckout, setIsProcessingCheckout] = useState<boolean>(false);
  const [checkoutError, setCheckoutError] = useState<string>('');
  const [isCheckoutSuccess, setIsCheckoutSuccess] = useState<boolean>(false);
  const [downloadLinkCount, setDownloadLinkCount] = useState<number>(0);
  const [successItems, setSuccessItems] = useState<CartItem[]>([]);

  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector<HTMLElement>('button')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); }
      if (event.key !== 'Tab') return;
      const controls = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), a[href], [tabindex="0"]'
      );
      if (!controls?.length) return;
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus();
    };
  }, [isOpen, onClose]);

  const { content, day, refresh } = useSiteContent();
  if (!isOpen) return null;

  const subtotal = cartItems.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
  const promo = bestOffer(content.festivals, promoApplied ? promoCode : undefined, day);
  const { discount: appliedDiscount, total } = offerAmounts(subtotal, promo.rate);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError('');

    const result = evaluatePromo(promoCode);
    if (result.valid) {
      setPromoApplied(true);
    } else {
      setPromoApplied(false);
      setPromoError('Invalid code. Try SAKETH20');
    }
  };

  const handleCheckout = async () => {
    if (cartItems.length === 0) return;
    if (!isSignedIn) {
      onLogin();
      return;
    }

    if (typeof window === 'undefined' || !window.Razorpay) {
      setCheckoutError('Payment gateway is still loading. Please try again in a moment.');
      return;
    }

    setIsProcessingCheckout(true);
    setCheckoutError('');

    try {
      // 1. Create the order. The server computes the final amount from live
      //    prices + the promo code, so it is authoritative.
      const createResponse = await authedFetch('/api/create-order', {
        method: 'POST',
        body: JSON.stringify({
          items: cartItems.map((item) => ({ id: item.product.id, kind: item.product.kind, quantity: item.quantity })),
          promo: promoApplied ? promoCode.trim().toUpperCase() : undefined,
        }),
      });

      const order = await createResponse.json();
      if (!createResponse.ok || !order.order_id) {
        throw new Error(order.error || 'Failed to create your order. Please try again.');
      }

      if (Number(order.amount) !== rupeesToPaise(total)) {
        onRefreshCatalog();
        await refresh();
        throw new Error('The price changed. Review your cart and try again.');
      }

      // 2. Open the Razorpay Standard Checkout modal.
      await new Promise<void>((resolve, reject) => {
        let verifying = false;
        const options = {
          key: order.key_id,
          amount: order.amount,
          currency: order.currency,
          order_id: order.order_id,
          name: 'Fit Kaizen',
          description: `${cartItems.length} item${cartItems.length > 1 ? 's' : ''}`,
          prefill: { name: userName, email: userEmail },
          theme: { color: '#080808' },
          handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
            verifying = true;
            setCheckoutError('');
            try {
              // 3. Verify the signature server-side.
              const verifyResponse = await authedFetch('/api/verify-payment', {
                method: 'POST',
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              });

              const verified = await verifyResponse.json();
              if (!verifyResponse.ok || !verified.verified) {
                throw new Error(verified.error || 'We could not confirm your payment. Contact support if you were charged.');
              }

              // 4. Record the library entries (server may already have done it).
              await onPurchaseComplete({
                orderId: verified.order_id,
                paymentId: verified.payment_id,
                amount: paiseToRupees(verified.amount),
                currency: verified.currency,
                items: verified.items ?? [],
                recorded: Boolean(verified.recorded),
              });

              if(verified.items?.some((item:{kind:string})=>item.kind==='diet')){
                setIsCheckoutSuccess(false);
                setPromoCode('');
                setPromoApplied(false);
                resolve();
                return;
              }
              setDownloadLinkCount(order.items?.length ?? cartItems.length);
              setSuccessItems(cartItems);
              setIsCheckoutSuccess(true);
              resolve();
            } catch (verifyError) {
              reject(verifyError);
            }
          },
          modal: {
            ondismiss: () => {
              if (verifying) return;
              setCheckoutError('Payment cancelled. Your cart is saved.');
              resolve();
            },
          },
        };

        const razorpay = new window.Razorpay(options);
        razorpay.on('payment.failed', (failure: { error: { description?: string } }) => {
          if (!verifying) setCheckoutError(failure.error?.description || 'Payment failed. Please try another method.');
        });
        razorpay.open();
      });
    } catch (error) {
      console.error('Checkout failed:', error);
      setCheckoutError(error instanceof Error ? error.message : 'Checkout failed. Please try again.');
    } finally {
      setIsProcessingCheckout(false);
    }
  };

  const handleCloseSuccess = () => {
    setIsCheckoutSuccess(false);
    onClearCart();
    onClose();
    setPromoCode('');
    setPromoApplied(false);
    setCheckoutError('');
  };

  return (
    <div className="fixed inset-0 z-[200] flex justify-end">
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Shopping cart" className="relative w-full max-w-md bg-[#080808] border-l border-[#262626] h-dvh flex flex-col justify-between shadow-2xl z-10">
        {/* Header */}
        <div className="flex justify-between items-center px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-4 border-b border-[#262626]">
          <div className="flex items-center gap-2.5">
            <BrandMark size={28} alt="" />
            <span className="font-serif text-base text-white font-semibold">Cart</span>
            <span className="font-sans text-xs text-[#a3a3a3]">({cartItems.length})</span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close cart"
            className="text-[#a3a3a3] hover:text-white transition-colors p-1 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-grow overflow-y-auto px-5 py-6 space-y-4">
          {isCheckoutSuccess ? (
            <div className="text-center py-8 space-y-5">
              <div className="w-14 h-14 rounded-full bg-white/10 border border-white/30 flex items-center justify-center mx-auto">
                <CheckCircle className="w-7 h-7 text-white" />
              </div>
              <div>
                <h3 className="font-serif text-xl text-white font-semibold mb-1">Payment Successful</h3>
                <p className="font-sans text-xs text-[#a3a3a3]">Your items are now in your library. <a className="underline" href="/account/billing">View receipt</a></p>
              </div>
              <div className="bg-[#111111] border border-[#262626] rounded-xl p-4 space-y-3 text-left">
                <span className="font-sans text-[9px] tracking-wider text-[#ffffff] font-semibold uppercase">Your Items ({downloadLinkCount})</span>
                {successItems.map((item) => (
                  <div key={`${item.product.kind}:${item.product.id}`} className="flex justify-between items-center text-xs pb-2 border-b border-[#262626] last:border-none last:pb-0">
                    <span className="text-white font-medium truncate max-w-[70%]">{item.product.title}</span>
                    {item.product.pdf_url ? (
                      <button onClick={() => { handleCloseSuccess(); onOpenLibrary(); }}
                        className="flex items-center gap-1 text-[#ffffff] hover:text-[#d4d4d4] font-bold text-[9px] tracking-wider uppercase">
                        <BookOpen className="w-3 h-3" /> Read
                      </button>
                    ) : (
                      <span className="text-[#a3a3a3] font-bold text-[9px] tracking-wider uppercase">{kindLabel(item.product.kind)}</span>
                    )}
                  </div>
                ))}
              </div>
              <button onClick={handleCloseSuccess}
                className="w-full py-3 bg-[#ffffff] hover:bg-[#d4d4d4] text-[#080808] font-sans font-bold text-[10px] tracking-wider uppercase rounded-lg transition-all">
                Continue Shopping
              </button>
            </div>
          ) : cartItems.length === 0 ? (
            <div className="text-center py-20 space-y-4">
              <div className="text-4xl text-[#262626]">∅</div>
              <p className="font-serif text-base text-white">Your cart is empty</p>
              <p className="font-sans text-xs text-[#a3a3a3]">Add some cookbooks, plans, or sessions to get started.</p>
              <button onClick={onClose}
                className="px-5 py-2.5 bg-[#111111] hover:bg-[#171717] text-white text-[10px] font-bold tracking-wider uppercase rounded-lg border border-[#262626] transition-all">
                Browse Cookbooks
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {cartItems.map((item) => (
                <div key={`${item.product.kind}:${item.product.id}`}
                  className="flex items-center gap-3 bg-[#111111] border border-[#262626] rounded-xl p-3 hover:border-[#ffffff]/20 transition-all">
                  <div className="w-16 h-16 rounded-lg bg-[#262626] overflow-hidden flex-shrink-0">
                    <SmartImage src={item.product.image} alt={item.product.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-grow min-w-0 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <span className="text-[8px] font-sans font-bold tracking-wider text-[#ffffff] uppercase">{kindLabel(item.product.kind)}</span>
                        <h4 className="font-serif text-sm font-semibold text-white leading-tight line-clamp-2">{item.product.title}</h4>
                      </div>
                      <button onClick={() => onRemoveItem(item.product.kind, item.product.id)}
                        className="text-[#a3a3a3] hover:text-white transition-colors flex-shrink-0">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex justify-between items-center">
                      {item.product.kind === 'cookbook' ? <span className="text-xs text-white/60">Digital edition</span> :
                      <div className="flex items-center bg-[#080808] rounded-lg border border-[#262626]">
                        <button onClick={() => onUpdateQuantity(item.product.kind, item.product.id, -1)}
                          className="px-2 py-1 text-[#a3a3a3] hover:text-white transition-colors">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-sans text-xs font-bold text-white px-2.5">{item.quantity}</span>
                        <button onClick={() => onUpdateQuantity(item.product.kind, item.product.id, 1)}
                          className="px-2 py-1 text-[#a3a3a3] hover:text-white transition-colors">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>}
                      <span className="font-serif text-sm font-bold text-white">
                        ₹{(item.product.price * item.quantity).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              {/* Promo Code */}
              <div className="pt-4 border-t border-[#262626]">
                {promo.festival && <p className="mb-3 text-sm text-orange-200">{promo.label} applied automatically. Only the best offer applies.</p>}
                {promoApplied ? (
                  <div className="bg-white/10 border border-white/20 px-4 py-3 rounded-lg text-xs text-white flex justify-between items-center">
                    <div className="flex items-center gap-1.5 font-bold text-[10px] uppercase">
                      <Sparkles className="w-3.5 h-3.5" /> {promo.festival ? 'Better festival offer applied' : promo.label + ' applied'}
                    </div>
                    <button onClick={() => { setPromoApplied(false); setPromoCode(''); }}
                      className="text-[#ffffff] underline text-[10px]">Remove</button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyPromo} className="flex gap-2">
                    <input type="text" value={promoCode} onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="Promo code"
                      className="flex-1 bg-[#080808] border border-[#262626] text-white rounded-lg px-4 py-2.5 text-xs focus:outline-none focus:border-[#ffffff]" />
                    <button type="submit"
                      className="bg-[#111111] hover:bg-[#171717] text-white text-[10px] font-bold tracking-wider px-4 py-2.5 rounded-lg border border-[#262626] transition-all uppercase">
                      Apply
                    </button>
                  </form>
                )}
                {promoError && <p className="text-[10px] text-white/70 mt-1.5">{promoError}</p>}
              </div>
            </div>
          )}
        </div>

        {/* Footer with Totals */}
        {!isCheckoutSuccess && cartItems.length > 0 && (
          <div className="border-t border-[#262626] px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 bg-[#080808]">
            {checkoutError && (
              <div className="rounded-lg border border-white/25 bg-white/5 px-4 py-3 text-[11px] text-white/75 leading-relaxed">
                {checkoutError}
              </div>
            )}
            <div className="space-y-1.5 text-xs font-sans">
              <div className="flex justify-between text-[#a3a3a3]">
                <span>Subtotal</span>
                <span>₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              {promo.valid && (
                <div className="flex justify-between text-white">
                  <span>Discount ({promo.label})</span>
                  <span>-₹{appliedDiscount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-white border-t border-[#262626] pt-2.5 mt-2.5">
                <span>Total</span>
                <span className="text-[#ffffff]">₹{total.toLocaleString('en-IN')}</span>
              </div>
            </div>
            <button onClick={handleCheckout} disabled={isProcessingCheckout} aria-busy={isProcessingCheckout}
              className="w-full py-3.5 bg-[#ffffff] hover:bg-[#d4d4d4] disabled:opacity-40 text-[#080808] font-sans font-bold text-xs tracking-wider rounded-lg transition-all uppercase flex items-center justify-center gap-2">
              {isProcessingCheckout ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
              ) : isSignedIn ? (
                `Pay ₹${total.toLocaleString('en-IN')}`
              ) : (
                'Sign In to Checkout'
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
