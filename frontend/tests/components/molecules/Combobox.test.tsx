// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Combobox } from '@/components/molecules/Combobox';

// Explicit cleanup per test — vitest isn't configured with globals:true, so
// RTL's automatic cleanup hook isn't wired in. Without this, every render()
// accumulates into the same document and role queries return duplicates.
afterEach(() => cleanup());

// Radix Popover (via shadcn) measures its content with ResizeObserver and
// scrollIntoView, neither of which jsdom ships. Stubbing both keeps render
// from throwing — the tests below only assert trigger state, not the open
// portal, so we don't need full Popover behavior in jsdom.
beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView = vi.fn();
});

describe('Combobox', () => {
  it('renders the placeholder when no value is selected', () => {
    render(
      <Combobox
        value={null}
        onValueChange={vi.fn()}
        options={['CA', 'FL', 'TX']}
        placeholder="Select state"
      />,
    );
    const trigger = screen.getByRole('combobox');
    expect(trigger.textContent).toContain('Select state');
  });

  it('renders the selected value when one is set', () => {
    render(
      <Combobox
        value="CA"
        onValueChange={vi.fn()}
        options={['CA', 'FL', 'TX']}
        placeholder="Select state"
      />,
    );
    const trigger = screen.getByRole('combobox');
    expect(trigger.textContent).toContain('CA');
  });

  it('is disabled when the disabled prop is set', () => {
    render(
      <Combobox
        value={null}
        onValueChange={vi.fn()}
        options={[]}
        placeholder="Pick a state first"
        disabled
      />,
    );
    const trigger = screen.getByRole('combobox') as HTMLButtonElement;
    expect(trigger.disabled).toBe(true);
  });
});
