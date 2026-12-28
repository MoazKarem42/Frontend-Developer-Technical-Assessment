import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const config: Config = {
  darkMode: ['class'],
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'hsl(var(--bg-canvas))',
        surface: {
          DEFAULT: 'hsl(var(--bg-surface))',
          subtle: 'hsl(var(--bg-surface-subtle))',
          elevated: 'hsl(var(--bg-surface-elevated))',
        },
        overlay: 'hsl(var(--bg-overlay))',
        fg: {
          DEFAULT: 'hsl(var(--text-primary))',
          secondary: 'hsl(var(--text-secondary))',
          muted: 'hsl(var(--text-muted))',
          inverse: 'hsl(var(--text-inverse))',
          disabled: 'hsl(var(--text-disabled))',
        },
        border: {
          subtle: 'hsl(var(--border-subtle))',
          default: 'hsl(var(--border-default))',
          strong: 'hsl(var(--border-strong))',
          focus: 'hsl(var(--border-focus))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          hover: 'hsl(var(--primary-hover))',
          foreground: 'hsl(var(--primary-foreground))',
          subtle: 'hsl(var(--primary-subtle))',
          'subtle-fg': 'hsl(var(--primary-subtle-fg))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          hover: 'hsl(var(--secondary-hover))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          hover: 'hsl(var(--destructive-hover))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        status: {
          success: {
            DEFAULT: 'hsl(var(--status-success))',
            bg: 'hsl(var(--status-success-bg))',
            border: 'hsl(var(--status-success-border))',
            fg: 'hsl(var(--status-success-fg))',
          },
          warning: {
            DEFAULT: 'hsl(var(--status-warning))',
            bg: 'hsl(var(--status-warning-bg))',
            border: 'hsl(var(--status-warning-border))',
            fg: 'hsl(var(--status-warning-fg))',
          },
          error: {
            DEFAULT: 'hsl(var(--status-error))',
            bg: 'hsl(var(--status-error-bg))',
            border: 'hsl(var(--status-error-border))',
            fg: 'hsl(var(--status-error-fg))',
          },
          info: {
            DEFAULT: 'hsl(var(--status-info))',
            bg: 'hsl(var(--status-info-bg))',
            border: 'hsl(var(--status-info-border))',
            fg: 'hsl(var(--status-info-fg))',
          },
          pending: {
            DEFAULT: 'hsl(var(--status-pending))',
            bg: 'hsl(var(--status-pending-bg))',
            border: 'hsl(var(--status-pending-border))',
            fg: 'hsl(var(--status-pending-fg))',
          },
          accepted: {
            DEFAULT: 'hsl(var(--status-accepted))',
            bg: 'hsl(var(--status-accepted-bg))',
            border: 'hsl(var(--status-accepted-border))',
            fg: 'hsl(var(--status-accepted-fg))',
          },
          completed: {
            DEFAULT: 'hsl(var(--status-completed))',
            bg: 'hsl(var(--status-completed-bg))',
            border: 'hsl(var(--status-completed-border))',
            fg: 'hsl(var(--status-completed-fg))',
          },
          cancelled: {
            DEFAULT: 'hsl(var(--status-cancelled))',
            bg: 'hsl(var(--status-cancelled-bg))',
            border: 'hsl(var(--status-cancelled-border))',
            fg: 'hsl(var(--status-cancelled-fg))',
          },
          available: {
            DEFAULT: 'hsl(var(--status-available))',
            bg: 'hsl(var(--status-available-bg))',
            border: 'hsl(var(--status-available-border))',
            fg: 'hsl(var(--status-available-fg))',
          },
          'en-route': {
            DEFAULT: 'hsl(var(--status-en-route))',
            bg: 'hsl(var(--status-en-route-bg))',
            border: 'hsl(var(--status-en-route-border))',
            fg: 'hsl(var(--status-en-route-fg))',
          },
          busy: {
            DEFAULT: 'hsl(var(--status-busy))',
            bg: 'hsl(var(--status-busy-bg))',
            border: 'hsl(var(--status-busy-border))',
            fg: 'hsl(var(--status-busy-fg))',
          },
          offline: {
            DEFAULT: 'hsl(var(--status-offline))',
            bg: 'hsl(var(--status-offline-bg))',
            border: 'hsl(var(--status-offline-border))',
            fg: 'hsl(var(--status-offline-fg))',
          },
          stale: {
            DEFAULT: 'hsl(var(--status-stale))',
            bg: 'hsl(var(--status-stale-bg))',
            border: 'hsl(var(--status-stale-border))',
            fg: 'hsl(var(--status-stale-fg))',
          },
        },
        map: {
          bg: 'hsl(var(--map-bg))',
          grid: 'hsl(var(--map-grid))',
          zone: 'hsl(var(--map-zone))',
          route: 'hsl(var(--map-route))',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        'page-title': ['1.375rem', { lineHeight: '1.75rem', letterSpacing: '-0.02em', fontWeight: '600' }],
        'section-title': ['1rem', { lineHeight: '1.5rem', letterSpacing: '-0.01em', fontWeight: '600' }],
        'card-title': ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '-0.005em', fontWeight: '600' }],
        body: ['0.875rem', { lineHeight: '1.375rem', fontWeight: '400' }],
        'body-sm': ['0.8125rem', { lineHeight: '1.25rem', fontWeight: '400' }],
        label: ['0.75rem', { lineHeight: '1rem', fontWeight: '500' }],
        caption: ['0.6875rem', { lineHeight: '1rem', fontWeight: '400' }],
        'table-header': ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.04em', fontWeight: '600' }],
        'table-cell': ['0.8125rem', { lineHeight: '1.25rem', fontWeight: '400' }],
        metric: ['1.75rem', { lineHeight: '2rem', letterSpacing: '-0.025em', fontWeight: '600' }],
        'mono-sm': ['0.75rem', { lineHeight: '1rem', fontWeight: '500' }],
      },
      spacing: {
        sidebar: 'var(--sidebar-width)',
        header: 'var(--header-height)',
      },
      maxWidth: {
        content: '90rem',
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
      },
      boxShadow: {
        xs: 'var(--shadow-xs)',
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
      },
    },
  },
  plugins: [animate],
};

export default config;
