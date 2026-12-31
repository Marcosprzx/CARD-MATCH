/**
 * Auth — Pantalla de autenticación (login, registro, o entrada rápida anónima)
 * DECISIÓN POR DEFECTO: se ofrece modo anónimo para facilitar pruebas
 */
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuthStore } from '../stores/authStore';
import { Button } from '../components/ui/Button';

type AuthMode = 'login' | 'register' | 'quick';

export function Auth() {
  const { signIn, signUp, signInAnonymously } = useAuthStore();
  const [mode, setMode] = useState<AuthMode>('quick');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    let result: { error: string | null };

    if (mode === 'quick') {
      if (!username.trim()) {
        setError('Ingresa un nombre');
        setIsLoading(false);
        return;
      }
      result = await signInAnonymously(username.trim());
    } else if (mode === 'login') {
      result = await signIn(email, password);
    } else {
      if (!username.trim()) {
        setError('Ingresa un nombre de usuario');
        setIsLoading(false);
        return;
      }
      result = await signUp(email, password, username.trim());
    }

    if (result.error) {
      setError(result.error);
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4">
      <motion.div
        className="w-full max-w-sm space-y-8"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {/* Logo */}
        <div className="text-center">
          <h1 className="text-5xl font-display font-black bg-gradient-to-r from-neon-purple to-neon-blue
            bg-clip-text text-transparent">
            CARD MATCH
          </h1>
          <p className="text-gray-500 text-sm mt-1">Entra para jugar</p>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Entrada rápida: solo nombre */}
          {mode === 'quick' && (
            <div>
              <label className="block text-sm text-gray-400 mb-1">Tu nombre</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="¿Cómo te llamas?"
                className="w-full px-4 py-3 bg-surface-light border border-gray-700 rounded-xl
                  text-white placeholder:text-gray-600
                  focus:border-neon-purple focus:outline-none focus:ring-1 focus:ring-neon-purple/50"
                autoFocus
                maxLength={20}
              />
            </div>
          )}

          {/* Email + Password para login/register */}
          {(mode === 'login' || mode === 'register') && (
            <>
              {mode === 'register' && (
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Nombre de usuario</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Tu apodo"
                    className="w-full px-4 py-3 bg-surface-light border border-gray-700 rounded-xl
                      text-white placeholder:text-gray-600
                      focus:border-neon-purple focus:outline-none"
                    maxLength={20}
                  />
                </div>
              )}
              <div>
                <label className="block text-sm text-gray-400 mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@email.com"
                  className="w-full px-4 py-3 bg-surface-light border border-gray-700 rounded-xl
                    text-white placeholder:text-gray-600
                    focus:border-neon-purple focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1">Contraseña</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 bg-surface-light border border-gray-700 rounded-xl
                    text-white placeholder:text-gray-600
                    focus:border-neon-purple focus:outline-none"
                />
              </div>
            </>
          )}

          {/* Error */}
          {error && (
            <p className="text-sm text-neon-red bg-neon-red/10 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          {/* Submit */}
          <Button type="submit" isLoading={isLoading} fullWidth size="lg">
            {mode === 'quick' ? 'Jugar ahora' : mode === 'login' ? 'Iniciar sesión' : 'Registrarse'}
          </Button>
        </form>

        {/* Switch entre modos */}
        <div className="flex flex-col items-center gap-2 text-sm">
          {mode === 'quick' && (
            <button
              onClick={() => setMode('login')}
              className="text-gray-500 hover:text-gray-300 transition-colors"
            >
              ¿Ya tienes cuenta? Inicia sesión
            </button>
          )}
          {mode === 'login' && (
            <>
              <button
                onClick={() => setMode('register')}
                className="text-gray-500 hover:text-gray-300 transition-colors"
              >
                ¿No tienes cuenta? Regístrate
              </button>
              <button
                onClick={() => setMode('quick')}
                className="text-neon-purple/70 hover:text-neon-purple transition-colors"
              >
                ← Entrada rápida
              </button>
            </>
          )}
          {mode === 'register' && (
            <>
              <button
                onClick={() => setMode('login')}
                className="text-gray-500 hover:text-gray-300 transition-colors"
              >
                ¿Ya tienes cuenta? Inicia sesión
              </button>
              <button
                onClick={() => setMode('quick')}
                className="text-neon-purple/70 hover:text-neon-purple transition-colors"
              >
                ← Entrada rápida
              </button>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
