import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ElementType,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { cx } from './cx';

export type GlassTone = 'light' | 'dark' | 'clear' | 'tinted' | 'tinted-secondary' | 'danger';
export type GlassThickness = 'thin' | 'regular' | 'thick';
export type GlassShape = 'sm' | 'md' | 'lg' | 'xl' | 'pill';

const TONE_CLASS: Record<GlassTone, string | undefined> = {
  light: undefined,
  dark: 'glass-dark',
  clear: 'glass-clear',
  tinted: 'glass-tinted',
  'tinted-secondary': 'glass-tinted-secondary',
  danger: 'glass-danger',
};

const THICKNESS_CLASS: Record<GlassThickness, string | undefined> = {
  thin: 'glass-thin',
  regular: undefined,
  thick: 'glass-thick',
};

const SHAPE_CLASS: Record<GlassShape, string | undefined> = {
  sm: 'glass-sm',
  md: undefined,
  lg: 'glass-lg',
  xl: 'glass-xl',
  pill: 'glass-pill',
};

export interface GlassOptions {
  tone?: GlassTone;
  thickness?: GlassThickness;
  shape?: GlassShape;
  /** Hover fill, press-scale and focus ring. Use for clickable surfaces. */
  interactive?: boolean;
  /** Float upward on hover. Use for cards. */
  lift?: boolean;
  /** Chromium-only SVG refraction (no-op elsewhere). Needs <GlassFilter /> mounted once. */
  refract?: boolean;
  /** Brightens near the pointer. Needs controls.css, and <GlassLight /> mounted once. */
  lit?: boolean;
}

/** The class list for a glass surface, for elements you can't swap for <Glass>. */
export function glassClasses({
  tone = 'light',
  thickness = 'regular',
  shape = 'md',
  interactive = false,
  lift = false,
  refract = false,
  lit = false,
}: GlassOptions = {}): string {
  return cx(
    'glass',
    TONE_CLASS[tone],
    THICKNESS_CLASS[thickness],
    SHAPE_CLASS[shape],
    interactive && 'glass-interactive',
    lift && 'glass-lift',
    refract && 'glass-refract',
    lit && 'glass-lit',
  );
}

export type GlassProps<T extends ElementType = 'div'> = GlassOptions & {
  as?: T;
  className?: string;
  children?: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, keyof GlassOptions | 'as' | 'className' | 'children'>;

function GlassInner<T extends ElementType = 'div'>(
  {
    as,
    tone,
    thickness,
    shape,
    interactive,
    lift,
    refract,
    lit,
    className,
    children,
    ...rest
  }: GlassProps<T>,
  ref: ForwardedRef<Element>,
) {
  const Component: ElementType = as ?? 'div';
  return (
    <Component
      ref={ref}
      className={cx(
        glassClasses({ tone, thickness, shape, interactive, lift, refract, lit }),
        className,
      )}
      {...rest}
    >
      {children}
    </Component>
  );
}

/** A Liquid Glass surface. Polymorphic: `<Glass as="nav" tone="dark" shape="pill">`. */
export const Glass = forwardRef(GlassInner) as <T extends ElementType = 'div'>(
  props: GlassProps<T> & { ref?: Ref<Element> },
) => ReactElement | null;
