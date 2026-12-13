import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  Droplets,
  Eye,
  Pill,
  Footprints,
  Moon,
  Bell,
  Bot,
  ArrowRight,
  CheckCircle2,
  Plus,
  Sparkles
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { useAuth } from '@/contexts/AuthContext';
import { useHealthData } from '@/contexts/HealthDataContext';
import { useToast } from '@/contexts/ToastContext';
import {
  computePeriodAnalytics,
  computeTodayMetrics,
  getUpcomingReminders
} from '@/features/analytics/analyticsUtils';
import { formatMinutesAsHours } from '@/lib/utils';
import { formatVnDateTime, getVnDateKey, getVnTimeHHmm } from '@/lib/timezone';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/controls';
import { DashboardSkeleton, EmptyState, ErrorState } from '@/components/ui/states';

function getGreetingByVnHour(): string {
  const hour = Number(getVnTimeHHmm().split(':')[0]);
  if (hour < 12) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export function DashboardPage() {
  const { user } = useAuth();
  const { data, loading, error, addWaterLog } = useHealthData();
  const { toast } = useToast();

  const metrics = React.useMemo(() => computeTodayMetrics(data), [data]);
  const upcoming = React.useMemo(() => getUpcomingReminders(data.reminders), [data.reminders]);
  const weekly = React.useMemo(() => computePeriodAnalytics(data, 'week'), [data]);

  const todayKey = getVnDateKey();
  const recentTodayActivities = React.useMemo(() => {
    const items: Array<{ id: string; title: string; time: string; category: string }> = [];
    data.waterLogs
      .filter((w) => w.dateKey === todayKey)
      .slice(0, 4)
      .forEach((w) =>
        items.push({
          id: w.id,
          title: `Uống +${w.amountMl}ml nước`,
          time: w.loggedAt,
          category: 'Nước uống'
        })
      );
    data.eyeCareLogs
      .filter((e) => e.dateKey === todayKey)
      .slice(0, 3)
      .forEach((e) =>
        items.push({
          id: e.id,
          title: e.type === 'eye_drop' ? `Nhỏ mắt: ${e.dropName || 'Thuốc nhỏ mắt'}` : 'Hoàn thành nghỉ mắt 20-20-20',
          time: e.loggedAt,
          category: 'Chăm sóc mắt'
        })
      );
    data.medicationLogs
      .filter((m) => m.dateKey === todayKey)
      .slice(0, 3)
      .forEach((m) =>
        items.push({
          id: m.id,
          title: `${m.status === 'taken' ? 'Đã uống' : 'Bỏ qua'} ${m.medicationName}`,
          time: m.loggedAt,
          category: 'Thuốc'
        })
      );
    data.activityLogs
      .filter((a) => a.dateKey === todayKey)
      .slice(0, 3)
      .forEach((a) =>
        items.push({
          id: a.id,
          title: `Vận động ${a.durationMinutes} phút`,
          time: a.loggedAt,
          category: 'Vận động'
        })
      );

    return items
      .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
      .slice(0, 6);
  }, [data, todayKey]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} />;

  const handleQuickDrink = async () => {
    await addWaterLog(200, 'Thêm nhanh từ Dashboard');
    toast({ title: 'Đã ghi nhận +200ml nước uống!' });
  };

  return (
    <div className="space-y-6 hm-fade-in">
      {/* Hero Progress Banner */}
      <Card className="overflow-hidden border-emerald-200/60 dark:border-emerald-900/40">
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 p-6 text-white sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="space-y-2">
              <Badge className="bg-white/15 text-white ring-white/25">
                <Sparkles className="h-3.5 w-3.5" />
                Tiến độ chăm sóc sức khỏe hôm nay
              </Badge>
              <h2 className="font-display text-2xl font-extrabold sm:text-3xl">
                {getGreetingByVnHour()}, {user?.displayName}!
              </h2>
              <p className="max-w-xl text-xs leading-relaxed text-emerald-50/90 sm:text-sm">
                Mức hoàn thành tổng hợp hôm nay đạt <strong>{metrics.overallCompletionPct}%</strong>{' '}
                (dữ liệu tính trực tiếp từ nhật ký thực tế của bạn).
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button
                onClick={handleQuickDrink}
                className="bg-white text-emerald-700 hover:bg-emerald-50 from-white to-white"
              >
                <Plus className="h-4 w-4" />
                +200ml nước
              </Button>
              <Link to="/eye-care">
                <Button
                  variant="outline"
                  className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                >
                  <Eye className="h-4 w-4" />
                  Nghỉ mắt 20s
                </Button>
              </Link>
              <Link to="/assistant">
                <Button
                  variant="outline"
                  className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                >
                  <Bot className="h-4 w-4" />
                  Hỏi Gemini AI
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-1.5 flex justify-between text-xs font-medium text-emerald-50">
              <span>Tổng quan mục tiêu ngày</span>
              <span>{metrics.overallCompletionPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-white transition-all duration-500"
                style={{ width: `${metrics.overallCompletionPct}%` }}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* 5 Core Health KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Link to="/water">
          <Card interactive className="h-full p-4">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
                <Droplets className="h-5 w-5" />
              </span>
              <Badge variant="sky">{metrics.waterPct}%</Badge>
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">Uống nước</p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-slate-900 dark:text-white">
              {metrics.waterMl.toLocaleString('vi-VN')} ml
            </p>
            <p className="text-[11px] text-slate-400">
              Mục tiêu {metrics.waterGoalMl.toLocaleString('vi-VN')} ml
            </p>
            <ProgressBar value={metrics.waterPct} colorClass="from-sky-500 to-blue-500" className="mt-3 h-1.5" />
          </Card>
        </Link>

        <Link to="/eye-care">
          <Card interactive className="h-full p-4">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400">
                <Eye className="h-5 w-5" />
              </span>
              <Badge variant="emerald">20-20-20</Badge>
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">Chăm sóc mắt</p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-slate-900 dark:text-white">
              {metrics.eyeDropsCompleted + metrics.eyeRestsCompleted} lần
            </p>
            <p className="text-[11px] text-slate-400">
              {metrics.eyeDropsCompleted} nhỏ mắt · {metrics.eyeRestsCompleted} nghỉ 20s
            </p>
          </Card>
        </Link>

        <Link to="/medication">
          <Card interactive className="h-full p-4">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                <Pill className="h-5 w-5" />
              </span>
              <Badge variant="emerald">{metrics.medsPct}%</Badge>
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">Lịch thuốc</p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-slate-900 dark:text-white">
              {metrics.medsTakenCount}/{metrics.medsScheduledCount} cữ
            </p>
            <p className="text-[11px] text-slate-400">Tuân thủ theo đơn hôm nay</p>
            <ProgressBar value={metrics.medsPct} className="mt-3 h-1.5" />
          </Card>
        </Link>

        <Link to="/activity">
          <Card interactive className="h-full p-4">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                <Footprints className="h-5 w-5" />
              </span>
              <Badge variant="emerald">{metrics.activityPct}%</Badge>
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">Vận động</p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-slate-900 dark:text-white">
              {metrics.activityMinutes} phút
            </p>
            <p className="text-[11px] text-slate-400">Mục tiêu {metrics.activityGoalMinutes} phút</p>
            <ProgressBar value={metrics.activityPct} className="mt-3 h-1.5" />
          </Card>
        </Link>

        <Link to="/sleep">
          <Card interactive className="h-full p-4">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
                <Moon className="h-5 w-5" />
              </span>
              <Badge variant="sky">{metrics.sleepPct}%</Badge>
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">Giấc ngủ</p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-slate-900 dark:text-white">
              {metrics.sleepMinutes > 0 ? formatMinutesAsHours(metrics.sleepMinutes) : 'Chưa ghi'}
            </p>
            <p className="text-[11px] text-slate-400">
              Mục tiêu {formatMinutesAsHours(metrics.sleepGoalMinutes)}
            </p>
            <ProgressBar value={metrics.sleepPct} colorClass="from-sky-500 to-indigo-500" className="mt-3 h-1.5" />
          </Card>
        </Link>
      </div>

      {/* Middle Row: Weekly Stats Chart & Next Reminders */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Thống kê tuần (Tỷ lệ hoàn thành mục tiêu %)</CardTitle>
              <CardDescription>Tổng hợp 7 ngày gần nhất theo dữ liệu thực tế</CardDescription>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Xem phân tích
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="h-68">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={weekly.dailySeries}
                margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="dashCompFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => [`${v}%`, 'Hoàn thành']} />
                <Area
                  type="monotone"
                  dataKey="completionPct"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#dashCompFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Lịch nhắc tiếp theo</CardTitle>
              <CardDescription>Các khung giờ sắp tới hôm nay</CardDescription>
            </div>
            <Link
              to="/notifications"
              className="text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              Quản lý
            </Link>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <EmptyState
                icon={<Bell className="h-5 w-5" />}
                title="Không còn lịch nhắc nào hôm nay"
                description="Bạn có thể tạo lịch nhắc uống nước, nhỏ mắt, thuốc hoặc vận động trong mục Thông báo."
                action={
                  <Link to="/notifications">
                    <Button size="sm" variant="outline">
                      Thiết lập lịch nhắc
                    </Button>
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-2.5">
                {upcoming.map((item) => (
                  <li
                    key={`${item.reminder.id}_${item.time}`}
                    className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-xl bg-emerald-600/10 font-display text-sm font-extrabold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                      {item.time}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {item.reminder.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {item.reminder.message}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Today's Activity Feed */}
      <Card>
        <CardHeader>
          <CardTitle>Hoạt động hôm nay</CardTitle>
          <CardDescription>Các ghi nhận thực tế mới nhất trong ngày của bạn</CardDescription>
        </CardHeader>
        <CardContent>
          {recentTodayActivities.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="Bắt đầu ngày mới lành mạnh"
              description="Chưa có hoạt động nào được ghi nhận hôm nay. Hãy thử bấm '+200ml nước' ở phía trên để bắt đầu!"
            />
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {recentTodayActivities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/45"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {act.title}
                    </p>
                    <p className="text-[11px] text-slate-400">{formatVnDateTime(act.time)}</p>
                  </div>
                  <Badge variant="emerald">{act.category}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
