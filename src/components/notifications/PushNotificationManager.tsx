'use client';

import React, { useState, useEffect } from 'react';
import {
  isPushAlreadyGranted,
  restorePushSubscription,
  subscribeToPushNotifications,
} from '@/lib/notifications/push-service';

/**
 * PushNotificationManager:
 * - On app mount, silently reattaches existing subscriptions (no prompt if already granted).
 * - If NOT granted, shows a subtle one-time banner explaining the value.
 * - Never shows a popup/banner again once the user has granted or dismissed.
 */
export function PushNotificationManager() {
  const [showBanner, setShowBanner] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [isGranted, setIsGranted] = useState(false);

  useEffect(() => {
    // Only run in browser
    if (typeof window === 'undefined') return;
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return;

    const dismissed = localStorage.getItem('gocodar_push_dismissed') === 'true';

    if (isPushAlreadyGranted()) {
      // Already granted — silently restore subscription in background
      setIsGranted(true);
      restorePushSubscription();
    } else if (Notification.permission === 'denied') {
      // User explicitly denied — never ask again
      return;
    } else if (!dismissed) {
      // Show explanation banner after 3s (not immediately)
      const timer = setTimeout(() => setShowBanner(true), 3000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleEnable = async () => {
    setIsSubscribing(true);
    const success = await subscribeToPushNotifications();
    setIsSubscribing(false);
    if (success) {
      setIsGranted(true);
      setShowBanner(false);
    }
  };

  const handleDismiss = () => {
    localStorage.setItem('gocodar_push_dismissed', 'true');
    setIsDismissed(true);
    setShowBanner(false);
  };

  // Already granted — show a tiny non-intrusive status chip only
  if (isGranted) {
    return (
      <div className="fixed bottom-20 right-4 z-40 md:bottom-6">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-semibold text-emerald-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Build Alerts Active
        </div>
      </div>
    );
  }

  // Not granted and not dismissed — show value-proposition banner
  if (!showBanner || isDismissed) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-40 md:bottom-6 md:left-auto md:right-6 md:max-w-sm animate-slide-up">
      <div className="rounded-2xl bg-[#1c1c1e] border border-white/15 shadow-2xl p-4 space-y-3">
        {/* Icon + Title */}
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-[#2997ff]/15 border border-[#2997ff]/20 shrink-0">
            <svg className="w-5 h-5 text-[#2997ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 01-6 0v-1m6 0H9" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white">Enable Build Alerts</p>
            <p className="text-[11px] text-white/60 leading-relaxed mt-0.5">
              Get notified when your builds complete, deploys go live, or your AI agent needs attention — even when this tab is closed.
            </p>
          </div>
        </div>

        {/* Feature points */}
        <ul className="space-y-1 pl-1">
          {[
            '✓ Build completed or failed',
            '✓ Deployment went live',
            '✓ AI agent waiting for approval',
          ].map((item) => (
            <li key={item} className="text-[11px] text-white/50">{item}</li>
          ))}
        </ul>

        {/* Actions */}
        <div className="flex gap-2 pt-1">
          <button
            onClick={handleDismiss}
            className="flex-1 py-2 rounded-xl text-[11px] font-semibold text-white/50 hover:text-white hover:bg-white/5 transition"
          >
            Not Now
          </button>
          <button
            onClick={handleEnable}
            disabled={isSubscribing}
            className="flex-1 py-2 rounded-xl text-[11px] font-bold bg-[#2997ff] hover:bg-[#0077ed] disabled:opacity-60 text-white transition"
          >
            {isSubscribing ? 'Enabling...' : 'Enable Alerts'}
          </button>
        </div>
      </div>
    </div>
  );
}
