import { render, screen } from '@testing-library/react';
import { test, expect } from 'vitest';
import App from './App.tsx';

test('renders the app root', () => {
  render(<App />);
  expect(screen.getByTestId('app-root')).toBeInTheDocument();
});
