import { motion } from 'motion/react'

const variants = {
  primary:
    'bg-cobalt-600 hover:bg-cobalt-700 text-white shadow-sm hover:shadow-md hover:shadow-cobalt-600/25',
  secondary:
    'bg-surface text-ink border border-ink/15 hover:border-ink/35 hover:bg-surface-hover dark:bg-cobalt-900 dark:text-white dark:border-white/15 dark:hover:border-white/30 dark:hover:bg-cobalt-800',
  lime:
    'bg-lime-400 hover:bg-lime-300 text-ink font-bold border border-ink/10 hover:shadow-lime-400/30 shadow-sm',
  ghost:
    'bg-transparent text-muted hover:text-ink hover:bg-ink/5 dark:text-cobalt-200 dark:hover:text-white dark:hover:bg-white/10',
  outline:
    'bg-transparent text-cobalt-600 border border-cobalt-300 hover:bg-cobalt-50 dark:text-lime-300 dark:border-white/25 dark:hover:bg-white/5',
  danger: 'bg-danger hover:opacity-90 text-white',
}

const sizes = {
  sm: 'px-3 py-1.5 text-xs rounded-xl gap-1.5',
  md: 'px-4 py-2 text-sm rounded-xl gap-2',
  lg: 'px-5 py-2.5 text-sm sm:text-base rounded-2xl gap-2.5',
  xl: 'px-7 py-3.5 text-base sm:text-lg rounded-2xl gap-3 font-bold',
  icon: 'p-2 rounded-xl',
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  onClick,
  type = 'button',
  ...props
}) {
  return (
    <motion.button
      type={type}
      whileTap={{ scale: disabled ? 1 : 0.97 }}
      whileHover={{ scale: disabled ? 1 : 1.01 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      onClick={onClick}
      disabled={disabled}
      className={[
        'inline-flex items-center justify-center font-semibold cursor-pointer select-none',
        'transition-colors duration-150',
        'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
        variants[variant] || variants.primary,
        sizes[size] || sizes.md,
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </motion.button>
  )
}
