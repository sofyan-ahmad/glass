import { GlassButton, toast } from '../src/react';
import { Copy } from './icons';

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied');
  } catch {
    toast.error('The browser refused the copy. Select the text instead.');
  }
}

export function CodeBlock({ code, label }: { code: string; label: string }) {
  return (
    <div className="code">
      {/* Focusable, so the keyboard can scroll a long line. */}
      <pre tabIndex={0} role="region" aria-label="Code">
        <code>{code}</code>
      </pre>
      <GlassButton
        variant="ghost"
        size="sm"
        density="compact"
        aria-label={label}
        onClick={() => void copyText(code)}
      >
        <Copy size={16} />
        Copy
      </GlassButton>
    </div>
  );
}
