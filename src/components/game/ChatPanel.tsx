/**
 * ChatPanel — Panel de chat en tiempo real durante la partida
 * Usa CDC de Supabase para recibir mensajes nuevos
 */
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import { useGameStore } from '../../stores/gameStore';
import type { ChatMessage } from '../../types/game';

interface ChatPanelProps {
  roomId: string;
}

export function ChatPanel({ roomId }: ChatPanelProps) {
  const { playerId } = useGameStore();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  /** Cargar mensajes iniciales */
  useEffect(() => {
    const fetchMessages = async () => {
      const { data } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true })
        .limit(100);

      if (data) setMessages(data as ChatMessage[]);
    };
    fetchMessages();
  }, [roomId]);

  /** Suscripción a mensajes nuevos */
  useEffect(() => {
    const channel = supabase
      .channel(`chat:${roomId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `room_id=eq.${roomId}`,
      }, (payload) => {
        const newMsg = payload.new as ChatMessage;
        setMessages((prev) => [...prev, newMsg]);

        if (!isOpen) {
          setUnread((n) => n + 1);
        }
      })
      .subscribe();

    return () => { channel.unsubscribe(); };
  }, [roomId, isOpen]);

  /** Auto-scroll al final cuando llega un mensaje */
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  /** Enviar mensaje */
  const sendMessage = async () => {
    const text = input.trim();
    if (!text) return;

    setInput('');
    await supabase.from('chat_messages').insert({
      room_id: roomId,
      player_id: playerId,
      message: text,
    });
  };

  const toggleChat = () => {
    setIsOpen(!isOpen);
    if (!isOpen) setUnread(0);
  };

  return (
    <>
      {/* Botón flotante para abrir/cerrar */}
      <motion.button
        className="fixed bottom-4 right-4 z-40 w-12 h-12 rounded-full
          bg-surface-light border border-white/10 flex items-center justify-center
          text-gray-400 hover:text-white hover:border-neon-purple/50 transition-colors"
        onClick={toggleChat}
        whileTap={{ scale: 0.9 }}
      >
        💬
        {unread > 0 && (
          <motion.span
            className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-neon-red
              text-white text-xs flex items-center justify-center font-bold"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
          >
            {unread > 9 ? '9+' : unread}
          </motion.span>
        )}
      </motion.button>

      {/* Panel del chat */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="fixed bottom-20 right-4 z-40 w-80 h-96 bg-surface border border-white/10
              rounded-xl flex flex-col overflow-hidden shadow-2xl"
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Chat</span>
              <button
                onClick={toggleChat}
                className="text-gray-500 hover:text-white transition-colors text-sm"
              >
                ✕
              </button>
            </div>

            {/* Mensajes */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2">
              {messages.map((msg) => {
                const isMine = msg.player_id === playerId;
                return (
                  <motion.div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <span className="text-[10px] text-gray-600 mb-0.5">
                      {isMine ? 'Tú' : 'Jugador'}
                    </span>
                    <div className={`px-3 py-1.5 rounded-xl text-sm max-w-[85%]
                      ${isMine
                        ? 'bg-neon-purple/20 text-neon-purple border border-neon-purple/20'
                        : 'bg-surface-light text-gray-300 border border-white/5'
                      }`}
                    >
                      {msg.message}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Input */}
            <div className="p-2 border-t border-white/5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                  placeholder="Escribe un mensaje..."
                  className="flex-1 px-3 py-2 bg-surface-light border border-white/5 rounded-lg
                    text-sm text-white placeholder:text-gray-600
                    focus:border-neon-purple/50 focus:outline-none transition-colors"
                  maxLength={200}
                />
                <button
                  onClick={sendMessage}
                  disabled={!input.trim()}
                  className="px-3 py-2 bg-neon-purple/20 text-neon-purple rounded-lg text-sm
                    hover:bg-neon-purple/30 disabled:opacity-30 disabled:cursor-not-allowed
                    transition-colors"
                >
                  ↑
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
