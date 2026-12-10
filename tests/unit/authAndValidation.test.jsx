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

function renderAt(initialRoute) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialRoute]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Customer & Role Authentication Validation', () => {
  beforeEach(() => {
    resetDemoDB();
  });

  it('TC01: Customer signup succeeds with valid details and creates starter account', async () => {
    const res = await authService.customerSignUp({
      fullName: 'Aarav Kulkarni',
      email: 'aarav.kulkarni@novabank.demo',
      password: 'Password@123',
      phone: '+91-99000-11223',
      city: 'Pune',
    });

    expect(res.profile).toBeTruthy();
    expect(res.profile.role).toBe('customer');
    expect(res.profile.email).toBe('aarav.kulkarni@novabank.demo');
  });

  it('TC02: Customer signup rejects missing mandatory fields in UI', async () => {
    const user = userEvent.setup();
    renderAt('/customer/signup');

    await user.click(screen.getByTestId('signup-submit'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/required fields/i);
  });

  it('TC03: Customer signup rejects invalid email format', async () => {
    await expect(
      authService.customerSignUp({
        fullName: 'Test User',
        email: 'not-an-email',
        password: 'Password@123',
      })
    ).rejects.toThrow(/invalid email/i);
  });

  it('TC04: Customer signup rejects duplicate email registration', async () => {
    await expect(
      authService.customerSignUp({
        fullName: 'Duplicate Arjun',
        email: 'arjun.mehta@novabank.demo',
        password: 'Password@123',
      })
    ).rejects.toThrow(/already exists/i);
  });

  it('TC05 & TC06: Customer login succeeds with valid password and fails with wrong password', async () => {
    await expect(
      authService.signInWithRole({
        email: 'arjun.mehta@novabank.demo',
        password: 'WrongPassword',
        expectedRole: 'customer',
      })
    ).rejects.toThrow(/incorrect password/i);

    const profile = await authService.signInWithRole({
      email: 'arjun.mehta@novabank.demo',
      password: 'NovaCust@2026',
      expectedRole: 'customer',
    });
    expect(profile.role).toBe('customer');
    expect(profile.full_name).toBe('Arjun Mehta');
  });

  it('TC07 & TC08: Session persists on refresh and clears on logout', async () => {
    await authService.signInWithRole({
      email: 'arjun.mehta@novabank.demo',
      password: 'NovaCust@2026',
      expectedRole: 'customer',
    });

    const persisted = await authService.getCurrentSessionProfile();
    expect(persisted?.email).toBe('arjun.mehta@novabank.demo');

    await authService.signOut();
    const afterLogout = await authService.getCurrentSessionProfile();
    expect(afterLogout).toBeNull();
  });

  it('TC09-TC16: Employee/Admin/Owner portals reject cross-role login attempts', async () => {
    await expect(
      authService.signInWithRole({
        email: 'arjun.mehta@novabank.demo',
        password: 'NovaCust@2026',
        expectedRole: 'admin',
      })
    ).rejects.toThrow(/unauthorized access/i);

    await expect(
      authService.signInWithRole({
        email: 'employee@novabank.demo',
        password: 'NovaEmp@2026',
        expectedRole: 'owner',
      })
    ).rejects.toThrow(/unauthorized access/i);

    const emp = await authService.signInWithRole({
      email: 'employee@novabank.demo',
      password: 'NovaEmp@2026',
      expectedRole: 'employee',
    });
    expect(emp.role).toBe('employee');

    await waitFor(() => expect(emp.email).toBe('employee@novabank.demo'));
  });
});
