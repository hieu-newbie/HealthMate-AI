import * as React from 'react';
import { BarChart3, TrendingUp, PieChart as PieIcon, Award } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { useHealthData } from '@/contexts/HealthDataContext';
import {
  computePeriodAnalytics,
  type AnalyticsPeriod
} from '@/features/analytics/analyticsUtils';
import { formatMinutesAsHours } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/states';

const PERIODS: { value: AnalyticsPeriod; label: string }[] = [
  { value: 'day', label: 'Hôm nay' },
  { value: 'week', label: '7 ngày (Tuần)' },
  { value: 'month', label: '30 ngày (Tháng)' }
];

export function AnalyticsPage() {
  const { data } = useHealthData();
  const [period, setPeriod] = React.useState<AnalyticsPeriod>('week');

  const result = React.useMemo(
    () => computePeriodAnalytics(data, period),
    [data, period]
  );

  return (
    <div className="space-y-6 hm-fade-in">
      {/* Period Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Thống kê & Phân tích sức khỏe thực tế
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tính toán trực tiếp từ cơ sở dữ liệu — không sử dụng số liệu mẫu giả lập
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => setPeriod(p.value)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                period === p.value
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-900 dark:text-emerald-400'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tỷ lệ hoàn thành</span>
            <Award className="h-4.5 w-4.5 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {result.totals.completionRatePct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Trung bình mục tiêu trong {result.daysCount} ngày
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Nước uống TB/ngày</span>
            <Badge variant="sky">{result.totals.waterMl.toLocaleString('vi-VN')} ml</Badge>
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            {result.totals.avgWaterMl.toLocaleString('vi-VN')} ml
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Mục tiêu: {data.settings.waterGoalMl.toLocaleString('vi-VN')} ml/ngày
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tổng thời gian vận động</span>
            <TrendingUp className="h-4.5 w-4.5 text-teal-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            {formatMinutesAsHours(result.totals.activityMinutes)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {result.totals.eyeSessions} phiên chăm sóc mắt hoàn thành
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Giấc ngủ trung bình</span>
            <Badge variant="emerald">{result.totals.medsTaken} cữ thuốc</Badge>
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            {result.totals.avgSleepMinutes > 0
              ? formatMinutesAsHours(result.totals.avgSleepMinutes)
              : 'Chưa ghi'}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {result.totals.journalCount} bài nhật ký trong kỳ
          </p>
        </Card>
      </div>

      {/* Line Chart & Bar Chart */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4.5 w-4.5 text-emerald-600" />
              Biểu đồ đường: Tỷ lệ hoàn thành (%) & Giấc ngủ (giờ)
            </CardTitle>
            <CardDescription>Theo dõi nhịp ổn định giữa thói quen và thời lượng ngủ</CardDescription>
          </CardHeader>
          <CardContent className="h-76">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={result.dailySeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 12]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="completionPct"
                  name="Hoàn thành (%)"
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="sleepHours"
                  name="Giấc ngủ (giờ)"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4.5 w-4.5 text-sky-600" />
              Biểu đồ cột: Lượng nước (ml) & Vận động (phút)
            </CardTitle>
            <CardDescription>So sánh khối lượng chăm sóc thể chất theo từng ngày</CardDescription>
          </CardHeader>
          <CardContent className="h-76">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={result.dailySeries} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar
                  yAxisId="left"
                  dataKey="waterMl"
                  name="Nước uống (ml)"
                  fill="#0284c7"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                />
                <Bar
                  yAxisId="right"
                  dataKey="activityMinutes"
                  name="Vận động (phút)"
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Pie Chart & Activity Breakdown Summary */}
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieIcon className="h-4.5 w-4.5 text-teal-600" />
              Biểu đồ tròn: Phân bổ ghi nhận sức khỏe
            </CardTitle>
            <CardDescription>Tỷ trọng số lượt ghi nhận theo từng nhóm</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {result.pieDistribution.length === 0 ? (
              <EmptyState
                icon={<PieIcon className="h-6 w-6" />}
                title="Chưa có dữ liệu trong khoảng thời gian này"
                description="Hãy ghi nhận nước uống, mắt, thuốc, vận động hoặc giấc ngủ để xem biểu đồ phân bổ."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={result.pieDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={86}
                    paddingAngle={3}
                  >
                    {result.pieDistribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => [`${v} lượt`, 'Số ghi nhận']} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Tổng kết hoạt động trong kỳ</CardTitle>
            <CardDescription>Chỉ số tổng hợp từ 13 collections cá nhân của bạn</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-600 dark:text-slate-300">Tổng lượng nước đã uống</span>
                <span className="font-bold">{result.totals.waterMl.toLocaleString('vi-VN')} ml</span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-600 dark:text-slate-300">Phiên nhỏ mắt & nghỉ mắt 20-20-20</span>
                <span className="font-bold">{result.totals.eyeSessions} phiên hoàn thành</span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-600 dark:text-slate-300">Tuân thủ uống thuốc theo đơn</span>
                <span className="font-bold">
                  {result.totals.medsTaken} đã uống · {result.totals.medsSkipped} bỏ qua
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-600 dark:text-slate-300">Tổng thời lượng vận động</span>
                <span className="font-bold">{formatMinutesAsHours(result.totals.activityMinutes)}</span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-600 dark:text-slate-300">Giấc ngủ trung bình</span>
                <span className="font-bold">
                  {result.totals.avgSleepMinutes > 0
                    ? formatMinutesAsHours(result.totals.avgSleepMinutes)
                    : 'Chưa có ghi nhận'}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-slate-600 dark:text-slate-300">Nhật ký sức khỏe đã lưu</span>
                <span className="font-bold">{result.totals.journalCount} bài viết</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
