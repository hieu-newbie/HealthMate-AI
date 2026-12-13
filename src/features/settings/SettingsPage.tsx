import * as React from 'react';
import {
  User,
  Download,
  Trash2,
  Smartphone,
  Shield,
  Sun,
  Moon,
  Monitor,
  Save,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useHealthData } from '@/contexts/HealthDataContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/contexts/ToastContext';
import type { ThemeMode } from '@/types/health';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/dialog';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function SettingsPage() {
  const { user, mode, updateDisplayName, deleteAccountAndData } = useAuth();
  const { data, updateSettings, exportPersonalDataJson, clearAllHealthData } = useHealthData();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [displayName, setDisplayName] = React.useState(user?.displayName || '');
  const [waterGoalMl, setWaterGoalMl] = React.useState(String(data.settings.waterGoalMl));
  const [activityGoalMinutes, setActivityGoalMinutes] = React.useState(
    String(data.settings.activityGoalMinutes)
  );
  const [sleepGoalHours, setSleepGoalHours] = React.useState(
    String(Number((data.settings.sleepGoalMinutes / 60).toFixed(1)))
  );
  const [bedTimeGoal, setBedTimeGoal] = React.useState(data.settings.bedTimeGoal);
  const [wakeTimeGoal, setWakeTimeGoal] = React.useState(data.settings.wakeTimeGoal);
  const [quietStart, setQuietStart] = React.useState(data.settings.quietHoursStart);
  const [quietEnd, setQuietEnd] = React.useState(data.settings.quietHoursEnd);

  const [clearDialogOpen, setClearDialogOpen] = React.useState(false);
  const [deleteAccDialogOpen, setDeleteAccDialogOpen] = React.useState(false);
  const [installPrompt, setInstallPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalledPwa, setIsInstalledPwa] = React.useState(false);

  React.useEffect(() => {
    setIsInstalledPwa(window.matchMedia('(display-mode: standalone)').matches);
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleSaveProfileAndGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (displayName.trim().length >= 2 && displayName.trim() !== user?.displayName) {
      await updateDisplayName(displayName.trim());
    }
    await updateSettings({
      waterGoalMl: Math.min(6000, Math.max(500, Number(waterGoalMl) || 2000)),
      activityGoalMinutes: Math.min(360, Math.max(5, Number(activityGoalMinutes) || 30)),
      sleepGoalMinutes: Math.min(720, Math.max(240, Math.round((Number(sleepGoalHours) || 8) * 60))),
      bedTimeGoal,
      wakeTimeGoal,
      quietHoursStart: quietStart,
      quietHoursEnd: quietEnd
    });
    toast({
      title: 'Đã lưu hồ sơ & mục tiêu sức khỏe',
      description: 'Cài đặt sẽ được đồng bộ tới các thiết bị của bạn.'
    });
  };

  const handleExportJson = async () => {
    const json = await exportPersonalDataJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `healthmate-ai-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Đã xuất dữ liệu cá nhân (JSON)' });
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setIsInstalledPwa(true);
      setInstallPrompt(null);
      toast({ title: 'Đang cài đặt HealthMate AI lên thiết bị của bạn!' });
    }
  };

  return (
    <div className="space-y-6 hm-fade-in">
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Profile & Goals */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-4.5 w-4.5 text-emerald-600" />
                  Hồ sơ tài khoản & Mục tiêu cá nhân
                </CardTitle>
                <CardDescription>
                  Múi giờ chuẩn hệ thống: Asia/Ho_Chi_Minh (UTC+7)
                </CardDescription>
              </div>
              <Badge variant={mode === 'firebase' ? 'emerald' : 'sky'}>
                {mode === 'firebase' ? 'Cloud Sync (Firebase)' : 'Local Storage'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfileAndGoals} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="set-name">Tên hiển thị</Label>
                  <Input
                    id="set-name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-email">Email tài khoản</Label>
                  <Input id="set-email" value={user?.email || ''} disabled />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="set-water">Mục tiêu nước (ml/ngày)</Label>
                  <Input
                    id="set-water"
                    type="number"
                    min={500}
                    max={6000}
                    value={waterGoalMl}
                    onChange={(e) => setWaterGoalMl(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-act">Mục tiêu vận động (phút)</Label>
                  <Input
                    id="set-act"
                    type="number"
                    min={5}
                    max={360}
                    value={activityGoalMinutes}
                    onChange={(e) => setActivityGoalMinutes(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-sleep">Mục tiêu ngủ (giờ/đêm)</Label>
                  <Input
                    id="set-sleep"
                    type="number"
                    step="0.5"
                    min={4}
                    max={12}
                    value={sleepGoalHours}
                    onChange={(e) => setSleepGoalHours(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="set-bed">Giờ đi ngủ</Label>
                  <Input
                    id="set-bed"
                    type="time"
                    value={bedTimeGoal}
                    onChange={(e) => setBedTimeGoal(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-wake">Giờ thức dậy</Label>
                  <Input
                    id="set-wake"
                    type="time"
                    value={wakeTimeGoal}
                    onChange={(e) => setWakeTimeGoal(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-qs">Yên lặng từ</Label>
                  <Input
                    id="set-qs"
                    type="time"
                    value={quietStart}
                    onChange={(e) => setQuietStart(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-qe">Yên lặng đến</Label>
                  <Input
                    id="set-qe"
                    type="time"
                    value={quietEnd}
                    onChange={(e) => setQuietEnd(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit">
                <Save className="h-4 w-4" />
                Lưu thay đổi
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Theme & PWA Install */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Giao diện hiển thị</CardTitle>
              <CardDescription>Hỗ trợ Light Mode, Dark Mode hoặc tự động theo máy</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'light', label: 'Sáng', icon: Sun },
                  { id: 'dark', label: 'Tối', icon: Moon },
                  { id: 'system', label: 'Hệ thống', icon: Monitor }
                ] as { id: ThemeMode; label: string; icon: typeof Sun }[]
              ).map((opt) => {
                const Icon = opt.icon;
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTheme(opt.id);
                      updateSettings({ theme: opt.id }).catch(() => {});
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                    {opt.label}
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Smartphone className="h-4.5 w-4.5 text-sky-600" />
                Cài đặt ứng dụng (PWA)
              </CardTitle>
              <CardDescription>
                Cài trực tiếp lên Windows (Chrome/Edge) và Android (Chrome)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
              {isInstalledPwa ? (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Ứng dụng đang chạy ở chế độ PWA độc lập.</span>
                </div>
              ) : installPrompt ? (
                <Button variant="sky" className="w-full" onClick={handleInstallPwa}>
                  <Smartphone className="h-4 w-4" />
                  Cài đặt HealthMate AI ngay
                </Button>
              ) : (
                <p className="leading-relaxed">
                  Trên <strong>Windows (Edge/Chrome)</strong>: bấm biểu tượng Cài đặt trên thanh địa
                  chỉ. Trên <strong>Android (Chrome)</strong>: mở menu <code>⋮</code> →{' '}
                  <strong>Cài đặt ứng dụng / Thêm vào Màn hình chính</strong>.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Privacy: Export & Delete */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-emerald-600" />
            Quyền riêng tư, Xuất & Xóa dữ liệu cá nhân
          </CardTitle>
          <CardDescription>
            Bạn toàn quyền kiểm soát toàn bộ dữ liệu trong 13 collections của mình
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={handleExportJson}>
            <Download className="h-4 w-4" />
            Xuất toàn bộ dữ liệu (JSON)
          </Button>
          <Button variant="outline" onClick={() => setClearDialogOpen(true)}>
            <Trash2 className="h-4 w-4 text-amber-600" />
            Xóa toàn bộ nhật ký sức khỏe
          </Button>
          <Button variant="destructive" onClick={() => setDeleteAccDialogOpen(true)}>
            <Trash2 className="h-4 w-4" />
            Xóa vĩnh viễn tài khoản & dữ liệu
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={clearDialogOpen}
        onOpenChange={setClearDialogOpen}
        title="Xóa toàn bộ dữ liệu sức khỏe?"
        description="Mọi lịch sử uống nước, chăm sóc mắt, thuốc, vận động, giấc ngủ, nhật ký và hội thoại AI sẽ bị xóa vĩnh viễn. Nên xuất JSON sao lưu trước."
        confirmLabel="Xác nhận xóa dữ liệu"
        destructive
        onConfirm={async () => {
          await clearAllHealthData();
          toast({ title: 'Đã xóa toàn bộ dữ liệu sức khỏe', variant: 'info' });
        }}
      />

      <ConfirmDialog
        open={deleteAccDialogOpen}
        onOpenChange={setDeleteAccDialogOpen}
        title="Xóa vĩnh viễn tài khoản?"
        description="Tài khoản và toàn bộ dữ liệu của bạn sẽ bị xóa hoàn toàn và không thể khôi phục."
        confirmLabel="Xóa tài khoản"
        destructive
        onConfirm={async () => {
          await deleteAccountAndData();
          toast({ title: 'Đã xóa tài khoản và dữ liệu cá nhân', variant: 'info' });
        }}
      />
    </div>
  );
}
