import * as React from 'react';
import {
  Eye,
  Plus,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  SkipForward,
  AlertCircle,
  Trash2,
  Sparkles,
  Clock
} from 'lucide-react';
import { useHealthData } from '@/contexts/HealthDataContext';
import { useToast } from '@/contexts/ToastContext';
import { eyeDropScheduleSchema } from '@/lib/validation';
import { DAY_OF_WEEK_LABELS, formatVnDateTime, getVnDateKey } from '@/lib/timezone';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/states';
import { Switch } from '@/components/ui/controls';

export function EyeCarePage() {
  const {
    data,
    saveReminder,
    toggleReminder,
    deleteReminder,
    addEyeCareLog
  } = useHealthData();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = React.useState<'drops' | 'rest'>('drops');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);

  // Form tạo lịch nhỏ mắt theo hướng dẫn bác sĩ
  const [dropName, setDropName] = React.useState('');
  const [timesText, setTimesText] = React.useState('08:00, 14:00, 21:00');
  const [daysOfWeek, setDaysOfWeek] = React.useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [startDate, setStartDate] = React.useState(getVnDateKey());
  const [endDate, setEndDate] = React.useState('');
  const [notes, setNotes] = React.useState('');

  // Bộ đếm quy tắc 20-20-20 (20 giây)
  const restDuration = data.settings.eyeRestDurationSeconds || 20;
  const [secondsLeft, setSecondsLeft] = React.useState(restDuration);
  const [timerRunning, setTimerRunning] = React.useState(false);
  const [blinkTipIndex, setBlinkTipIndex] = React.useState(0);

  const RELAX_TIPS = [
    'Nhìn vào một vật ở khoảng cách ít nhất 6 mét (20 feet) để thả lỏng cơ điều tiết.',
    'Chớp mắt chậm và dứt khoát 5–10 lần để phân bổ đều lớp phim nước mắt.',
    'Thả lỏng vai, gáy và tránh nhìn vào màn hình cho đến khi hết 20 giây.'
  ];

  React.useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setTimerRunning(false);
          addEyeCareLog({
            type: 'eye_rest',
            status: 'completed',
            durationSeconds: restDuration,
            note: 'Hoàn thành phiên nghỉ mắt 20-20-20'
          }).then(() => {
            toast({
              title: 'Hoàn thành 20 giây nghỉ mắt!',
              description: 'Mắt bạn đã được thư giãn theo quy tắc 20-20-20.'
            });
          });
          setBlinkTipIndex((idx) => (idx + 1) % RELAX_TIPS.length);
          return restDuration;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, restDuration, addEyeCareLog, toast, RELAX_TIPS.length]);

  const eyeDropReminders = React.useMemo(
    () => data.reminders.filter((r) => r.category === 'eye_drop'),
    [data.reminders]
  );

  const eyeRestReminders = React.useMemo(
    () => data.reminders.filter((r) => r.category === 'eye_rest'),
    [data.reminders]
  );

  const todayKey = getVnDateKey();
  const todayDropsCompleted = data.eyeCareLogs.filter(
    (l) => l.dateKey === todayKey && l.type === 'eye_drop' && l.status === 'completed'
  ).length;
  const todayRestsCompleted = data.eyeCareLogs.filter(
    (l) => l.dateKey === todayKey && l.type === 'eye_rest' && l.status === 'completed'
  ).length;

  const toggleDay = (d: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()
    );
  };

  const handleSaveDropSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const scheduleTimes = timesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const parsed = eyeDropScheduleSchema.safeParse({
      dropName,
      scheduleTimes,
      daysOfWeek,
      startDate,
      endDate,
      notes
    });

    if (!parsed.success) {
      toast({
        title: 'Thông tin lịch nhỏ mắt chưa hợp lệ',
        description: parsed.error.issues[0]?.message,
        variant: 'error'
      });
      return;
    }

    await saveReminder({
      category: 'eye_drop',
      title: parsed.data.dropName,
      message: `Đến giờ nhỏ mắt: ${parsed.data.dropName}${parsed.data.notes ? ` (${parsed.data.notes})` : ''}`,
      scheduleTimes: parsed.data.scheduleTimes,
      daysOfWeek: parsed.data.daysOfWeek,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate || undefined,
      notes: parsed.data.notes,
      enabled: true
    });

    setModalOpen(false);
    setDropName('');
    setNotes('');
    toast({
      title: 'Đã lưu lịch nhỏ mắt',
      description: `${parsed.data.dropName} (${parsed.data.scheduleTimes.length} lần/ngày).`
    });
  };

  const handleMarkDrop = async (
    reminderId: string,
    title: string,
    status: 'completed' | 'skipped',
    scheduledTime?: string
  ) => {
    await addEyeCareLog({
      type: 'eye_drop',
      dropName: title,
      reminderId,
      scheduledTime,
      status
    });
    toast({
      title: status === 'completed' ? `Đã nhỏ ${title}` : `Đã đánh dấu bỏ qua ${title}`,
      variant: status === 'completed' ? 'success' : 'info'
    });
  };

  const handleCreateEyeRestReminder = async () => {
    await saveReminder({
      category: 'eye_rest',
      title: 'Nghỉ mắt quy tắc 20-20-20',
      message: 'Nhìn xa 6 mét trong 20 giây và chớp mắt thư giãn để giảm mỏi mắt kỹ thuật số.',
      scheduleTimes: ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'],
      daysOfWeek: [1, 2, 3, 4, 5],
      enabled: true
    });
    toast({
      title: 'Đã bật lịch nhắc nghỉ mắt 20-20-20',
      description: 'Nhắc định kỳ trong giờ làm việc (Thứ 2 – Thứ 6).'
    });
  };

  const progressRatio = ((restDuration - secondsLeft) / restDuration) * 100;
  const circleCircumference = 2 * Math.PI * 76;
  const strokeDashoffset = circleCircumference * (1 - progressRatio / 100);

  return (
    <div className="space-y-6 hm-fade-in">
      {/* Medical safety banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-sky-200/80 bg-sky-50/75 p-4 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-200">
        <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-sky-600 dark:text-sky-400" />
        <p className="leading-relaxed">
          <strong>Nguyên tắc an toàn nhãn khoa:</strong> Lịch nhỏ mắt và số lần sử dụng phải do
          chính bạn nhập theo hướng dẫn của bác sĩ hoặc dược sĩ. HealthMate AI không tự đề xuất
          hay suy đoán liều dùng thuốc nhỏ mắt.
        </p>
      </div>

      {/* Summary & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('drops')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'drops'
                ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-900 dark:text-emerald-400'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Nhắc nhỏ mắt ({todayDropsCompleted} hôm nay)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rest')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'rest'
                ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-400'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Nghỉ mắt 20-20-20 ({todayRestsCompleted} phiên)
          </button>
        </div>

        {activeTab === 'drops' && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Thêm lịch nhỏ mắt
          </Button>
        )}
      </div>

      {activeTab === 'drops' ? (
        <div className="grid gap-5 lg:grid-cols-5">
          <div className="space-y-4 lg:col-span-3">
            {eyeDropReminders.length === 0 ? (
              <EmptyState
                icon={<Eye className="h-6 w-6" />}
                title="Chưa có lịch nhỏ mắt nào"
                description="Nhập tên dung dịch/thuốc nhỏ mắt và các khung giờ theo hướng dẫn y tế của bạn."
                action={
                  <Button size="sm" onClick={() => setModalOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Tạo lịch nhỏ mắt đầu tiên
                  </Button>
                }
              />
            ) : (
              eyeDropReminders.map((rem) => (
                <Card key={rem.id}>
                  <CardContent className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            {rem.title}
                          </h3>
                          <Badge variant={rem.enabled ? 'emerald' : 'slate'}>
                            {rem.enabled ? 'Đang bật' : 'Tạm dừng'}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {rem.scheduleTimes.length} lần/ngày: {rem.scheduleTimes.join(' · ')}
                        </p>
                        {(rem.startDate || rem.endDate) && (
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            Thời gian: {rem.startDate || '...'} → {rem.endDate || 'Không giới hạn'}
                          </p>
                        )}
                        {rem.notes && (
                          <p className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                            Ghi chú: {rem.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <Switch
                          checked={rem.enabled}
                          onCheckedChange={(v) => toggleReminder(rem.id, v)}
                          ariaLabel={`Bật/tắt lịch ${rem.title}`}
                        />
                        <button
                          type="button"
                          onClick={() => setDeleteId(rem.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
                          aria-label="Xóa lịch nhỏ mắt"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                      <Button
                        size="sm"
                        onClick={() => handleMarkDrop(rem.id, rem.title, 'completed')}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Đánh dấu đã nhỏ
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleMarkDrop(rem.id, rem.title, 'skipped')}
                      >
                        <SkipForward className="h-4 w-4" />
                        Bỏ qua cữ này
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Lịch sử chăm sóc mắt</CardTitle>
              <CardDescription>Các lần nhỏ mắt và nghỉ mắt gần nhất</CardDescription>
            </CardHeader>
            <CardContent>
              {data.eyeCareLogs.length === 0 ? (
                <EmptyState
                  icon={<Clock className="h-5 w-5" />}
                  title="Chưa có lịch sử"
                  description="Khi bạn đánh dấu đã nhỏ mắt hoặc hoàn thành nghỉ mắt 20s, lịch sử sẽ hiện ở đây."
                />
              ) : (
                <ul className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                  {data.eyeCareLogs.slice(0, 20).map((log) => (
                    <li
                      key={log.id}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                          {log.type === 'eye_drop'
                            ? log.dropName || 'Nhỏ mắt'
                            : 'Nghỉ mắt 20-20-20'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatVnDateTime(log.loggedAt)}
                        </p>
                      </div>
                      <Badge variant={log.status === 'completed' ? 'emerald' : 'amber'}>
                        {log.status === 'completed' ? 'Hoàn thành' : 'Bỏ qua'}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        /* Tab 2: 20-20-20 Timer */
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Bộ đếm nghỉ mắt 20-20-20</CardTitle>
              <CardDescription>
                Mỗi 20 phút làm việc với màn hình, hãy nhìn xa ít nhất 6 mét trong 20 giây
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center py-4">
              <div className="relative flex h-48 w-48 items-center justify-center">
                <svg className="-rotate-90 h-48 w-48" viewBox="0 0 180 180">
                  <circle
                    cx="90"
                    cy="90"
                    r="76"
                    stroke="currentColor"
                    strokeWidth="10"
                    fill="none"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  <circle
                    cx="90"
                    cy="90"
                    r="76"
                    stroke="url(#eyeTimerGrad)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={circleCircumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-500"
                  />
                  <defs>
                    <linearGradient id="eyeTimerGrad" x1="0" y1="0" x2="180" y2="180">
                      <stop offset="0%" stopColor="#059669" />
                      <stop offset="100%" stopColor="#0284c7" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute text-center">
                  <span className="font-display text-5xl font-extrabold text-slate-900 dark:text-white">
                    {secondsLeft}s
                  </span>
                  <p className="mt-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {timerRunning ? 'Đang thư giãn mắt' : 'Sẵn sàng'}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Button
                  size="lg"
                  onClick={() => setTimerRunning((r) => !r)}
                >
                  {timerRunning ? (
                    <>
                      <Pause className="h-4 w-4" />
                      Tạm dừng
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      {secondsLeft < restDuration ? 'Tiếp tục' : 'Bắt đầu 20 giây'}
                    </>
                  )}
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => {
                    setTimerRunning(false);
                    setSecondsLeft(restDuration);
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                  Đặt lại
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>Hướng dẫn thư giãn & chớp mắt</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3.5 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/35 dark:text-emerald-200">
                  <p className="text-xs font-bold uppercase tracking-wider">Gợi ý hiện tại</p>
                  <p className="mt-1 text-sm">{RELAX_TIPS[blinkTipIndex]}</p>
                </div>
                <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed">
                  <li>Chớp mắt có chủ ý 10 lần chậm để giảm khô rát giác mạc.</li>
                  <li>Giữ màn hình cách mắt 50–70 cm và đặt mép trên ngang tầm mắt.</li>
                  <li>Kết hợp xoa ấm lòng bàn tay và úp nhẹ lên mắt 10 giây khi thấy mỏi.</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Nhắc nghỉ mắt tự động</CardTitle>
                <CardDescription>Đồng bộ lịch nhắc qua máy chủ Notification Engine</CardDescription>
              </CardHeader>
              <CardContent>
                {eyeRestReminders.length > 0 ? (
                  <div className="space-y-2">
                    {eyeRestReminders.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-800/70"
                      >
                        <div>
                          <p className="text-xs font-bold">{r.title}</p>
                          <p className="text-[11px] text-slate-500">{r.scheduleTimes.join(', ')}</p>
                        </div>
                        <Switch
                          checked={r.enabled}
                          onCheckedChange={(v) => toggleReminder(r.id, v)}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <Button variant="outline" onClick={handleCreateEyeRestReminder}>
                    <Sparkles className="h-4 w-4 text-sky-600" />
                    Tạo lịch nhắc nghỉ mắt giờ làm việc
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Modal thêm lịch nhỏ mắt */}
      <Dialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Thêm lịch nhỏ mắt theo hướng dẫn y tế"
        description="Nhập đúng tên sản phẩm và khung giờ theo chỉ định bác sĩ/dược sĩ."
      >
        <form onSubmit={handleSaveDropSchedule} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="drop-name">Tên thuốc / dung dịch nhỏ mắt</Label>
            <Input
              id="drop-name"
              placeholder="VD: Nước mắt nhân tạo không chất bảo quản"
              value={dropName}
              onChange={(e) => setDropName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="drop-times">Các giờ nhỏ trong ngày (phân tách bởi dấu phẩy, HH:mm)</Label>
            <Input
              id="drop-times"
              placeholder="08:00, 14:00, 21:00"
              value={timesText}
              onChange={(e) => setTimesText(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label>Ngày áp dụng trong tuần</Label>
            <div className="flex flex-wrap gap-1.5">
              {DAY_OF_WEEK_LABELS.map((d) => {
                const selected = daysOfWeek.includes(d.value);
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => toggleDay(d.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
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

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="drop-start">Ngày bắt đầu</Label>
              <Input
                id="drop-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="drop-end">Ngày kết thúc (tuỳ chọn)</Label>
              <Input
                id="drop-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="drop-notes">Ghi chú hướng dẫn</Label>
            <Textarea
              id="drop-notes"
              placeholder="VD: Nhỏ cách loại khác ít nhất 10 phút, rửa tay sạch trước khi nhỏ"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu lịch nhỏ mắt</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Xóa lịch nhỏ mắt này?"
        description="Hệ thống sẽ ngừng gửi thông báo cho lịch nhỏ mắt này. Lịch sử đã nhỏ vẫn được giữ nguyên."
        confirmLabel="Xóa lịch"
        destructive
        onConfirm={async () => {
          if (!deleteId) return;
          await deleteReminder(deleteId);
          toast({ title: 'Đã xóa lịch nhỏ mắt', variant: 'info' });
        }}
      />
    </div>
  );
}
