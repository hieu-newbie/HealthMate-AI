import * as React from 'react';
import { Footprints, Plus, Trash2, Sparkles, Clock, Activity } from 'lucide-react';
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
import { activityLogSchema } from '@/lib/validation';
import {
  formatShortVnDate,
  formatVnDateTime,
  getRecentVnDateKeys,
  getVnDateKey
} from '@/lib/timezone';
import { clampPercentage } from '@/lib/utils';
import type { ActivityType } from '@/types/health';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/controls';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/states';

const ACTIVITY_META: Record<
  ActivityType,
  { label: string; defaultMinutes: number; hint: string }
> = {
  stand: { label: 'Đứng dậy vươn vai', defaultMinutes: 5, hint: 'Giảm áp lực cột sống khi ngồi lâu' },
  walk: { label: 'Đi bộ nhẹ nhàng', defaultMinutes: 15, hint: 'Thúc đẩy tuần hoàn và tỉnh táo' },
  stretch: { label: 'Giãn cơ cổ - vai - lưng', defaultMinutes: 10, hint: 'Thư giãn khớp và giảm căng cơ' },
  exercise: { label: 'Tập thể dục chủ động', defaultMinutes: 30, hint: 'Cardio, yoga, gym hoặc chạy bộ' }
};

export function ActivityPage() {
  const { data, addActivityLog, deleteActivityLog, saveReminder } = useHealthData();
  const { toast } = useToast();

  const [activityType, setActivityType] = React.useState<ActivityType>('walk');
  const [durationMinutes, setDurationMinutes] = React.useState('15');
  const [note, setNote] = React.useState('');
  const [deleteId, setDeleteId] = React.useState<string | null>(null);

  const todayKey = getVnDateKey();
  const todayLogs = React.useMemo(
    () => data.activityLogs.filter((l) => l.dateKey === todayKey),
    [data.activityLogs, todayKey]
  );
  const todayMinutes = todayLogs.reduce((sum, l) => sum + l.durationMinutes, 0);
  const goalMinutes = data.settings.activityGoalMinutes;
  const pct = clampPercentage(todayMinutes, goalMinutes);

  const activityReminders = data.reminders.filter((r) => r.category === 'activity');

  const chartData = React.useMemo(() => {
    return getRecentVnDateKeys(7).map((key) => ({
      date: formatShortVnDate(key),
      minutes: data.activityLogs
        .filter((l) => l.dateKey === key)
        .reduce((acc, l) => acc + l.durationMinutes, 0)
    }));
  }, [data.activityLogs]);

  const handleQuickLog = async (type: ActivityType, minutes: number, customNote?: string) => {
    const parsed = activityLogSchema.safeParse({
      activityType: type,
      durationMinutes: minutes,
      note: customNote
    });
    if (!parsed.success) {
      toast({
        title: 'Dữ liệu vận động chưa hợp lệ',
        description: parsed.error.issues[0]?.message,
        variant: 'error'
      });
      return;
    }
    await addActivityLog({
      activityType: parsed.data.activityType,
      durationMinutes: parsed.data.durationMinutes,
      note: parsed.data.note
    });
    toast({
      title: `Đã ghi nhận ${ACTIVITY_META[type].label}`,
      description: `+${parsed.data.durationMinutes} phút vận động hôm nay.`
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleQuickLog(activityType, Number(durationMinutes), note);
    setNote('');
  };

  const handleCreateDefaultActivityReminder = async () => {
    await saveReminder({
      category: 'activity',
      title: 'Nhắc đứng dậy & giãn cơ',
      message: 'Bạn đã ngồi làm việc khá lâu — hãy đứng dậy đi bộ 5 phút và giãn cơ cổ vai gáy!',
      scheduleTimes: ['09:30', '11:00', '14:30', '16:30', '18:00'],
      daysOfWeek: [1, 2, 3, 4, 5, 6],
      enabled: true
    });
    toast({
      title: 'Đã tạo lịch nhắc vận động',
      description: '5 khung giờ nhắc đứng dậy & giãn cơ trong ngày.'
    });
  };

  return (
    <div className="space-y-6 hm-fade-in">
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <Badge variant="emerald" className="mb-2">
                  <Footprints className="h-3.5 w-3.5" />
                  Vận động hôm nay
                </Badge>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-4xl font-extrabold text-slate-900 dark:text-white">
                    {todayMinutes}
                  </span>
                  <span className="text-sm font-medium text-slate-500">
                    / {goalMinutes} phút ({pct}%)
                  </span>
                </div>
              </div>
              {activityReminders.length === 0 && (
                <Button variant="outline" size="sm" onClick={handleCreateDefaultActivityReminder}>
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  Bật nhắc đứng dậy & giãn cơ
                </Button>
              )}
            </div>

            <ProgressBar value={pct} className="mt-4 h-3.5" />

            <div className="mt-6">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Ghi nhận nhanh
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {(Object.keys(ACTIVITY_META) as ActivityType[]).map((type) => {
                  const meta = ACTIVITY_META[type];
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handleQuickLog(type, meta.defaultMinutes)}
                      className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-emerald-400 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-emerald-500/60 cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {meta.label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{meta.hint}</p>
                      </div>
                      <Badge variant="emerald">+{meta.defaultMinutes}p</Badge>
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ghi phiên vận động tùy chỉnh</CardTitle>
            <CardDescription>Lưu chính xác thời lượng và ghi chú buổi tập</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="act-type">Loại hoạt động</Label>
                <Select
                  id="act-type"
                  value={activityType}
                  onChange={(e) => {
                    const next = e.target.value as ActivityType;
                    setActivityType(next);
                    setDurationMinutes(String(ACTIVITY_META[next].defaultMinutes));
                  }}
                >
                  {(Object.keys(ACTIVITY_META) as ActivityType[]).map((t) => (
                    <option key={t} value={t}>
                      {ACTIVITY_META[t].label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="act-duration">Thời lượng (phút)</Label>
                <Input
                  id="act-duration"
                  type="number"
                  min={1}
                  max={360}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="act-note">Ghi chú (tuỳ chọn)</Label>
                <Input
                  id="act-note"
                  placeholder="VD: Đi bộ công viên 2km..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full">
                <Plus className="h-4 w-4" />
                Lưu phiên vận động
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Thống kê thời gian vận động 7 ngày</CardTitle>
            <CardDescription>Mục tiêu mỗi ngày: {goalMinutes} phút</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => [`${v} phút`, 'Vận động']} />
                <ReferenceLine y={goalMinutes} stroke="#0284c7" strokeDasharray="4 4" />
                <Bar dataKey="minutes" fill="#059669" radius={[8, 8, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Lịch sử vận động gần đây</CardTitle>
          </CardHeader>
          <CardContent>
            {data.activityLogs.length === 0 ? (
              <EmptyState
                icon={<Activity className="h-5 w-5" />}
                title="Chưa có phiên vận động nào"
                description="Bắt đầu với 5 phút đứng dậy hoặc 10 phút giãn cơ ngay bây giờ."
              />
            ) : (
              <ul className="max-h-68 space-y-2 overflow-y-auto pr-1">
                {data.activityLogs.slice(0, 20).map((log) => (
                  <li
                    key={log.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50/70 px-3.5 py-2.5 dark:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {ACTIVITY_META[log.activityType].label} · {log.durationMinutes} phút
                      </p>
                      <p className="flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        {formatVnDateTime(log.loggedAt)}
                        {log.note ? ` · ${log.note}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteId(log.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      aria-label="Xóa phiên vận động"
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
        title="Xóa bản ghi vận động?"
        description="Thời lượng của phiên này sẽ bị gỡ khỏi thống kê."
        confirmLabel="Xóa"
        destructive
        onConfirm={async () => {
          if (!deleteId) return;
          await deleteActivityLog(deleteId);
          toast({ title: 'Đã xóa bản ghi vận động', variant: 'info' });
        }}
      />
    </div>
  );
}
