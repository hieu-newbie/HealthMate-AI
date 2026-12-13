import * as React from 'react';
import {
  Pill,
  Plus,
  CheckCircle2,
  SkipForward,
  Trash2,
  ShieldAlert,
  Clock
} from 'lucide-react';
import { useHealthData } from '@/contexts/HealthDataContext';
import { useToast } from '@/contexts/ToastContext';
import { medicationSchema } from '@/lib/validation';
import { DAY_OF_WEEK_LABELS, formatVnDateTime, getVnDateKey, getVnDayOfWeek } from '@/lib/timezone';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/controls';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/states';

export function MedicationPage() {
  const {
    data,
    saveMedication,
    toggleMedicationActive,
    deleteMedication,
    logMedicationDose,
    saveReminder
  } = useHealthData();
  const { toast } = useToast();

  const [modalOpen, setModalOpen] = React.useState(false);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);

  const [name, setName] = React.useState('');
  const [dosageNote, setDosageNote] = React.useState('');
  const [timesText, setTimesText] = React.useState('08:00, 20:00');
  const [daysOfWeek, setDaysOfWeek] = React.useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [startDate, setStartDate] = React.useState(getVnDateKey());
  const [endDate, setEndDate] = React.useState('');
  const [instructions, setInstructions] = React.useState('');

  const todayKey = getVnDateKey();
  const todayDow = getVnDayOfWeek();

  const todayMeds = React.useMemo(
    () =>
      data.medications.filter(
        (m) =>
          m.active &&
          m.daysOfWeek.includes(todayDow) &&
          m.startDate <= todayKey &&
          (!m.endDate || m.endDate >= todayKey)
      ),
    [data.medications, todayDow, todayKey]
  );

  const isSlotLoggedToday = (medicationId: string, time: string) =>
    data.medicationLogs.find(
      (l) =>
        l.dateKey === todayKey &&
        l.medicationId === medicationId &&
        l.scheduledTime === time
    );

  const handleSaveMedication = async (e: React.FormEvent) => {
    e.preventDefault();
    const scheduleTimes = timesText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const parsed = medicationSchema.safeParse({
      name,
      dosageNote,
      scheduleTimes,
      daysOfWeek,
      startDate,
      endDate,
      instructions
    });

    if (!parsed.success) {
      toast({
        title: 'Vui lòng kiểm tra thông tin thuốc',
        description: parsed.error.issues[0]?.message,
        variant: 'error'
      });
      return;
    }

    const saved = await saveMedication({
      name: parsed.data.name,
      dosageNote: parsed.data.dosageNote,
      scheduleTimes: parsed.data.scheduleTimes,
      daysOfWeek: parsed.data.daysOfWeek,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate || undefined,
      instructions: parsed.data.instructions || undefined,
      active: true
    });

    // Đồng bộ lịch nhắc thuốc vào collection reminders cho Notification Engine
    await saveReminder({
      category: 'medication',
      title: `Uống thuốc: ${saved.name}`,
      message: `${saved.dosageNote}${saved.instructions ? ` — ${saved.instructions}` : ''}`,
      scheduleTimes: saved.scheduleTimes,
      daysOfWeek: saved.daysOfWeek,
      startDate: saved.startDate,
      endDate: saved.endDate,
      referenceId: saved.id,
      enabled: true
    });

    setModalOpen(false);
    setName('');
    setDosageNote('');
    setInstructions('');
    toast({
      title: 'Đã thêm thuốc & đồng bộ lịch nhắc',
      description: `${saved.name} (${saved.scheduleTimes.join(', ')})`
    });
  };

  const handleLogDose = async (
    medicationId: string,
    medicationName: string,
    dosage: string,
    scheduledTime: string,
    status: 'taken' | 'skipped'
  ) => {
    await logMedicationDose({
      medicationId,
      medicationName,
      dosageNote: dosage,
      scheduledTime,
      status
    });
    toast({
      title:
        status === 'taken'
          ? `Đã uống ${medicationName} (${scheduledTime})`
          : `Đã ghi bỏ qua cữ ${scheduledTime}`,
      variant: status === 'taken' ? 'success' : 'info'
    });
  };

  return (
    <div className="space-y-6 hm-fade-in">
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/75 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <p className="leading-relaxed">
          <strong>Lưu ý quan trọng:</strong> HealthMate AI chỉ hỗ trợ nhắc nhở và ghi nhận lịch
          uống thuốc đúng theo đơn bác sĩ bạn đã nhập. Không tự ý tăng, giảm hoặc ngưng liều khi
          chưa có ý kiến chuyên môn.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Cữ thuốc hôm nay & Danh mục theo đơn
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Đang theo dõi {data.medications.filter((m) => m.active).length} loại thuốc hoạt động
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Thêm thuốc theo đơn
        </Button>
      </div>

      {/* Today's medication schedule */}
      <Card>
        <CardHeader>
          <CardTitle>Lịch uống thuốc hôm nay</CardTitle>
          <CardDescription>Đánh dấu từng khung giờ để theo dõi tỷ lệ tuân thủ</CardDescription>
        </CardHeader>
        <CardContent>
          {todayMeds.length === 0 ? (
            <EmptyState
              icon={<Pill className="h-6 w-6" />}
              title="Không có cữ thuốc nào trong hôm nay"
              description="Thêm thuốc theo đơn bác sĩ để nhận thông báo tự động đúng giờ."
              action={
                <Button size="sm" onClick={() => setModalOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Thêm thuốc
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {todayMeds.flatMap((med) =>
                med.scheduleTimes.map((time) => {
                  const logged = isSlotLoggedToday(med.id, time);
                  return (
                    <div
                      key={`${med.id}_${time}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-11 w-14 flex-col items-center justify-center rounded-xl bg-emerald-600/10 font-display text-sm font-extrabold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                          {time}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            {med.name}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            Liều theo đơn: {med.dosageNote}
                          </p>
                          {med.instructions && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {med.instructions}
                            </p>
                          )}
                        </div>
                      </div>

                      {logged ? (
                        <Badge variant={logged.status === 'taken' ? 'emerald' : 'amber'}>
                          {logged.status === 'taken' ? 'Đã hoàn thành' : 'Đã bỏ qua'}
                        </Badge>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            onClick={() =>
                              handleLogDose(med.id, med.name, med.dosageNote, time, 'taken')
                            }
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Đã uống
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleLogDose(med.id, med.name, med.dosageNote, time, 'skipped')
                            }
                          >
                            <SkipForward className="h-4 w-4" />
                            Bỏ qua
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* All Medications & Logs */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Danh sách thuốc của tôi ({data.medications.length})</CardTitle>
            <CardDescription>Bật/tắt hoặc quản lý đơn thuốc đang dùng</CardDescription>
          </CardHeader>
          <CardContent>
            {data.medications.length === 0 ? (
              <p className="text-xs text-slate-500">Chưa có thuốc nào trong danh mục.</p>
            ) : (
              <ul className="space-y-3">
                {data.medications.map((med) => (
                  <li
                    key={med.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 p-3.5 dark:border-slate-800"
                  >
                    <div>
                      <p className="text-sm font-bold">{med.name}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{med.dosageNote}</p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Giờ uống: {med.scheduleTimes.join(', ')} · Từ {med.startDate}
                        {med.endDate ? ` đến ${med.endDate}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={med.active}
                        onCheckedChange={(v) => toggleMedicationActive(med.id, v)}
                        ariaLabel={`Bật/tắt thuốc ${med.name}`}
                      />
                      <button
                        type="button"
                        onClick={() => setDeleteId(med.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 cursor-pointer"
                        aria-label="Xóa thuốc"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Lịch sử dùng thuốc</CardTitle>
            <CardDescription>20 lần ghi nhận gần nhất</CardDescription>
          </CardHeader>
          <CardContent>
            {data.medicationLogs.length === 0 ? (
              <EmptyState
                icon={<Clock className="h-5 w-5" />}
                title="Chưa có lịch sử uống thuốc"
                description="Khi bạn xác nhận đã uống thuốc ở danh sách hôm nay, lịch sử sẽ xuất hiện tại đây."
              />
            ) : (
              <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
                {data.medicationLogs.slice(0, 20).map((log) => (
                  <li
                    key={log.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50/70 px-3.5 py-2.5 dark:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">{log.medicationName}</p>
                      <p className="text-[11px] text-slate-500">
                        {log.dosageNote} · {formatVnDateTime(log.loggedAt)}
                      </p>
                    </div>
                    <Badge variant={log.status === 'taken' ? 'emerald' : 'amber'}>
                      {log.status === 'taken' ? 'Đã uống' : 'Bỏ qua'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Medication Dialog */}
      <Dialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Thêm thuốc theo đơn"
        description="Ghi đúng tên thuốc và liều dùng theo hướng dẫn của bác sĩ."
      >
        <form onSubmit={handleSaveMedication} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="med-name">Tên thuốc / thực phẩm bổ sung</Label>
            <Input
              id="med-name"
              placeholder="VD: Vitamin D3 1000 IU"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="med-dosage">Ghi chú liều dùng theo đơn</Label>
            <Input
              id="med-dosage"
              placeholder="VD: 1 viên/lần theo đơn bác sĩ"
              value={dosageNote}
              onChange={(e) => setDosageNote(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="med-times">Khung giờ uống (HH:mm, cách nhau bằng dấu phẩy)</Label>
            <Input
              id="med-times"
              placeholder="08:00, 20:00"
              value={timesText}
              onChange={(e) => setTimesText(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Ngày dùng trong tuần</Label>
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
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="med-start">Ngày bắt đầu</Label>
              <Input
                id="med-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="med-end">Ngày kết thúc (tuỳ chọn)</Label>
              <Input
                id="med-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="med-inst">Hướng dẫn kèm theo (tuỳ chọn)</Label>
            <Textarea
              id="med-inst"
              placeholder="VD: Uống sau bữa ăn sáng 15 phút"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu thuốc</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Xóa thuốc khỏi danh mục?"
        description="Thuốc này sẽ bị xóa khỏi danh sách đang theo dõi. Lịch sử các lần uống trước đó vẫn được giữ lại."
        confirmLabel="Xóa thuốc"
        destructive
        onConfirm={async () => {
          if (!deleteId) return;
          await deleteMedication(deleteId);
          toast({ title: 'Đã xóa thuốc khỏi danh sách', variant: 'info' });
        }}
      />
    </div>
  );
}
