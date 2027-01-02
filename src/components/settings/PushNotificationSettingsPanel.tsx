'use client';

import React, { useState, useEffect } from 'react';
import {
  subscribeToPushNotifications,
  sendLocalNotification,
} from '@/lib/notifications/push-service';

export function PushNotificationSettingsPanel() {
  const [permissionState, setPermissionState] = useState<string>('default');
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [testSent, setTestSent] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermissionState('unsupported');
      return;
    }
    setPermissionState(Notification.permission);
  }, []);

  const handleTogglePush = async () => {
    if (permissionState === 'granted') {
      await sendLocalNotification(
        'GoCodar Build Alert (Test)',
        'Push notifications are working cleanly! You will receive updates for builds, deploys, and agent tasks.'
      );
      setTestSent(true);
      setTimeout(() => setTestSent(false), 4000);
      return;
    }

    setIsSubscribing(true);
    const success = await subscribeToPushNotifications();
    setIsSubscribing(false);

    if (success || (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted')) {
      setPermissionState('granted');
      await sendLocalNotification(
        'GoCodar Push Notifications Enabled',
        'You will now get alerts for completed builds, deploys, and agent tasks.'
      );
      setTestSent(true);
      setTimeout(() => setTestSent(false), 4000);
    } else {
      if ('Notification' in window) {
        setPermissionState(Notification.permission);
      }
    }
  };

  const isGranted = permissionState === 'granted';
  const isDenied = permissionState === 'denied';

  return (
    <div className="p-6 rounded-lg bg-card border border-hairline text-ink font-sans space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-hairline">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-sm bg-parchment">
            <svg className="w-6 h-6 text-action" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 01-6 0v-1m6 0H9" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">Push & build notifications</h3>
            <p className="text-xs text-ink-muted">
              {isGranted
                ? 'Active — alerts sent for builds, deploys, and agent events'
                : isDenied
                ? 'Notifications blocked by browser settings'
                : 'Receive alerts when background builds or deploys finish'}
            </p>
          </div>
        </div>

        <span
          className={`px-2.5 py-0.5 rounded-full text-xs flex items-center gap-1.5 ${
            isGranted
              ? 'text-success bg-success/10'
              : isDenied
              ? 'text-danger bg-danger/10'
              : 'text-ink-muted bg-parchment'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isGranted ? 'bg-success' : isDenied ? 'bg-danger' : 'bg-ink-muted'}`} />
          {isGranted ? 'Enabled' : isDenied ? 'Blocked' : 'Disabled'}
        </span>
      </div>

      {/* Body / Action */}
      <div className="space-y-4">
        <p className="text-xs text-ink-soft leading-relaxed">
          Stay notified when your AI agent completes code generation, long-running build tasks finish, or deployments go live on Vercel/Netlify.
        </p>

        {isDenied && (
          <div className="p-3 rounded-sm bg-danger/10 text-danger text-xs flex items-start gap-2">
            <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Notifications are blocked in your browser settings. To enable, click the lock icon in your browser address bar and allow Notifications for this site.</span>
          </div>
        )}

        {testSent && (
          <div className="p-3 rounded-sm bg-success/10 text-success text-xs flex items-center gap-2">
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>Test notification triggered. Check system notifications.</span>
          </div>
        )}

        {!isDenied && (
          <button
            onClick={handleTogglePush}
            disabled={isSubscribing}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-full px-[22px] py-[11px] font-normal text-xs transition ${
              isGranted
                ? 'bg-transparent border border-action text-action'
                : 'bg-action hover:bg-action-focus text-on-action'
            }`}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 01-6 0v-1m6 0H9" />
            </svg>
            {isSubscribing
              ? 'Requesting permission...'
              : isGranted
              ? 'Send test notification'
              : 'Enable push notifications'}
          </button>
        )}
      </div>
    </div>
  );
}
