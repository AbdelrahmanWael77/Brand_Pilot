import { render } from '@testing-library/react';
import { test, expect } from 'vitest';
import { Icon } from './Icon.tsx';

test('out icon flips', () => {
  const { container } = render(<Icon name="out" />);
  expect(container.querySelector('svg')).toHaveClass('i', 'flip');
});

test('a normal icon does not flip and draws its paths', () => {
  const svg = render(<Icon name="dash" />).container.querySelector('svg')!;
  expect(svg).not.toHaveClass('flip');
  expect(svg.innerHTML).toContain('<rect');
});

test('unknown icon renders an empty svg', () => {
  const svg = render(<Icon name="nope" />).container.querySelector('svg')!;
  expect(svg).toBeInTheDocument();
  expect(svg.innerHTML).toBe('');
});

test('size sets width and height', () => {
  const svg = render(<Icon name="dash" size={20} />).container.querySelector('svg')!;
  expect(svg.getAttribute('width')).toBe('20');
  expect(svg.getAttribute('height')).toBe('20');
});
