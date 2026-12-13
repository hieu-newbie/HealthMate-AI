import * as React from 'react';
import { HeartPulse, ShieldCheck, Sparkles, BellRing, Lock } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { loginSchema, registerSchema } from '@/lib/validation';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

export function AuthPage() {
  const { loginWithEmail, registerWithEmail, loginWithGoogle, mode } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = React.useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed =
      tab === 'login'
        ? loginSchema.safeParse({ email, password })
        : registerSchema.safeParse({ displayName, email, password });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Dữ liệu không hợp lệ');
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'login') {
        await loginWithEmail(email, password);
        toast({ title: 'Đăng nhập thành công', description: 'Chào mừng bạn quay lại HealthMate AI.' });
      } else {
        await registerWithEmail(displayName, email, password);
        toast({ title: 'Tạo tài khoản thành công', description: 'Hồ sơ sức khỏe cá nhân đã sẵn sàng.' });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xác thực tài khoản.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng nhập bằng Google.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-br from-emerald-50/70 via-white to-sky-50/70 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 lg:flex-row">
      {/* Hero Left Panel */}
      <div className="flex flex-col justify-between bg-gradient-to-br from-emerald-600 via-teal-600 to-sky-700 p-8 text-white lg:w-[46%] lg:p-12">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md">
            <HeartPulse className="h-6 w-6 text-white" />
          </div>
          <div>
            <span className="font-display text-xl font-extrabold tracking-tight">
              HealthMate AI
            </span>
            <p className="text-xs text-emerald-100">Personal Health Management & AI Assistant</p>
          </div>
        </div>

        <div className="my-10 space-y-5">
          <Badge className="bg-white/15 text-white ring-white/25">
            Premium HealthTech · Múi giờ Việt Nam
          </Badge>
          <h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">
            Chăm sóc sức khỏe chủ động, khoa học và riêng tư mỗi ngày.
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-emerald-50/90">
            Theo dõi uống nước, bảo vệ mắt theo quy tắc 20-20-20, lịch uống thuốc theo đơn,
            vận động, giấc ngủ, phân tích biểu đồ và đồng hành cùng trợ lý Gemini AI an toàn.
          </p>

          <div className="grid gap-3 pt-2 sm:grid-cols-2">
            <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-xs">
              <BellRing className="mb-1.5 h-5 w-5 text-emerald-200" />
              <p className="text-sm font-semibold">Nhắc nhở phía máy chủ</p>
              <p className="text-xs text-emerald-100/85">Web Push FCM chuẩn giờ Việt Nam</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-xs">
              <Sparkles className="mb-1.5 h-5 w-5 text-sky-200" />
              <p className="text-sm font-semibold">Gemini AI minh bạch</p>
              <p className="text-xs text-emerald-100/85">Chỉ chia sẻ dữ liệu bạn cấp quyền</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-100/90">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Phân tách dữ liệu riêng tư theo tài khoản · Hỗ trợ xuất và xóa dữ liệu bất cứ lúc nào.</span>
        </div>
      </div>

      {/* Form Right Panel */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="hm-card w-full max-w-md rounded-3xl p-7 sm:p-8 hm-fade-in">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {tab === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {mode === 'firebase'
                  ? 'Đồng bộ an toàn qua Firebase Authentication'
                  : 'Chế độ cục bộ (chưa cấu hình Firebase .env)'}
              </p>
            </div>
            <Badge variant={mode === 'firebase' ? 'emerald' : 'sky'}>
              {mode === 'firebase' ? 'Cloud' : 'Local'}
            </Badge>
          </div>

          <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition-all cursor-pointer ${
                tab === 'login'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition-all cursor-pointer ${
                tab === 'register'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              Đăng ký
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'register' && (
              <div className="space-y-1.5">
                <Label htmlFor="auth-name">Tên hiển thị</Label>
                <Input
                  id="auth-name"
                  placeholder="Nguyễn Minh Anh"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="auth-email">Email</Label>
              <Input
                id="auth-email"
                type="email"
                placeholder="ban@email.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="auth-password">Mật khẩu</Label>
              <Input
                id="auth-password"
                type="password"
                placeholder="Tối thiểu 6 ký tự"
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={submitting}>
              <Lock className="h-4 w-4" />
              {submitting
                ? 'Đang xử lý...'
                : tab === 'login'
                  ? 'Đăng nhập vào HealthMate AI'
                  : 'Tạo tài khoản cá nhân'}
            </Button>
          </form>

          {mode === 'firebase' && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                hoặc
                <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handleGoogle}
                disabled={submitting}
              >
                Tiếp tục với Google
              </Button>
            </>
          )}

          {mode === 'local' && (
            <p className="mt-5 rounded-xl bg-sky-50/80 p-3 text-[11px] leading-relaxed text-sky-800 dark:bg-sky-950/40 dark:text-sky-300">
              <strong>Lưu ý chế độ cục bộ:</strong> Dự án chưa có cấu hình Firebase trong file{' '}
              <code>.env</code>. Tài khoản và dữ liệu bạn tạo tại đây được lưu bền vững ngay
              trên trình duyệt này (không chứa dữ liệu giả). Khi thêm cấu hình Firebase theo{' '}
              <code>DEPLOYMENT.md</code>, ứng dụng tự động kích hoạt đồng bộ Cloud Firestore đa thiết bị.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
