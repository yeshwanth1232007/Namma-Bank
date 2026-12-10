import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../../src/contexts/ThemeContext';
import { ToastProvider } from '../../src/contexts/ToastContext';
import { AuthProvider } from '../../src/contexts/AuthContext';
import { AppRoutes } from '../../src/App';
import { resetDemoDB } from '../../src/services/demoStore';
import { authService } from '../../src/services/authService';

function renderAppAt(route) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[route]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('UI Rendering, RBAC Route Protection & Theme Persistence', () => {
  beforeEach(() => {
    resetDemoDB();
    document.documentElement.classList.remove('dark');
  });

  it('TC41-TC43: Theme toggle switches between dark and light mode and persists in localStorage', async () => {
    const user = userEvent.setup();
    renderAppAt('/');

    const toggle = screen.getByTestId('theme-toggle');
    expect(window.localStorage.getItem('novabank_theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    await user.click(toggle);
    expect(window.localStorage.getItem('novabank_theme')).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('TC47: Unauthenticated user accessing /admin/dashboard is redirected to /admin/login', async () => {
    renderAppAt('/admin/dashboard');
    expect(await screen.findByText(/Administrator Console Login/i)).toBeInTheDocument();
  });

  it('TC19: Authenticated Customer attempting /owner/dashboard sees 403 Unauthorized screen', async () => {
    await authService.signInWithRole({
      email: 'arjun.mehta@novabank.demo',
      password: 'NovaCust@2026',
      expectedRole: 'customer',
    });

    renderAppAt('/owner/dashboard');
    expect(await screen.findByText(/403 — Unauthorized Access/i)).toBeInTheDocument();
  });

  it('TC45: Customer dashboard renders balances, filters transactions, and signs out', async () => {
    const user = userEvent.setup();
    await authService.signInWithRole({
      email: 'arjun.mehta@novabank.demo',
      password: 'NovaCust@2026',
      expectedRole: 'customer',
    });

    renderAppAt('/customer/dashboard');
    expect(await screen.findByTestId('total-balance')).toHaveTextContent('₹2,76,900.00');

    // Navigate to Transactions tab and filter
    await user.click(screen.getByRole('button', { name: /Transactions/i }));
    const searchInput = await screen.findByLabelText(/Search transactions/i);
    await user.type(searchInput, 'Rent');

    await waitFor(() => {
      expect(screen.getByText(/Shared Apartment Rent Split/i)).toBeInTheDocument();
    });

    // Logout
    await user.click(screen.getByTestId('logout-button'));
    expect(await screen.findByText(/Customer Sign In/i)).toBeInTheDocument();
  });
});
