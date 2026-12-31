/**
 * v1 never sends email or SMS to a real dealer.
 * Keep this interface so a later consented auto-send path can drop in
 * without rewriting the negotiation agent.
 */
export interface OutreachMessage {
  channel: "email" | "sms";
  to: string;
  subject?: string;
  body: string;
}

export interface OutreachSender {
  id: string;
  send(message: OutreachMessage): Promise<{ delivered: false; reason: string }>;
}

export const draftOnlySender: OutreachSender = {
  id: "draft-only",
  async send() {
    return {
      delivered: false,
      reason: "v1 is draft-only. Copy the message and send it yourself, or add a consented sender later.",
    };
  },
};
