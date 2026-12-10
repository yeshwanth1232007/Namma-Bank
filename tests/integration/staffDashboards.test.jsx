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

describe('Employee, Admin & Owner Dashboards Integration', () => {
  beforeEach(() => {
    resetDemoDB();
  });

  it('TC35 & TC36: Employee searches customers and monitors transactions', async () => {
    const user = userEvent.setup();
    await authService.signInWithRole({
      email: 'employee@novabank.demo',
      password: 'NovaEmp@2026',
      expectedRole: 'employee',
    });

    renderAppAt('/employee/dashboard');
    expect(await screen.findByText(/Karthik Nair/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Customer Lookup/i }));
    expect(await screen.findByText(/Customer Directory Lookup/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Arjun Mehta/i).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: /Transaction Monitor/i }));
    expect(await screen.findByText(/Transaction Monitoring & Compliance Flagging/i)).toBeInTheDocument();
  });

  it('TC32 & TC34: Admin views customers, employees, and audit logs', async () => {
    const user = userEvent.setup();
    await authService.signInWithRole({
      email: 'admin@novabank.demo',
      password: 'NovaAdmin@2026',
      expectedRole: 'admin',
    });

    renderAppAt('/admin/dashboard');
    expect(await screen.findByTestId('admin-total-customers')).toHaveTextContent('3');

    await user.click(screen.getByRole('button', { name: /Customers & Accounts/i }));
    expect(await screen.findByText('409100010001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Audit Logs/i }));
    await waitFor(() => {
      expect(screen.getByText(/System Audit Logs/i)).toBeInTheDocument();
    });
  });

  it('Owner views executive overview and updates system configuration', async () => {
    const user = userEvent.setup();
    await authService.signInWithRole({
      email: 'owner@novabank.demo',
      password: 'NovaOwner@2026',
      expectedRole: 'owner',
    });

    renderAppAt('/owner/dashboard');
    expect(await screen.findByText(/Executive Command/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /System Configuration/i }));
    expect(await screen.findByText(/System Configuration & Security Policy/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Save Global Configuration/i }));
    expect(await screen.findByText(/Configuration Saved/i)).toBeInTheDocument();
  });
});
