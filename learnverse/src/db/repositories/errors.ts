export class PurchaseBlockedByActiveGameError extends Error {
  constructor() {
    super('Shopping is unavailable while playing. Finish or exit your current game to visit the Shop.');
    this.name = 'PurchaseBlockedByActiveGameError';
  }
}
