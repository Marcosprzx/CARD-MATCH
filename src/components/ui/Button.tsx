/**
 * Button — Botón reutilizable con estilo neón/cyberpunk
 * Variantes: primary (púrpura), danger (rojo), ghost (transparente)
 */
import { motion } from 'framer-motion';
import type { ReactNode, ButtonHTMLAttributes } from 'react';

type ButtonVariant = 'primary' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
  isLoading?: boolean;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-neon-purple text-white border-neon-purple/50 hover:shadow-[0_0_20px_rgba(124,77,255,0.4)]',
  danger:
    'bg-neon-red text-white border-neon-red/50 hover:shadow-[0_0_20px_rgba(255,23,68,0.4)]',
  ghost:
    'bg-transparent text-gray-300 border-gray-600 hover:bg-white/5 hover:border-gray-500',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-sm rounded-lg',
  md: 'px-5 py-2.5 text-base rounded-xl',
  lg: 'px-8 py-3 text-lg rounded-xl',
};

export function Button({
  variant = 'primary',
  size = 'md',
  children,
  isLoading = false,
  fullWidth = false,
  disabled,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <motion.button
      className={`
        inline-flex items-center justify-center gap-2
        font-semibold border transition-all duration-200
        disabled:opacity-40 disabled:cursor-not-allowed
        ${VARIANT_CLASSES[variant]}
        ${SIZE_CLASSES[size]}
        ${fullWidth ? 'w-full' : ''}
        ${className}
      `}
      whileHover={!disabled ? { scale: 1.03 } : {}}
      whileTap={!disabled ? { scale: 0.97 } : {}}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading && (
        <svg
          className="animate-spin h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="12" cy="12" r="10"
            stroke="currentColor" strokeWidth="3" strokeLinecap="round"
            strokeDasharray="60" strokeDashoffset="20"
            opacity="0.4"
          />
          <circle
            cx="12" cy="12" r="10"
            stroke="currentColor" strokeWidth="3" strokeLinecap="round"
            strokeDasharray="15" strokeDashoffset="0"
          />
        </svg>
      )}
      {children}
    </motion.button>
  );
}
