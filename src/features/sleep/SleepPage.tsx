import * as React from 'react';
import { Moon, Plus, Star, Trash2, Bell, Sparkles } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine
} from 'recharts';
import { useHealthData } from '@/contexts/HealthDataContext';
import { useToast } from '@/contexts/ToastContext';
import { sleepLogSchema } from '@/lib/validation';
import {
  calculateSleepDurationMinutes,
  formatShortVnDate,
  getRecentVnDateKeys,
  getVnDateKey
} from '@/lib/timezone';
import { formatMinutesAsHours } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/states';

export function SleepPage() {
  const { data, addSleepLog, deleteSleepLog, saveReminder } = useHealthData();
  const { toast } = useToast();

  const [dateKey, setDateKey] = React.useState(getVnDateKey());
  const [bedTime, setBedTime] = React.useState(data.settings.bedTimeGoal || '23:00');
  const [wakeTime, setWakeTime] = React.useState(data.settings.wakeTimeGoal || '07:00');
  const [quality, setQuality] = React.useState<1 | 2 | 3 | 4 | 5>(4);
  const [note, setNote] = React.useState('');
  const [deleteId, setDeleteId] = React.useState<string | null>(null);

  const previewMinutes = calculateSleepDurationMinutes(bedTime, wakeTime);
  const goalHours = Number((data.settings.sleepGoalMinutes / 60).toFixed(1));
  const sleepReminders = data.reminders.filter((r) => r.category === 'sleep');

  const avgDuration7d = React.useMemo(() => {
    const keys = new Set(getRecentVnDateKeys(7));
    const recent = data.sleepLogs.filter((l) => keys.has(l.dateKey));
    if (recent.length === 0) return 0;
    return Math.round(recent.reduce((a, b) => a + b.durationMinutes, 0) / recent.length);
  }, [data.sleepLogs]);

  const chartData = React.useMemo(() => {
    return getRecentVnDateKeys(7).map((key) => {
      const log = data.sleepLogs.find((l) => l.dateKey === key);
      return {
        date: formatShortVnDate(key),
        hours: log ? Number((log.durationMinutes / 60).toFixed(1)) : 0
      };
    });
  }, [data.sleepLogs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = sleepLogSchema.safeParse({ bedTime, wakeTime, quality, dateKey, note });
    if (!parsed.success) {
      toast({
        title: 'Thông tin giấc ngủ không hợp lệ',
        description: parsed.error.issues[0]?.message,
        variant: 'error'
      });
      return;
    }

    await addSleepLog({
      bedTime: parsed.data.bedTime,
      wakeTime: parsed.data.wakeTime,
      quality: parsed.data.quality as 1 | 2 | 3 | 4 | 5,
      dateKey: parsed.data.dateKey,
      note: parsed.data.note
    });
    setNote('');
    toast({
      title: 'Đã ghi nhận giấc ngủ',
      description: `Tổng thời lượng: ${formatMinutesAsHours(previewMinutes)} (Chất lượng ${quality}/5).`
    });
  };

  const handleCreateBedtimeReminder = async () => {
    await saveReminder({
      category: 'sleep',
      title: 'Nhắc chuẩn bị đi ngủ',
      message: `Đến giờ thư giãn, hạn chế ánh sáng xanh và đi ngủ đúng giờ (${data.settings.bedTimeGoal}).`,
      scheduleTimes: [data.settings.bedTimeGoal || '22:30'],
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      enabled: true
    });
    toast({
      title: 'Đã bật nhắc giờ đi ngủ',
      description: `Nhắc hàng ngày lúc ${data.settings.bedTimeGoal}.`
    });
  };

  return (
    <div className="space-y-6 hm-fade-in">
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Ghi nhận giấc ngủ</CardTitle>
                <CardDescription>
                  Hệ thống tự động tính thời lượng ngủ xuyên đêm chuẩn giờ Việt Nam
                </CardDescription>
              </div>
              <Badge variant="sky">
                Ước tính: {formatMinutesAsHours(previewMinutes)}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sleep-date">Ngày thức dậy</Label>
                  <Input
                    id="sleep-date"
                    type="date"
                    value={dateKey}
                    onChange={(e) => setDateKey(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sleep-bed">Giờ đi ngủ</Label>
                  <Input
                    id="sleep-bed"
                    type="time"
                    value={bedTime}
                    onChange={(e) => setBedTime(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sleep-wake">Giờ thức dậy</Label>
                  <Input
                    id="sleep-wake"
                    type="time"
                    value={wakeTime}
                    onChange={(e) => setWakeTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Chất lượng giấc ngủ ({quality}/5)</Label>
                <div className="flex gap-2">
                  {([1, 2, 3, 4, 5] as const).map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setQuality(star)}
                      className={`flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                        quality >= star
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-slate-200 text-slate-400 dark:border-slate-700'
                      }`}
                    >
                      <Star className={`h-3.5 w-3.5 ${quality >= star ? 'fill-current' : ''}`} />
                      {star}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sleep-note">Ghi chú (tuỳ chọn)</Label>
                <Input
                  id="sleep-note"
                  placeholder="VD: Ngủ sâu, không tỉnh giữa đêm..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <Button type="submit">
                <Plus className="h-4 w-4" />
                Lưu giấc ngủ
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Moon className="h-4.5 w-4.5 text-sky-600" />
                Trung bình 7 ngày
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
                {avgDuration7d > 0 ? formatMinutesAsHours(avgDuration7d) : 'Chưa có dữ liệu'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Mục tiêu hiện tại: {goalHours} giờ/đêm
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Bell className="h-4 w-4 text-emerald-600" />
                Nhắc giờ đi ngủ
              </CardTitle>
            </CardHeader>
            <CardContent>
              {sleepReminders.length > 0 ? (
                <div className="space-y-2">
                  {sleepReminders.map((r) => (
                    <div key={r.id} className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/70">
                      <p className="font-semibold">{r.title}</p>
                      <p className="text-slate-500">Giờ nhắc: {r.scheduleTimes.join(', ')}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <Button variant="outline" size="sm" className="w-full" onClick={handleCreateBedtimeReminder}>
                  <Sparkles className="h-3.5 w-3.5 text-sky-600" />
                  Bật nhắc đi ngủ lúc {data.settings.bedTimeGoal}
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Biểu đồ thời lượng ngủ (giờ)</CardTitle>
            <CardDescription>Đường mục tiêu: {goalHours} giờ</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="sleepFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} domain={[0, 12]} />
                <Tooltip formatter={(v: number) => [`${v} giờ`, 'Thời lượng ngủ']} />
                <ReferenceLine y={goalHours} stroke="#059669" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="hours"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  fill="url(#sleepFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Lịch sử giấc ngủ</CardTitle>
          </CardHeader>
          <CardContent>
            {data.sleepLogs.length === 0 ? (
              <EmptyState
                icon={<Moon className="h-5 w-5" />}
                title="Chưa có dữ liệu giấc ngủ"
                description="Ghi nhận giấc ngủ mỗi sáng để theo dõi nhịp sinh học."
              />
            ) : (
              <ul className="max-h-68 space-y-2 overflow-y-auto pr-1">
                {data.sleepLogs.slice(0, 14).map((log) => (
                  <li
                    key={log.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50/70 px-3.5 py-2.5 dark:bg-slate-800/50"
                  >
                    <div>
                      <p className="text-xs font-bold">
                        {formatShortVnDate(log.dateKey)} · {formatMinutesAsHours(log.durationMinutes)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {log.bedTime} → {log.wakeTime} · Chất lượng {log.quality}/5
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteId(log.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      aria-label="Xóa nhật ký giấc ngủ"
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

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Xóa bản ghi giấc ngủ?"
        description="Bản ghi này sẽ bị xóa khỏi biểu đồ và lịch sử."
        confirmLabel="Xóa"
        destructive
        onConfirm={async () => {
          if (!deleteId) return;
          await deleteSleepLog(deleteId);
          toast({ title: 'Đã xóa bản ghi giấc ngủ', variant: 'info' });
        }}
      />
    </div>
  );
}
