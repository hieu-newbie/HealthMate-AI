import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '@/App';

describe('HealthMate AI UI Integration Flow', () => {
  it('cho phép đăng ký tài khoản cục bộ, vào Dashboard và ghi nhận +200ml nước thực tế', async () => {
    render(<App />);

    // Chuyển sang tab Đăng ký
    const registerTab = screen.getByRole('button', { name: 'Đăng ký' });
    fireEvent.click(registerTab);

    fireEvent.change(screen.getByLabelText('Tên hiển thị'), {
      target: { value: 'Minh Anh' }
    });
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'minhanh@healthmate.vn' }
    });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), {
      target: { value: '123456' }
    });

    fireEvent.click(screen.getByRole('button', { name: /Tạo tài khoản cá nhân/i }));

    // Đợi Dashboard tải xong và hiển thị nút +200ml nước
    const quickWaterBtn = await screen.findByRole('button', { name: /\+200ml nước/i });
    expect(screen.getAllByText(/Minh Anh/i).length).toBeGreaterThan(0);
    fireEvent.click(quickWaterBtn);

    await waitFor(() => {
      expect(screen.getByText('200 ml')).toBeInTheDocument();
    });
  });
});
