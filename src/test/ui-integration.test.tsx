import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '@/App';

describe('HealthMate AI UI Integration Flow', () => {
  it('vào thẳng Dashboard không cần đăng nhập và ghi nhận +200ml nước thực tế', async () => {
    render(<App />);

    // Đợi Dashboard tải xong ngay lập tức với hồ sơ thiết bị tự động
    const quickWaterBtn = await screen.findByRole('button', { name: /\+200ml nước/i });
    fireEvent.click(quickWaterBtn);

    await waitFor(() => {
      expect(screen.getByText('200 ml')).toBeInTheDocument();
    });
  });
});
