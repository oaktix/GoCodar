'use client';

import React, { useState, useEffect } from 'react';
import { subscribeToPushNotifications } from '@/lib/notifications/push-service';

export function PromptsManager() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPwaPrompt, setShowPwaPrompt] = useState(false);
  const [showPushPrompt, setShowPushPrompt] = useState(false);

  useEffect(() => {
    // 1. Listen for PWA Install Event
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPwaPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // 2. Staggered Web Push Prompt: Show 5 seconds after mount
    const timer = setTimeout(() => {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        setShowPushPrompt(true);
      }
    }, 5000);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      clearTimeout(timer);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        console.log('User accepted PWA installation');
      }
      setDeferredPrompt(null);
    }
    setShowPwaPrompt(false);
  };

  const handleEnablePush = async () => {
    await subscribeToPushNotifications();
    setShowPushPrompt(false);
  };

  return (
    <div className="fixed bottom-20 right-4 left-4 sm:left-auto sm:w-96 z-40 space-y-3 pointer-events-none font-sans">
      {/* PWA Download Banner */}
      {showPwaPrompt && (
        <div className="pointer-events-auto p-4 rounded-2xl bg-[#1c1c1e]/90 border border-white/10 backdrop-blur-xl text-white shadow-2xl flex items-center justify-between gap-3 animate-slide-up">
          <div className="flex items-center gap-3">
            <img src="/icon-192.png" alt="GoCodar App" className="w-10 h-10 rounded-xl shadow-md" />
            <div>
              <h4 className="text-xs font-bold text-white">Install GoCodar App</h4>
              <p className="text-[11px] text-white/60">Add to home screen for native experience.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleInstallPwa}
              className="px-3 py-1.5 rounded-xl font-semibold bg-white text-black text-xs hover:bg-white/90 transition shadow"
            >
              Install
            </button>
            <button
              onClick={() => setShowPwaPrompt(false)}
              className="p-1 rounded-lg text-white/40 hover:text-white transition"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Web Push Notification Banner (Staggered 5s apart) */}
      {showPushPrompt && (
        <div className="pointer-events-auto p-4 rounded-2xl bg-[#1c1c1e]/90 border border-white/10 backdrop-blur-xl text-white shadow-2xl flex items-center justify-between gap-3 animate-slide-up">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">Enable Push Notifications</h4>
              <p className="text-[11px] text-white/60">Get alerts for builds & plan approvals.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleEnablePush}
              className="px-3 py-1.5 rounded-xl font-semibold bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 text-xs hover:opacity-90 transition shadow"
            >
              Enable
            </button>
            <button
              onClick={() => setShowPushPrompt(false)}
              className="p-1 rounded-lg text-white/40 hover:text-white transition"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
