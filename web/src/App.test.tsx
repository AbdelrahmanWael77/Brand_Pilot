import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { test, expect } from 'vitest';
import App from './App.tsx';

test('renders the app root while starting', () => {
  render(<MemoryRouter><App /></MemoryRouter>);
  expect(screen.getByTestId('app-root')).toBeInTheDocument();
});
