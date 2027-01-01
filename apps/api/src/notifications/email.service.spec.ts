jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

import { createTransport } from 'nodemailer';
import { EmailService } from './email.service';

const mockedCreateTransport = createTransport as unknown as jest.Mock;

describe('EmailService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sends mail through the nodemailer transport and returns the message id', async () => {
    const sendMail = jest.fn().mockResolvedValue({ messageId: 'msg-1' });
    mockedCreateTransport.mockReturnValue({ sendMail });

    const service = new EmailService();
    const result = await service.sendEmail({
      to: 'user@example.com',
      subject: 'Hello',
      text: 'Body',
    });

    expect(result).toEqual({ success: true, messageId: 'msg-1' });
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'user@example.com',
        subject: 'Hello',
        text: 'Body',
        from: expect.any(String),
      }),
    );
  });

  it('fails fast without calling the transport when the recipient is missing', async () => {
    const sendMail = jest.fn();
    mockedCreateTransport.mockReturnValue({ sendMail });

    const service = new EmailService();
    const result = await service.sendEmail({ to: '', subject: 'Hello' });

    expect(result.success).toBe(false);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('returns a failed result instead of throwing when the transport rejects', async () => {
    const sendMail = jest.fn().mockRejectedValue(new Error('relay down'));
    mockedCreateTransport.mockReturnValue({ sendMail });

    const service = new EmailService();
    const result = await service.sendEmail({ to: 'user@example.com', subject: 'Hello' });

    expect(result).toEqual({ success: false, error: 'relay down' });
  });
});
