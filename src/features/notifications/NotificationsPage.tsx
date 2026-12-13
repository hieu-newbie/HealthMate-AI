import * as React from 'react';
import {
  Bell,
  BellRing,
  Plus,
  Trash2,
  CheckCheck,
  ShieldAlert,
  Smartphone,
  Send,
  Info
} from 'lucide-react';
import { useHealthData } from '@/contexts/HealthDataContext';
import { useToast } from '@/contexts/ToastContext';
import {
  getNotificationDiagnostics,
  requestPushToken,
  showLocalTestNotification
} from '@/services/messaging';
import { reminderSchema } from '@/lib/validation';
import { DAY_OF_WEEK_LABELS, formatVnDateTime, getVnDateKey, getVnTimeHHmm } from '@/lib/timezone';
import type { ReminderCategory } from '@/types/health';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/controls';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/states';

const CATEGORY_LABELS: Record<ReminderCategory, string> = {
  water: 'Uống nước',
  eye_drop: 'Nhỏ mắt',
  eye_rest: 'Nghỉ mắt 20-20-20',
  medication: 'Uống thuốc',
  activity: 'Vận động',
  sleep: 'Giờ đi ngủ'
};

export function NotificationsPage() {
  const {
    data,
    saveReminder,
    toggleReminder,
    deleteReminder,
    markNotificationRead,
    addLocalNotificationRecord,
    registerDeviceToken,
    updateSettings
  } = useHealthData();
  const { toast } = useToast();

  const [diag, setDiag] = React.useState(() => getNotificationDiagnostics());
  const [modalOpen, setModalOpen] = React.useState(false);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [activating, setActivating] = React.useState(false);

  // Form tạo lịch nhắc mới
  const [category, setCategory] = React.useState<ReminderCategory>('water');
  const [title, setTitle] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [timesText, setTimesText] = React.useState('09:00, 15:00');
  const [daysOfWeek, setDaysOfWeek] = React.useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  const handleEnablePush = async () => {
    setActivating(true);
    try {
      const res = await requestPushToken();
      setDiag(getNotificationDiagnostics());
      if (!res.ok) {
        toast({ title: 'Chưa bật được thông báo', description: res.reason, variant: 'error' });
        return;
      }
      if (res.token) {
        await registerDeviceToken(res.token);
      }
      await updateSettings({ notificationsEnabled: true });
      toast({
        title: 'Đã kích hoạt quyền thông báo',
        description:
          res.reason ||
          'Thiết bị đã đăng ký Web Push (FCM) để nhận nhắc nhở ngay cả khi đóng tab.'
      });
    } finally {
      setActivating(false);
    }
  };

  const handleTestLocalPush = async () => {
    const ok = showLocalTestNotification(
      'HealthMate AI — Kiểm tra thông báo',
      'Thông báo hiển thị thành công theo múi giờ Asia/Ho_Chi_Minh.'
    );
    if (!ok) {
      toast({
        title: 'Chưa có quyền thông báo',
        description: 'Hãy bấm "Bật thông báo trên thiết bị này" trước khi thử.',
        variant: 'error'
      });
      return;
    }
    const slot = `${getVnDateKey()}_${getVnTimeHHmm()}`;
    await addLocalNotificationRecord({
      category: 'water',
      title: 'Kiểm tra thông báo cục bộ',
      body: 'Thông báo hiển thị thành công trên thiết bị này.',
      scheduledSlot: slot,
      status: 'delivered',
      dedupKey: `test_${Date.now()}`
    });
    toast({ title: 'Đã gửi thông báo kiểm tra trên trình duyệt' });
  };

  const handleSaveReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const scheduleTimes = timesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const parsed = reminderSchema.safeParse({
      category,
      title,
      message,
      scheduleTimes,
      daysOfWeek,
      enabled: true
    });

    if (!parsed.success) {
      toast({
        title: 'Lịch nhắc chưa hợp lệ',
        description: parsed.error.issues[0]?.message,
        variant: 'error'
      });
      return;
    }

    await saveReminder(parsed.data);
    setModalOpen(false);
    setTitle('');
    setMessage('');
    toast({
      title: 'Đã lưu lịch nhắc mới',
      description: 'Lịch đã đồng bộ để Cloud Scheduler gửi đúng giờ Việt Nam.'
    });
  };

  const registeredTokens = data.profile?.fcmTokens ?? [];

  return (
    <div className="space-y-6 hm-fade-in">
      {/* Status & Device Push Setup */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <BellRing className="h-5 w-5 text-emerald-600" />
                  Trạng thái Notification Engine (FCM + Web Push)
                </CardTitle>
                <CardDescription>
                  Lập lịch phía máy chủ bằng Firebase Cloud Functions mỗi phút (múi giờ Asia/Ho_Chi_Minh), chống gửi trùng và xử lý lịch bỏ lỡ.
                </CardDescription>
              </div>
              <Badge
                variant={
                  diag.permission === 'granted'
                    ? 'emerald'
                    : diag.permission === 'denied'
                      ? 'rose'
                      : 'amber'
                }
              >
                {diag.permission === 'granted'
                  ? 'Đã cấp quyền'
                  : diag.permission === 'denied'
                    ? 'Đang bị chặn'
                    : diag.permission === 'unsupported'
                      ? 'Không hỗ trợ'
                      : 'Chưa cấp quyền'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
                <p className="text-slate-500">Service Worker</p>
                <p className="mt-0.5 font-bold">
                  {diag.serviceWorkerSupported ? 'Hỗ trợ chạy nền' : 'Không hỗ trợ'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
                <p className="text-slate-500">Thiết bị đăng ký FCM</p>
                <p className="mt-0.5 font-bold">{registeredTokens.length} thiết bị</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
                <p className="text-slate-500">Giờ yên lặng</p>
                <p className="mt-0.5 font-bold">
                  {data.settings.quietHoursStart} – {data.settings.quietHoursEnd}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button onClick={handleEnablePush} disabled={activating}>
                <Smartphone className="h-4 w-4" />
                {activating ? 'Đang đăng ký...' : 'Bật thông báo trên thiết bị này'}
              </Button>
              <Button variant="outline" onClick={handleTestLocalPush}>
                <Send className="h-4 w-4" />
                Gửi thông báo kiểm tra
              </Button>
              <Button variant="sky" onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Tạo lịch nhắc mới
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              Giới hạn kỹ thuật minh bạch
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <p className="flex gap-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
              <span>
                <strong>Đóng tab trình duyệt:</strong> Thông báo nền hoạt động qua Service Worker +
                FCM khi bạn cài PWA hoặc giữ tiến trình nền của Chrome/Edge và có kết nối Internet.
              </span>
            </p>
            <p className="flex gap-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
              <span>
                <strong>Giới hạn HĐH:</strong> Windows Focus Assist, chế độ tiết kiệm pin Android
                (Doze), trình duyệt chế độ ẩn danh, hoặc tắt quyền thông báo hệ thống có thể trì
                hoãn hoặc ẩn thông báo.
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Schedules & Notification History */}
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Quản lý lịch nhắc ({data.reminders.length})</CardTitle>
            <CardDescription>
              Mọi thay đổi bật/tắt hoặc sửa giờ đều đồng bộ ngay cho bộ lập lịch máy chủ
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.reminders.length === 0 ? (
              <EmptyState
                icon={<Bell className="h-6 w-6" />}
                title="Chưa có lịch nhắc nào"
                description="Tạo lịch nhắc uống nước, nhỏ mắt, nghỉ mắt, thuốc, vận động hoặc giờ đi ngủ."
                action={
                  <Button size="sm" onClick={() => setModalOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Tạo lịch nhắc đầu tiên
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {data.reminders.map((rem) => (
                  <div
                    key={rem.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/45"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="sky">{CATEGORY_LABELS[rem.category]}</Badge>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {rem.title}
                        </p>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        {rem.message}
                      </p>
                      <p className="mt-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        Khung giờ: {rem.scheduleTimes.join(' · ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Switch
                        checked={rem.enabled}
                        onCheckedChange={(v) => toggleReminder(rem.id, v)}
                        ariaLabel={`Bật/tắt lịch ${rem.title}`}
                      />
                      <button
                        type="button"
                        onClick={() => setDeleteId(rem.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        aria-label="Xóa lịch nhắc"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Lịch sử thông báo ({data.notifications.length})</CardTitle>
            <CardDescription>Ghi nhận trạng thái đã gửi, bỏ lỡ và đã đọc</CardDescription>
          </CardHeader>
          <CardContent>
            {data.notifications.length === 0 ? (
              <EmptyState
                icon={<Bell className="h-5 w-5" />}
                title="Chưa có thông báo nào"
                description="Lịch sử thông báo từ máy chủ và thiết bị sẽ hiển thị tại đây."
              />
            ) : (
              <ul className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                {data.notifications.slice(0, 30).map((n) => (
                  <li
                    key={n.id}
                    className={`rounded-xl border p-3 ${
                      n.status === 'read'
                        ? 'border-slate-100 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-800/30'
                        : 'border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{n.title}</p>
                      <Badge
                        variant={
                          n.status === 'missed'
                            ? 'amber'
                            : n.status === 'read'
                              ? 'slate'
                              : 'emerald'
                        }
                      >
                        {n.status === 'missed'
                          ? 'Bỏ lỡ'
                          : n.status === 'read'
                            ? 'Đã đọc'
                            : 'Đã gửi'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{n.body}</p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                      <span>{formatVnDateTime(n.createdAt)}</span>
                      {n.status !== 'read' && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:underline cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Đánh dấu đã đọc
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Reminder Modal */}
      <Dialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Tạo lịch nhắc sức khỏe mới"
        description="Khung giờ tính theo múi giờ Việt Nam (Asia/Ho_Chi_Minh)."
      >
        <form onSubmit={handleSaveReminder} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rem-cat">Danh mục nhắc nhở</Label>
            <Select
              id="rem-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as ReminderCategory)}
            >
              {(Object.keys(CATEGORY_LABELS) as ReminderCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rem-title">Tiêu đề thông báo</Label>
            <Input
              id="rem-title"
              placeholder="VD: Nhắc uống nước buổi chiều"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rem-msg">Nội dung nhắc</Label>
            <Textarea
              id="rem-msg"
              placeholder="VD: Uống ngay 250ml nước lọc để giữ tỉnh táo!"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rem-times">Các khung giờ (HH:mm, cách nhau bằng dấu phẩy)</Label>
            <Input
              id="rem-times"
              placeholder="08:30, 14:30, 20:00"
              value={timesText}
              onChange={(e) => setTimesText(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Lặp lại vào các ngày</Label>
            <div className="flex flex-wrap gap-1.5">
              {DAY_OF_WEEK_LABELS.map((d) => {
                const selected = daysOfWeek.includes(d.value);
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() =>
                      setDaysOfWeek((prev) =>
                        prev.includes(d.value)
                          ? prev.filter((x) => x !== d.value)
                          : [...prev, d.value].sort()
                      )
                    }
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      selected
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {d.short}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu lịch nhắc</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Xóa lịch nhắc này?"
        description="Máy chủ sẽ ngừng gửi thông báo cho lịch này."
        confirmLabel="Xóa lịch"
        destructive
        onConfirm={async () => {
          if (!deleteId) return;
          await deleteReminder(deleteId);
          toast({ title: 'Đã xóa lịch nhắc', variant: 'info' });
        }}
      />
    </div>
  );
}
