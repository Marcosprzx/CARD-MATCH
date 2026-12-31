/**
 * usePresence — Hook dedicado al tracking de presencia en un canal
 * Usado independientemente de useGameState para la WaitingRoom
 */
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export function usePresence(channelName: string, userId: string | null) {
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!channelName || !userId) return;

    const channel = supabase.channel(channelName)
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const online = new Set<string>();

        Object.values(state).forEach((presences: any[]) => {
          presences.forEach((p) => {
            if (p.user_id) online.add(p.user_id);
          });
        });

        setOnlineUsers(online);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ user_id: userId, online_at: new Date().toISOString() });
        }
      });

    return () => {
      channel.untrack();
      channel.unsubscribe();
    };
  }, [channelName, userId]);

  const isOnline = useCallback(
    (uid: string) => onlineUsers.has(uid),
    [onlineUsers]
  );

  return { onlineUsers, isOnline };
}
