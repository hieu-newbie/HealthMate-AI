import * as React from 'react';
import {
  User,
  Download,
  Upload,
  Copy,
  FileJson,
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
import { Input, Label, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function SettingsPage() {
  const { user, mode, updateDisplayName, deleteAccountAndData } = useAuth();
  const {
    data,
    updateSettings,
    exportPersonalDataJson,
    importPersonalDataJson,
    clearAllHealthData
  } = useHealthData();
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
  const [importDialogOpen, setImportDialogOpen] = React.useState(false);
  const [jsonInput, setJsonInput] = React.useState('');
  const [importStrategy, setImportStrategy] = React.useState<'merge' | 'replace'>('merge');
  const [importing, setImporting] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);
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
      description: 'Mọi thay đổi đã được lưu vào thiết bị này.'
    });
  };

  const handleExportJson = async () => {
    const json = await exportPersonalDataJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `healthmate-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Đã tải xuống file sao lưu JSON' });
  };

  const handleCopyJsonCode = async () => {
    try {
      const json = await exportPersonalDataJson();
      await navigator.clipboard.writeText(json);
      toast({
        title: 'Đã sao chép mã JSON',
        description: 'Bạn có thể dán mã này vào mục "Nhập mã JSON" trên máy khác.'
      });
    } catch {
      toast({
        title: 'Không thể sao chép tự động',
        description: 'Hãy dùng nút "Tải file JSON" thay thế.',
        variant: 'error'
      });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setJsonInput(text);
      setImportDialogOpen(true);
    } catch {
      toast({ title: 'Không thể đọc file JSON đã chọn', variant: 'error' });
    }
  };

  const handleConfirmImportJson = async () => {
    if (!jsonInput.trim()) {
      toast({ title: 'Vui lòng dán mã JSON trước khi nhập', variant: 'error' });
      return;
    }
    setImporting(true);
    try {
      const { importedCount } = await importPersonalDataJson(jsonInput, importStrategy);
      setImportDialogOpen(false);
      setJsonInput('');
      toast({
        title: 'Nhập dữ liệu JSON thành công!',
        description: `Đã đồng bộ ${importedCount} bản ghi sức khỏe (${importStrategy === 'merge' ? 'Gộp thêm' : 'Thay thế toàn bộ'}).`
      });
    } catch (err) {
      toast({
        title: 'Không thể nhập dữ liệu JSON',
        description: err instanceof Error ? err.message : 'Định dạng JSON không hợp lệ.',
        variant: 'error'
      });
    } finally {
      setImporting(false);
    }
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-4.5 w-4.5 text-emerald-600" />
                  Hồ sơ thiết bị & Mục tiêu cá nhân
                </CardTitle>
                <CardDescription>
                  Mỗi máy có một hồ sơ riêng không cần đăng nhập · Múi giờ: Asia/Ho_Chi_Minh
                </CardDescription>
              </div>
              <Badge variant={mode === 'firebase' ? 'emerald' : 'sky'}>
                {mode === 'firebase' ? 'Cloud Sync (Firebase)' : 'Tài khoản trên máy này'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfileAndGoals} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="set-name">Tên hiển thị trên máy này</Label>
                  <Input
                    id="set-name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-id">Mã hồ sơ thiết bị</Label>
                  <Input id="set-id" value={user?.uid || ''} disabled />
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

      {/* Export / Import JSON Transfer */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileJson className="h-5 w-5 text-sky-600" />
            Xuất & Nhập dữ liệu qua mã JSON (Chuyển dữ liệu giữa các máy)
          </CardTitle>
          <CardDescription>
            Xuất toàn bộ dữ liệu trên máy này thành file hoặc mã JSON, sau đó nhập trực tiếp trên máy khác mà không cần tạo tài khoản đăng nhập.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2.5">
            <Button onClick={handleExportJson}>
              <Download className="h-4 w-4" />
              Tải file sao lưu (.json)
            </Button>
            <Button variant="sky" onClick={handleCopyJsonCode}>
              <Copy className="h-4 w-4" />
              Sao chép mã JSON
            </Button>
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-4 w-4" />
              Nhập từ file (.json)
            </Button>
            <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
              <FileJson className="h-4 w-4 text-emerald-600" />
              Dán mã JSON để nhập
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
              aria-label="Chọn file JSON sao lưu"
            />
          </div>
        </CardContent>
      </Card>

      {/* Privacy: Clear & Reset */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-emerald-600" />
            Quản lý dữ liệu trên thiết bị này
          </CardTitle>
          <CardDescription>
            Bạn toàn quyền xóa sạch nhật ký hoặc tạo lại hồ sơ mới hoàn toàn
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => setClearDialogOpen(true)}>
            <Trash2 className="h-4 w-4 text-amber-600" />
            Xóa toàn bộ nhật ký sức khỏe
          </Button>
          <Button variant="destructive" onClick={() => setDeleteAccDialogOpen(true)}>
            <Trash2 className="h-4 w-4" />
            Đặt lại hồ sơ thiết bị mới
          </Button>
        </CardContent>
      </Card>

      {/* Import JSON Modal */}
      <Dialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        title="Nhập dữ liệu từ mã JSON"
        description="Dán mã JSON đã xuất từ HealthMate AI ở máy khác để đồng bộ vào máy này."
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Chế độ nhập dữ liệu</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setImportStrategy('merge')}
                className={`rounded-xl border p-3 text-left text-xs transition-all cursor-pointer ${
                  importStrategy === 'merge'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <p className="font-bold">Gộp thêm (Khuyên dùng)</p>
                <p className="mt-0.5 opacity-80">Giữ dữ liệu máy hiện tại và bổ sung các mục mới.</p>
              </button>
              <button
                type="button"
                onClick={() => setImportStrategy('replace')}
                className={`rounded-xl border p-3 text-left text-xs transition-all cursor-pointer ${
                  importStrategy === 'replace'
                    ? 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <p className="font-bold">Thay thế toàn bộ</p>
                <p className="mt-0.5 opacity-80">Xóa dữ liệu cũ trên máy này và dùng đúng bản JSON.</p>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="import-json-textarea">Nội dung mã JSON</Label>
            <Textarea
              id="import-json-textarea"
              rows={8}
              placeholder='{"app": "HealthMate AI", "data": { ... }}'
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              className="font-mono text-xs"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={importing}
              onClick={() => setImportDialogOpen(false)}
            >
              Hủy
            </Button>
            <Button type="button" disabled={importing} onClick={handleConfirmImportJson}>
              <Upload className="h-4 w-4" />
              {importing ? 'Đang nhập...' : 'Xác nhận nhập JSON'}
            </Button>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={clearDialogOpen}
        onOpenChange={setClearDialogOpen}
        title="Xóa toàn bộ dữ liệu sức khỏe?"
        description="Mọi lịch sử uống nước, chăm sóc mắt, thuốc, vận động, giấc ngủ, nhật ký và hội thoại AI trên máy này sẽ bị xóa. Nên tải file JSON sao lưu trước."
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
        title="Đặt lại hồ sơ thiết bị mới?"
        description="Toàn bộ dữ liệu cũ sẽ bị xóa và máy này sẽ khởi tạo một hồ sơ trống mới hoàn toàn."
        confirmLabel="Đặt lại hồ sơ"
        destructive
        onConfirm={async () => {
          await deleteAccountAndData();
          toast({ title: 'Đã tạo mới hồ sơ trên thiết bị', variant: 'info' });
        }}
      />
    </div>
  );
}
