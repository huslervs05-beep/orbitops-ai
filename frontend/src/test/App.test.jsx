import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';

function renderWithRoute(initialEntry = '/') {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('OrbitOps AI Frontend', () => {
  it('renders the 3D landing page hero and story chapters', () => {
    renderWithRoute('/');
    expect(screen.getAllByText(/One Platform\. Smarter Business\./i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Your business shouldn’t run on scattered spreadsheets/i)).toBeInTheDocument();
  });

  it('renders login page with demo credentials helper and password toggle', () => {
    renderWithRoute('/login');
    expect(screen.getByText(/Operator Sign In/i)).toBeInTheDocument();
    const fillBtn = screen.getByRole('button', { name: /Fill Demo Credentials/i });
    fireEvent.click(fillBtn);
    expect(screen.getByLabelText(/Operator Email/i)).toHaveValue('elena@orbitops.ai');
  });

  it('redirects unauthenticated protected dashboard access to login', async () => {
    localStorage.removeItem('orbitops_token');
    renderWithRoute('/app/dashboard');
    expect(await screen.findByText(/Operator Sign In/i)).toBeInTheDocument();
  });
});
