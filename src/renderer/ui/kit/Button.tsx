// Shared buttons. They use the global classes of the design system (primary, chip, icon-btn), so the look comes from one place and every screen built from these gets the same
// sizes, hover, focus, pressed and disabled states (see polish2.css, switches.css, align2.css). Use these in new code instead of writing a new CSS rule for a button.
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { KitIcon, type KitIconName } from './Icon';
import './kit.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const CLASS: Record<ButtonVariant, string> = { primary: 'primary', secondary: 'chip', ghost: 'chip ghost', danger: 'chip danger' };

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: ButtonVariant; icon?: KitIconName; children?: ReactNode }

/** One primary button per screen; everything else is secondary (the default), ghost (quiet) or danger. */
export function Button({ variant = 'secondary', icon, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} {...rest} className={CLASS[variant] + (className ? ' ' + className : '')}>
      {icon && <KitIcon name={icon} size={16} />}
      {children}
    </button>
  );
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> { icon: KitIconName; label: string }

/** A button with only an icon. The label is the accessible name and the tooltip. */
export function IconButton({ icon, label, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button type={type} {...rest} className={'icon-btn' + (className ? ' ' + className : '')} aria-label={label} title={label}>
      <KitIcon name={icon} />
    </button>
  );
}
