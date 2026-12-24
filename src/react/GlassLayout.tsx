import {
  createContext,
  useContext,
  useId,
  useRef,
  type ComponentPropsWithoutRef,
  type ElementType,
  type ReactNode,
} from 'react';
import { cx } from './cx';
import { renders } from './node';

/** The shared `name` of a single accordion's items; undefined when several can be open. */
const AccordionContext = createContext<string | undefined>(undefined);

export interface GlassAccordionProps {
  /** Default `multiple`. `single`: opening one closes the others. */
  type?: 'multiple' | 'single';
  /** <GlassAccordionItem> elements. */
  children?: ReactNode;
  className?: string;
}

/**
 * A list of titles that open to show their content. Native <details>, so it works before the
 * script loads, and find-in-page opens the item that holds the match. `single` is the browser's
 * own exclusive `name` group; one without it lets several stay open.
 */
export function GlassAccordion({ type = 'multiple', children, className }: GlassAccordionProps) {
  const name = useId();
  return (
    <AccordionContext.Provider value={type === 'single' ? name : undefined}>
      <div className={cx('glass-accordion', className)}>{children}</div>
    </AccordionContext.Provider>
  );
}

export interface GlassAccordionItemProps {
  title: ReactNode;
  defaultOpen?: boolean;
  onToggle?: (open: boolean) => void;
  children?: ReactNode;
  className?: string;
}

export function GlassAccordionItem({
  title,
  defaultOpen = false,
  onToggle,
  children,
  className,
}: GlassAccordionItemProps) {
  const name = useContext(AccordionContext);
  // A browser also sends `toggle` for a <details> that is open from the start.
  const known = useRef(defaultOpen);
  return (
    <details
      name={name}
      className={cx('glass-accordion-item', className)}
      // Set once, then left to the browser: React writes `open` again only when the prop changes.
      open={defaultOpen}
      onToggle={(e) => {
        // A nested <details> has a toggle of its own.
        if (e.target !== e.currentTarget || e.currentTarget.open === known.current) return;
        known.current = e.currentTarget.open;
        onToggle?.(known.current);
      }}
    >
      <summary className="glass-accordion-title">{title}</summary>
      <div className="glass-accordion-body">{children}</div>
    </details>
  );
}

export interface GlassTabBarProps {
  /** Names the navigation (aria-label). Translate it. */
  label: string;
  /** Pin it to the bottom of the screen, clear of the home indicator. */
  floating?: boolean;
  /** <GlassTabBarItem> elements, three to five of them. */
  children?: ReactNode;
  className?: string;
}

/**
 * The main navigation of an app: a glass capsule of links. For places in the app; use
 * <GlassTabs> for panels of one page. With `floating`, leave about 88px free under the page.
 */
export function GlassTabBar({ label, floating = false, children, className }: GlassTabBarProps) {
  return (
    <nav aria-label={label}>
      <ul className={cx('glass', 'glass-tabbar', floating && 'glass-tabbar-floating', className)}>
        {children}
      </ul>
    </nav>
  );
}

export type GlassTabBarItemProps<T extends ElementType = 'a'> = {
  /** A router's link component, or 'button'. Default 'a'. */
  as?: T;
  label: string;
  /** Decorative: the label names the item. */
  icon: ReactNode;
  /** This is the page being shown. */
  active?: boolean;
  /** A count or a short word on the icon. */
  badge?: ReactNode;
  /** The badge in words ("3 unread"), read after the label. Translate it. */
  badgeLabel?: string;
  className?: string;
} & Omit<
  ComponentPropsWithoutRef<T>,
  'as' | 'label' | 'icon' | 'active' | 'badge' | 'className' | 'children'
>;

export function GlassTabBarItem<T extends ElementType = 'a'>({
  as,
  label,
  icon,
  active = false,
  badge,
  badgeLabel,
  className,
  ...rest
}: GlassTabBarItemProps<T>) {
  const Component: ElementType = as ?? 'a';
  return (
    <li className="glass-tabbar-cell">
      <Component
        {...rest}
        aria-current={active ? 'page' : undefined}
        className={cx('glass-tabbar-item', className)}
      >
        <span className="glass-tabbar-icon" aria-hidden="true">
          {icon}
          {renders(badge) && <span className="glass-tabbar-badge">{badge}</span>}
        </span>
        <span className="glass-tabbar-item-label">{label}</span>
        {badgeLabel && <span className="glass-sr-only">{badgeLabel}</span>}
      </Component>
    </li>
  );
}
