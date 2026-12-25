export type SmsAdapter = {
  sendOtp: (phone: string, code: string) => Promise<void>;
  lastCodeFor: (phone: string) => string | undefined;
};

export function createMockSmsAdapter(): SmsAdapter {
  const lastCodes = new Map<string, string>();
  return {
    async sendOtp(phone, code) {
      lastCodes.set(phone, code);
    },
    lastCodeFor(phone) {
      return lastCodes.get(phone);
    },
  };
}
