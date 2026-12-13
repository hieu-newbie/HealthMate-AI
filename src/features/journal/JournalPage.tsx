import * as React from 'react';
import { BookHeart, Plus, Trash2, Scale, Smile, Zap } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { useHealthData } from '@/contexts/HealthDataContext';
import { useToast } from '@/contexts/ToastContext';
import { healthJournalSchema } from '@/lib/validation';
import { formatShortVnDate, formatVnDateTime } from '@/lib/timezone';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/states';

const MOOD_LABELS: Record<number, string> = {
  1: 'Mệt mỏi',
  2: 'Hơi xuống sức',
  3: 'Ổn định',
  4: 'Tích cực',
  5: 'Rất phấn chấn'
};

export function JournalPage() {
  const { data, addJournalEntry, deleteJournalEntry } = useHealthData();
  const { toast } = useToast();

  const [weightKg, setWeightKg] = React.useState('');
  const [mood, setMood] = React.useState<1 | 2 | 3 | 4 | 5>(4);
  const [energy, setEnergy] = React.useState<1 | 2 | 3 | 4 | 5>(4);
  const [note, setNote] = React.useState('');
  const [deleteId, setDeleteId] = React.useState<string | null>(null);

  const chartData = React.useMemo(() => {
    return data.healthJournal
      .slice(0, 14)
      .reverse()
      .map((entry) => ({
        date: formatShortVnDate(entry.dateKey),
        mood: entry.mood,
        energy: entry.energy,
        weightKg: entry.weightKg ?? null
      }));
  }, [data.healthJournal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = healthJournalSchema.safeParse({
      weightKg: weightKg === '' ? undefined : Number(weightKg),
      mood,
      energy,
      note
    });
    if (!parsed.success) {
      toast({
        title: 'Dữ liệu nhật ký chưa hợp lệ',
        description: parsed.error.issues[0]?.message,
        variant: 'error'
      });
      return;
    }

    await addJournalEntry({
      weightKg: parsed.data.weightKg,
      mood: parsed.data.mood as 1 | 2 | 3 | 4 | 5,
      energy: parsed.data.energy as 1 | 2 | 3 | 4 | 5,
      note: parsed.data.note
    });
    setNote('');
    setWeightKg('');
    toast({
      title: 'Đã lưu nhật ký sức khỏe',
      description: `Tâm trạng: ${MOOD_LABELS[mood]} · Năng lượng: ${energy}/5`
    });
  };

  return (
    <div className="space-y-6 hm-fade-in">
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Ghi nhận trạng thái hôm nay</CardTitle>
            <CardDescription>Cân nặng, tâm trạng, mức năng lượng và cảm nhận cá nhân</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="journal-weight" className="flex items-center gap-1.5">
                  <Scale className="h-3.5 w-3.5 text-sky-600" />
                  Cân nặng (kg — tuỳ chọn)
                </Label>
                <Input
                  id="journal-weight"
                  type="number"
                  step="0.1"
                  min={20}
                  max={300}
                  placeholder="VD: 62.5"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <Smile className="h-3.5 w-3.5 text-emerald-600" />
                  Tâm trạng: {MOOD_LABELS[mood]} ({mood}/5)
                </Label>
                <div className="grid grid-cols-5 gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setMood(v)}
                      className={`rounded-xl border py-2 text-xs font-bold transition-all cursor-pointer ${
                        mood === v
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-amber-500" />
                  Mức năng lượng ({energy}/5)
                </Label>
                <div className="grid grid-cols-5 gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setEnergy(v)}
                      className={`rounded-xl border py-2 text-xs font-bold transition-all cursor-pointer ${
                        energy === v
                          ? 'border-sky-500 bg-sky-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="journal-note">Ghi chú sức khỏe</Label>
                <Textarea
                  id="journal-note"
                  placeholder="Ghi lại chế độ ăn, cảm giác cơ thể, mỏi mắt hay điều giúp bạn thấy khỏe hơn..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" className="w-full">
                <Plus className="h-4 w-4" />
                Lưu nhật ký
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Biểu đồ xu hướng tâm trạng & năng lượng</CardTitle>
            <CardDescription>14 lần ghi nhận gần nhất</CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            {chartData.length === 0 ? (
              <EmptyState
                icon={<BookHeart className="h-6 w-6" />}
                title="Chưa có dữ liệu biểu đồ"
                description="Ghi nhận nhật ký sức khỏe bên cạnh để theo dõi xu hướng tâm trạng, năng lượng và cân nặng."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="mood"
                    name="Tâm trạng"
                    stroke="#059669"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="energy"
                    name="Năng lượng"
                    stroke="#0284c7"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Journal Entries List */}
      <Card>
        <CardHeader>
          <CardTitle>Lịch sử nhật ký sức khỏe ({data.healthJournal.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {data.healthJournal.length === 0 ? (
            <EmptyState
              icon={<BookHeart className="h-5 w-5" />}
              title="Chưa có bài nhật ký nào"
              description="Hãy lưu lại cảm nhận hôm nay để dễ dàng nhận ra quy luật sức khỏe cá nhân."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {data.healthJournal.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="emerald">Tâm trạng {entry.mood}/5</Badge>
                        <Badge variant="sky">Năng lượng {entry.energy}/5</Badge>
                        {entry.weightKg && <Badge variant="slate">{entry.weightKg} kg</Badge>}
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteId(entry.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        aria-label="Xóa bài nhật ký"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                      {entry.note}
                    </p>
                  </div>
                  <p className="mt-3 text-[11px] text-slate-400">
                    {formatVnDateTime(entry.loggedAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Xóa bài nhật ký sức khỏe?"
        description="Bài ghi nhận này sẽ bị xóa vĩnh viễn khỏi lịch sử."
        confirmLabel="Xóa"
        destructive
        onConfirm={async () => {
          if (!deleteId) return;
          await deleteJournalEntry(deleteId);
          toast({ title: 'Đã xóa nhật ký', variant: 'info' });
        }}
      />
    </div>
  );
}
