import * as React from 'react';
import {
  Bot,
  Send,
  Plus,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  Lock,
  MessageSquare
} from 'lucide-react';
import { useHealthData } from '@/contexts/HealthDataContext';
import { useToast } from '@/contexts/ToastContext';
import {
  buildConsentedHealthSummary,
  checkLocalAiBackendHealth,
  sendHealthAssistantMessage
} from '@/services/aiClient';
import { isFirebaseConfigured } from '@/lib/firebase';
import { formatVnDateTime } from '@/lib/timezone';
import type { AiShareCategory } from '@/types/health';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/dialog';

const CONSENT_OPTIONS: { id: AiShareCategory; label: string }[] = [
  { id: 'water', label: 'Uống nước (7 ngày)' },
  { id: 'eye_care', label: 'Chăm sóc mắt' },
  { id: 'medication', label: 'Tuân thủ thuốc' },
  { id: 'activity', label: 'Vận động' },
  { id: 'sleep', label: 'Giấc ngủ' },
  { id: 'journal', label: 'Nhật ký & tâm trạng' }
];

const QUICK_PROMPTS = [
  'Gợi ý lịch sinh hoạt uống nước và nghỉ mắt 20-20-20 cho dân văn phòng',
  'Tóm tắt tiến trình sức khỏe 7 ngày gần nhất theo dữ liệu tôi vừa cấp quyền',
  'Làm sao duy trì thói quen đi ngủ đúng giờ mà không bị gián đoạn?',
  'Giải thích ý nghĩa tỷ lệ hoàn thành thói quen và cách cải thiện bền vững'
];

/** Render Markdown đơn giản an toàn (in đậm **text**, danh sách * / -, xuống dòng) không dùng innerHTML */
function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessageContent({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`${keyPrefix}-ul`} className="my-1.5 list-disc space-y-1 pl-5">
        {listItems.map((item, i) => (
          <li key={i}>{renderInlineBold(item)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    const bulletMatch = trimmed.match(/^(?:[-*•]|\d+\.)\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      return;
    }
    flushList(`l-${idx}`);
    if (!trimmed) {
      blocks.push(<div key={`sp-${idx}`} className="h-1.5" />);
    } else if (trimmed.startsWith('### ')) {
      blocks.push(
        <p key={`h3-${idx}`} className="mt-2 font-bold">
          {renderInlineBold(trimmed.slice(4))}
        </p>
      );
    } else {
      blocks.push(
        <p key={`p-${idx}`} className="leading-relaxed">
          {renderInlineBold(rawLine)}
        </p>
      );
    }
  });
  flushList('end');

  return <div className="space-y-1">{blocks}</div>;
}

export function AssistantPage() {
  const {
    data,
    createAiConversation,
    updateAiConversation,
    deleteAiConversation,
    addAiMessage
  } = useHealthData();
  const { toast } = useToast();

  const [activeConvId, setActiveConvId] = React.useState<string | null>(
    data.aiConversations[0]?.id ?? null
  );
  const [selectedCategories, setSelectedCategories] = React.useState<AiShareCategory[]>([]);
  const [input, setInput] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [deleteConvId, setDeleteConvId] = React.useState<string | null>(null);
  const [aiBackendOnline, setAiBackendOnline] = React.useState<boolean>(isFirebaseConfigured);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    checkLocalAiBackendHealth().then((status) => {
      setAiBackendOnline(status.available);
    });
  }, []);

  React.useEffect(() => {
    if (!activeConvId && data.aiConversations.length > 0) {
      setActiveConvId(data.aiConversations[0].id);
    }
  }, [activeConvId, data.aiConversations]);

  const activeConversation = React.useMemo(
    () => data.aiConversations.find((c) => c.id === activeConvId) ?? null,
    [activeConvId, data.aiConversations]
  );

  const messages = React.useMemo(
    () => data.aiMessages.filter((m) => m.conversationId === activeConvId),
    [data.aiMessages, activeConvId]
  );

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const toggleConsent = (cat: AiShareCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((x) => x !== cat) : [...prev, cat]
    );
  };

  const handleNewConversation = async () => {
    const conv = await createAiConversation('Cuộc trò chuyện mới', selectedCategories);
    setActiveConvId(conv.id);
  };

  const handleSend = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    setSending(true);
    setInput('');
    let targetConvId = activeConversation?.id ?? null;
    try {
      let conv = activeConversation;
      if (!conv) {
        conv = await createAiConversation(content.slice(0, 48), selectedCategories);
        targetConvId = conv.id;
        setActiveConvId(conv.id);
      }

      await addAiMessage({
        conversationId: conv.id,
        role: 'user',
        content,
        sharedCategories: selectedCategories
      });

      const consentedSummary = buildConsentedHealthSummary(data, selectedCategories);
      const response = await sendHealthAssistantMessage({
        conversationId: conv.id,
        message: content,
        previousInteractionId: conv.lastInteractionId,
        sharedCategories: selectedCategories,
        consentedSummary
      });

      await addAiMessage({
        conversationId: conv.id,
        role: 'assistant',
        content: response.reply
      });

      if (response.interactionId) {
        await updateAiConversation(conv.id, {
          lastInteractionId: response.interactionId,
          sharedCategories: selectedCategories
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể kết nối Gemini AI.';
      toast({
        title: 'Chưa thể gọi Gemini AI',
        description: msg,
        variant: 'error'
      });
      if (targetConvId) {
        await addAiMessage({
          conversationId: targetConvId,
          role: 'assistant',
          content: `⚠️ ${msg}`
        });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4 hm-fade-in">
      {/* Medical Disclaimer & Privacy Guardrails */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/75 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <p className="leading-relaxed">
          <strong>Trợ lý tham khảo sức khỏe — Không thay thế bác sĩ:</strong> Gemini AI hỗ trợ kiến
          thức phổ thông, xây dựng thói quen và giải thích thống kê. Trợ lý{' '}
          <strong>không chẩn đoán bệnh, không kê đơn thuốc</strong> và{' '}
          <strong>không tự động đọc dữ liệu của bạn</strong> trừ các mục bạn chủ động tích chọn bên dưới.
        </p>
      </div>

      {!aiBackendOnline && (
        <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50/80 p-4 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-200">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
          <p className="leading-relaxed">
            <strong>Yêu cầu Backend để kích hoạt Gemini AI:</strong> Để bảo mật tuyệt đối API Key,
            Gemini API chỉ được gọi từ Backend (<code>functions/local-ai-server.mjs</code> ở cục bộ
            hoặc Cloud Function <code>healthAssistantChat</code> trên Firebase). Hãy chạy{' '}
            <code>npm run ai:server</code> hoặc cấu hình theo <code>DEPLOYMENT.md</code>.
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-4">
        {/* Conversation Sidebar */}
        <Card className="flex flex-col p-4 lg:col-span-1">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Hội thoại</h2>
            <Button size="sm" variant="outline" onClick={handleNewConversation}>
              <Plus className="h-3.5 w-3.5" />
              Mới
            </Button>
          </div>

          <div className="max-h-[460px] flex-1 space-y-1.5 overflow-y-auto">
            {data.aiConversations.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Bắt đầu đặt câu hỏi để tạo hội thoại đầu tiên.
              </p>
            ) : (
              data.aiConversations.map((conv) => (
                <div
                  key={conv.id}
                  onClick={() => setActiveConvId(conv.id)}
                  className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs transition-colors cursor-pointer ${
                    conv.id === activeConvId
                      ? 'bg-emerald-50 font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{conv.title}</span>
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteConvId(conv.id);
                    }}
                    className="rounded p-1 text-slate-400 opacity-0 transition-opacity hover:text-rose-600 group-hover:opacity-100 cursor-pointer"
                    aria-label="Xóa hội thoại"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Chat Main Area */}
        <Card className="flex min-h-[540px] flex-col overflow-hidden lg:col-span-3">
          {/* Opt-in Data Consent Bar */}
          <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Quyền chia sẻ dữ liệu cho câu hỏi này (Mặc định: Không chia sẻ)
              </span>
              <Badge variant={selectedCategories.length > 0 ? 'emerald' : 'slate'}>
                Đang chia sẻ: {selectedCategories.length}/6 nhóm
              </Badge>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CONSENT_OPTIONS.map((opt) => {
                const active = selectedCategories.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleConsent(opt.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-6 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-sky-600 text-white shadow-lg shadow-emerald-600/20">
                  <Bot className="h-7 w-7" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Trợ lý Sức khỏe Gemini AI
                </h3>
                <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                  Hỏi đáp sức khỏe phổ thông, tối ưu lịch sinh hoạt hoặc chọn nhóm dữ liệu phía
                  trên để AI tóm tắt tiến trình cho riêng bạn.
                </p>

                <div className="mt-5 grid w-full max-w-2xl gap-2 sm:grid-cols-2">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSend(q)}
                      className="flex items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-left text-xs text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300 cursor-pointer"
                    >
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{q}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white'
                        : 'border border-slate-200/80 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100'
                    }`}
                  >
                    {msg.role === 'assistant' ? (
                      <FormattedMessageContent content={msg.content} />
                    ) : (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    )}
                    <div
                      className={`mt-1.5 flex items-center justify-between gap-3 text-[10px] ${
                        msg.role === 'user' ? 'text-emerald-100' : 'text-slate-400'
                      }`}
                    >
                      <span>{formatVnDateTime(msg.createdAt)}</span>
                      {msg.sharedCategories && msg.sharedCategories.length > 0 && (
                        <span>Đã chia sẻ: {msg.sharedCategories.join(', ')}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800">
                  Gemini AI đang phân tích câu hỏi...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-slate-100 p-3.5 dark:border-slate-800"
          >
            <Input
              placeholder="Nhập câu hỏi về thói quen sống, giấc ngủ, uống nước hoặc tiến trình của bạn..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
            />
            <Button type="submit" disabled={sending || !input.trim()}>
              <Send className="h-4 w-4" />
              Gửi
            </Button>
          </form>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deleteConvId)}
        onOpenChange={(open) => !open && setDeleteConvId(null)}
        title="Xóa cuộc trò chuyện này?"
        description="Toàn bộ tin nhắn trong cuộc trò chuyện sẽ bị xóa vĩnh viễn."
        confirmLabel="Xóa hội thoại"
        destructive
        onConfirm={async () => {
          if (!deleteConvId) return;
          await deleteAiConversation(deleteConvId);
          if (activeConvId === deleteConvId) setActiveConvId(null);
          toast({ title: 'Đã xóa cuộc trò chuyện', variant: 'info' });
        }}
      />
    </div>
  );
}
