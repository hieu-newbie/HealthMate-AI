import * as React from 'react';
import {
  Droplets,
  Plus,
  Target,
  Trash2,
  Bell,
  Clock,
  Sparkles
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine
} from 'recharts';
import { useHealthData } from '@/contexts/HealthDataContext';
import { useToast } from '@/contexts/ToastContext';
import { waterGoalSchema, waterLogSchema } from '@/lib/validation';
import {
  formatShortVnDate,
  formatVnDateTime,
  getRecentVnDateKeys,
  getVnDateKey
} from '@/lib/timezone';
import { clampPercentage } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/controls';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/states';

const QUICK_AMOUNTS = [100, 200, 300, 500];

export function WaterPage() {
  const { data, addWaterLog, deleteWaterLog, updateSettings, saveReminder } = useHealthData();
  const { toast } = useToast();

  const [customAmount, setCustomAmount] = React.useState('250');
  const [note, setNote] = React.useState('');
  const [goalModalOpen, setGoalModalOpen] = React.useState(false);
  const [goalInput, setGoalInput] = React.useState(String(data.settings.waterGoalMl));
  const [deleteTargetId, setDeleteTargetId] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    setGoalInput(String(data.settings.waterGoalMl));
  }, [data.settings.waterGoalMl]);

  const todayKey = getVnDateKey();
  const todayLogs = React.useMemo(
    () => data.waterLogs.filter((l) => l.dateKey === todayKey),
    [data.waterLogs, todayKey]
  );
  const todayTotal = React.useMemo(
    () => todayLogs.reduce((sum, l) => sum + l.amountMl, 0),
    [todayLogs]
  );
  const goalMl = data.settings.waterGoalMl;
  const pct = clampPercentage(todayTotal, goalMl);
  const remainingMl = Math.max(0, goalMl - todayTotal);

  const waterReminders = React.useMemo(
    () => data.reminders.filter((r) => r.category === 'water'),
    [data.reminders]
  );

  const chartData = React.useMemo(() => {
    const keys = getRecentVnDateKeys(7);
    return keys.map((key) => {
      const total = data.waterLogs
        .filter((l) => l.dateKey === key)
        .reduce((acc, l) => acc + l.amountMl, 0);
      return {
        date: formatShortVnDate(key),
        amountMl: total
      };
    });
  }, [data.waterLogs]);

  const handleQuickAdd = async (amount: number, customNote?: string) => {
    const parsed = waterLogSchema.safeParse({ amountMl: amount, note: customNote });
    if (!parsed.success) {
      toast({
        title: 'Dữ liệu không hợp lệ',
        description: parsed.error.issues[0]?.message,
        variant: 'error'
      });
      return;
    }
    setBusy(true);
    try {
      await addWaterLog(parsed.data.amountMl, parsed.data.note);
      toast({
        title: `Đã ghi nhận +${parsed.data.amountMl}ml`,
        description: `Tổng hôm nay: ${(todayTotal + parsed.data.amountMl).toLocaleString('vi-VN')} / ${goalMl.toLocaleString('vi-VN')} ml`
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleQuickAdd(Number(customAmount), note);
    setNote('');
  };

  const handleUpdateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = waterGoalSchema.safeParse({ waterGoalMl: Number(goalInput) });
    if (!parsed.success) {
      toast({
        title: 'Mục tiêu chưa hợp lệ',
        description: parsed.error.issues[0]?.message,
        variant: 'error'
      });
      return;
    }
    await updateSettings({ waterGoalMl: parsed.data.waterGoalMl });
    setGoalModalOpen(false);
    toast({
      title: 'Đã cập nhật mục tiêu uống nước',
      description: `Mục tiêu mới: ${parsed.data.waterGoalMl.toLocaleString('vi-VN')} ml/ngày.`
    });
  };

  const handleCreateDefaultWaterReminder = async () => {
    await saveReminder({
      category: 'water',
      title: 'Nhắc uống nước định kỳ',
      message: 'Hãy uống 1 ly nước (200-300ml) để duy trì độ ẩm và sự tỉnh táo.',
      scheduleTimes: ['08:00', '10:00', '12:00', '14:30', '16:30', '19:30'],
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      enabled: true
    });
    toast({
      title: 'Đã tạo lịch nhắc uống nước',
      description: '6 khung giờ trong ngày (08:00 – 19:30) theo giờ Việt Nam.'
    });
  };

  return (
    <div className="space-y-6 hm-fade-in">
      {/* Top Progress Hero */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2 overflow-hidden">
          <div className="bg-gradient-to-r from-sky-600/10 via-emerald-500/5 to-transparent p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <Badge variant="sky" className="mb-2">
                  <Droplets className="h-3.5 w-3.5" />
                  Theo dõi nước uống hôm nay
                </Badge>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-4xl font-extrabold text-slate-900 dark:text-white">
                    {todayTotal.toLocaleString('vi-VN')}
                  </span>
                  <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    / {goalMl.toLocaleString('vi-VN')} ml ({pct}%)
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {remainingMl > 0
                    ? `Còn thiếu ${remainingMl.toLocaleString('vi-VN')} ml để hoàn thành mục tiêu hôm nay.`
                    : 'Tuyệt vời! Bạn đã đạt mục tiêu uống nước hôm nay.'}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setGoalModalOpen(true)}>
                <Target className="h-4 w-4 text-sky-600" />
                Đổi mục tiêu
              </Button>
            </div>

            <div className="mt-5">
              <ProgressBar value={pct} colorClass="from-sky-500 to-emerald-500" className="h-3.5" />
            </div>

            {/* Quick Add Buttons */}
            <div className="mt-6">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Thêm nhanh lượng nước
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {QUICK_AMOUNTS.map((ml) => (
                  <button
                    key={ml}
                    type="button"
                    disabled={busy}
                    onClick={() => handleQuickAdd(ml)}
                    className="group flex flex-col items-center justify-center rounded-2xl border border-sky-200/80 bg-white px-4 py-3.5 text-center shadow-xs transition-all hover:-translate-y-0.5 hover:border-sky-400 hover:bg-sky-50/70 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-sky-500/60 dark:hover:bg-sky-950/40 cursor-pointer"
                  >
                    <Droplets className="mb-1 h-5 w-5 text-sky-600 transition-transform group-hover:scale-110 dark:text-sky-400" />
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      +{ml} ml
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {ml === 100
                        ? 'Ngụm nhỏ'
                        : ml === 200
                          ? '1 cốc vừa'
                          : ml === 300
                            ? '1 ly lớn'
                            : '1 chai nhỏ'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Custom Entry + Reminder Quick Box */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Nhập mức tùy chỉnh</CardTitle>
              <CardDescription>Ghi nhận chính xác lượng nước và ghi chú</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCustomSubmit} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="water-custom">Lượng nước (ml)</Label>
                  <Input
                    id="water-custom"
                    type="number"
                    min={50}
                    max={2000}
                    step={10}
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="water-note">Ghi chú (tuỳ chọn)</Label>
                  <Input
                    id="water-note"
                    placeholder="VD: Sau khi chạy bộ, nước ấm sáng..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="sky" className="w-full" disabled={busy}>
                  <Plus className="h-4 w-4" />
                  Ghi nhận nước uống
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Bell className="h-4 w-4 text-emerald-600" />
                  Nhắc uống nước
                </CardTitle>
                <Badge variant={waterReminders.some((r) => r.enabled) ? 'emerald' : 'slate'}>
                  {waterReminders.filter((r) => r.enabled).length} lịch bật
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {waterReminders.length > 0 ? (
                <div className="space-y-2">
                  {waterReminders.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70"
                    >
                      <p className="font-semibold text-slate-800 dark:text-slate-100">{r.title}</p>
                      <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                        Khung giờ: {r.scheduleTimes.join(', ')}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Chưa có lịch nhắc uống nước tự động. Bạn có thể tạo lịch 6 khung giờ chuẩn ngay.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={handleCreateDefaultWaterReminder}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                    Tạo lịch nhắc chuẩn (08:00 – 19:30)
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* 7-day Chart & History */}
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Biểu đồ uống nước 7 ngày gần nhất</CardTitle>
            <CardDescription>Đường nét đứt thể hiện mục tiêu {goalMl.toLocaleString('vi-VN')} ml/ngày</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(v: number) => [`${v.toLocaleString('vi-VN')} ml`, 'Lượng nước']}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px'
                  }}
                />
                <ReferenceLine y={goalMl} stroke="#059669" strokeDasharray="4 4" />
                <Bar dataKey="amountMl" fill="#0284c7" radius={[8, 8, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Lịch sử hôm nay ({todayLogs.length})</CardTitle>
            <CardDescription>Mọi lần uống nước đã ghi nhận theo giờ Việt Nam</CardDescription>
          </CardHeader>
          <CardContent>
            {todayLogs.length === 0 ? (
              <EmptyState
                icon={<Droplets className="h-6 w-6" />}
                title="Chưa có dữ liệu nước hôm nay"
                description="Bấm một trong các mức 100ml – 500ml ở trên để bắt đầu theo dõi."
              />
            ) : (
              <ul className="max-h-68 space-y-2 overflow-y-auto pr-1">
                {todayLogs.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-sky-700 dark:text-sky-400">
                        +{log.amountMl} ml
                      </p>
                      <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <Clock className="h-3 w-3" />
                        {formatVnDateTime(log.loggedAt)}
                        {log.note ? ` · ${log.note}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTargetId(log.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
                      aria-label="Xóa bản ghi uống nước"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Modal Đổi Mục Tiêu */}
      <Dialog
        open={goalModalOpen}
        onOpenChange={setGoalModalOpen}
        title="Điều chỉnh mục tiêu uống nước"
        description="Mức phổ biến cho người trưởng thành khoảng 1800 – 2500 ml/ngày tuỳ thể trạng và vận động."
      >
        <form onSubmit={handleUpdateGoal} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="water-goal-input">Mục tiêu hàng ngày (ml)</Label>
            <Input
              id="water-goal-input"
              type="number"
              min={500}
              max={6000}
              step={50}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setGoalModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu mục tiêu</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        onOpenChange={(open) => !open && setDeleteTargetId(null)}
        title="Xóa bản ghi uống nước?"
        description="Hành động này sẽ trừ lượng nước đã ghi khỏi tổng ngày hôm nay và biểu đồ thống kê."
        confirmLabel="Xóa bản ghi"
        destructive
        onConfirm={async () => {
          if (!deleteTargetId) return;
          await deleteWaterLog(deleteTargetId);
          toast({ title: 'Đã xóa bản ghi uống nước', variant: 'info' });
        }}
      />
    </div>
  );
}
