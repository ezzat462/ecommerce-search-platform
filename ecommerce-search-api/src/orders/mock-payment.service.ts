import { Injectable } from '@nestjs/common';

/**
 * Mock payment service — TEST MODE only.
 *
 * There is no real payment gateway here: no real keys, no real charge,
 * no card number is ever stored. `chargeMockCard` pretends to talk to a
 * card processor (short simulated delay) and returns a fake transaction
 * id, so the checkout flow — authorize, then create a PAID order — can
 * be exercised end to end like a real integration, without money.
 * The frontend labels every mock-payment surface as TEST MODE / وضع تجريبي.
 */
@Injectable()
export class MockPaymentService {
  /** Simulate a card charge and return a fake transaction id. */
  async chargeMockCard(amount: number): Promise<{ transactionId: string }> {
    // Pretend network round-trip to a (non-existent) processor.
    await new Promise((resolve) => setTimeout(resolve, 500));
    const random = Math.random().toString(36).slice(2, 10).toUpperCase();
    return {
      transactionId: `MOCK-${Date.now().toString(36).toUpperCase()}-${random}`,
    };
  }
}
