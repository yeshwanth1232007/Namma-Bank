import { describe, it, expect, beforeEach } from 'vitest';
import { resetDemoDB, readDemoDB } from '../../src/services/demoStore';
import { bankingService } from '../../src/services/bankingService';

describe('Banking Operations & Integrity', () => {
  beforeEach(() => {
    resetDemoDB();
  });

  const ARJUN_PROFILE_ID = '11111111-1111-4111-8111-111111111104';
  const ARJUN_SAVINGS_ID = '55555555-5555-4555-8555-555555555501';
  const PRIYA_ACCT_NUMBER = '409100020001';

  it('TC21 & TC22: Retrieves customer accounts and transaction history', async () => {
    const ws = await bankingService.getCustomerWorkspace(ARJUN_PROFILE_ID);
    expect(ws.accounts.length).toBe(2);
    expect(ws.transactions.length).toBeGreaterThanOrEqual(4);
  });

  it('TC23, TC28, TC29, TC30: Successful transfer updates sender & receiver balances and logs transaction', async () => {
    const beforeDB = readDemoDB();
    const senderBefore = beforeDB.bank_accounts.find((a) => a.id === ARJUN_SAVINGS_ID).balance;
    const receiverBefore = beforeDB.bank_accounts.find((a) => a.account_number === PRIYA_ACCT_NUMBER).balance;

    const result = await bankingService.executeTransfer({
      profileId: ARJUN_PROFILE_ID,
      fromAccountId: ARJUN_SAVINGS_ID,
      toAccountNumber: PRIYA_ACCT_NUMBER,
      amount: 10000,
      description: 'Unit Test Transfer',
      idempotencyKey: 'idem-unit-001',
    });

    expect(result.status).toBe('completed');
    expect(result.reference_id).toMatch(/^NB-TXN-/);
    expect(result.balance_after_sender).toBe(senderBefore - 10000);
    expect(result.balance_after_receiver).toBe(receiverBefore + 10000);

    const afterDB = readDemoDB();
    const senderAfter = afterDB.bank_accounts.find((a) => a.id === ARJUN_SAVINGS_ID).balance;
    const receiverAfter = afterDB.bank_accounts.find((a) => a.account_number === PRIYA_ACCT_NUMBER).balance;
    expect(senderAfter).toBe(senderBefore - 10000);
    expect(receiverAfter).toBe(receiverBefore + 10000);
  });

  it('TC24: Rejects transfer when balance is insufficient', async () => {
    await expect(
      bankingService.executeTransfer({
        profileId: ARJUN_PROFILE_ID,
        fromAccountId: ARJUN_SAVINGS_ID,
        toAccountNumber: PRIYA_ACCT_NUMBER,
        amount: 9999999,
        description: 'Overdraft attempt',
        idempotencyKey: 'idem-unit-002',
      })
    ).rejects.toThrow(/insufficient balance/i);
  });

  it('TC25 & TC26: Rejects zero and negative transfer amounts', async () => {
    await expect(
      bankingService.executeTransfer({
        profileId: ARJUN_PROFILE_ID,
        fromAccountId: ARJUN_SAVINGS_ID,
        toAccountNumber: PRIYA_ACCT_NUMBER,
        amount: 0,
        description: 'Zero amount',
        idempotencyKey: 'idem-unit-003',
      })
    ).rejects.toThrow(/greater than zero/i);

    await expect(
      bankingService.executeTransfer({
        profileId: ARJUN_PROFILE_ID,
        fromAccountId: ARJUN_SAVINGS_ID,
        toAccountNumber: PRIYA_ACCT_NUMBER,
        amount: -500,
        description: 'Negative amount',
        idempotencyKey: 'idem-unit-004',
      })
    ).rejects.toThrow(/greater than zero/i);
  });

  it('TC27: Rejects transfer to invalid destination account', async () => {
    await expect(
      bankingService.executeTransfer({
        profileId: ARJUN_PROFILE_ID,
        fromAccountId: ARJUN_SAVINGS_ID,
        toAccountNumber: '999999999999',
        amount: 500,
        description: 'Invalid target',
        idempotencyKey: 'idem-unit-005',
      })
    ).rejects.toThrow(/not found/i);
  });

  it('TC31: Prevents duplicate transaction execution with matching idempotency key', async () => {
    const first = await bankingService.executeTransfer({
      profileId: ARJUN_PROFILE_ID,
      fromAccountId: ARJUN_SAVINGS_ID,
      toAccountNumber: PRIYA_ACCT_NUMBER,
      amount: 2500,
      description: 'Idempotent transfer',
      idempotencyKey: 'idem-repeat-key',
    });

    const second = await bankingService.executeTransfer({
      profileId: ARJUN_PROFILE_ID,
      fromAccountId: ARJUN_SAVINGS_ID,
      toAccountNumber: PRIYA_ACCT_NUMBER,
      amount: 2500,
      description: 'Idempotent transfer',
      idempotencyKey: 'idem-repeat-key',
    });

    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(second.reference_id).toBe(first.reference_id);
  });

  it('TC33, TC34, TC36, TC50: Enforces staff/admin/owner privileges properly', async () => {
    // Customer cannot freeze accounts or provision employees
    await expect(
      bankingService.updateAccountStatus({
        actorId: ARJUN_PROFILE_ID,
        actorRole: 'customer',
        accountId: ARJUN_SAVINGS_ID,
        newStatus: 'frozen',
      })
    ).rejects.toThrow(/unauthorized/i);

    // Admin cannot create another admin (Owner exclusive)
    await expect(
      bankingService.createAdministratorAccount({
        actorId: '11111111-1111-4111-8111-111111111102',
        actorRole: 'admin',
        fullName: 'Rogue Admin',
        email: 'rogue@novabank.demo',
        password: 'Password@123',
      })
    ).rejects.toThrow(/only the bank owner/i);

    // Admin CAN provision an employee
    const emp = await bankingService.createEmployeeAccount({
      actorId: '11111111-1111-4111-8111-111111111102',
      actorRole: 'admin',
      fullName: 'Meera Iyer',
      email: 'meera.iyer@novabank.demo',
      password: 'Password@123',
    });
    expect(emp.employee_code).toMatch(/^EMP-/);
  });
});
