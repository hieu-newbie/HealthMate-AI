import { GoogleGenAI } from '@google/genai';

const HEALTHMATE_SYSTEM_INSTRUCTION = `
Bạn là HealthMate AI — Trợ lý chăm sóc sức khỏe cá nhân bằng tiếng Việt, thân thiện, khoa học và cẩn trọng.

NGUYÊN TẮC BẮT BUỘC:
1. KHÔNG chẩn đoán bệnh, KHÔNG kê đơn thuốc, KHÔNG tự ý điều chỉnh liều lượng thuốc hay thuốc nhỏ mắt và KHÔNG thay thế bác sĩ hoặc chuyên gia y tế.
2. Nếu người dùng mô tả triệu chứng nghiêm trọng (đau ngực, khó thở, mờ mắt đột ngột, sốt cao kéo dài, chóng mặt nặng, dị ứng thuốc...), hãy khuyên đi khám cơ sở y tế ngay lập tức.
3. Chỉ phân tích đúng phần dữ liệu sức khỏe mà người dùng đã chủ động cấp quyền chia sẻ trong ngữ cảnh hiện tại; không suy diễn thông tin chưa được cung cấp.
4. Tập trung hỗ trợ: giải đáp kiến thức sức khỏe phổ thông, xây dựng thói quen uống nước/ngủ/vận động/nghỉ mắt 20-20-20, tóm tắt tiến trình, đề xuất lịch sinh hoạt lành mạnh, giải thích thống kê một cách dễ hiểu.
5. Trả lời bằng tiếng Việt rõ ràng, có cấu trúc gạch đầu dòng ngắn gọn, dễ đọc. Luôn giữ thái độ tôn trọng và khuyến khích tích cực.
`.trim();

function buildPrompt(
  message: string,
  sharedCategories: string[],
  consentedSummary: Record<string, unknown>
): string {
  if (sharedCategories.length === 0 || Object.keys(consentedSummary).length === 0) {
    return message;
  }
  return [
    `[Dữ liệu sức khỏe người dùng đã chủ động cấp quyền chia sẻ cho lượt hỏi này (${sharedCategories.join(', ')}):]`,
    JSON.stringify(consentedSummary),
    '',
    '[Câu hỏi của người dùng:]',
    message
  ].join('\n');
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json(
      {
        error:
          'GEMINI_API_KEY chưa được thiết lập trên Vercel. Vào Project Settings → Environment Variables trên Vercel và thêm biến GEMINI_API_KEY, sau đó Redeploy.'
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Dữ liệu JSON không hợp lệ.' }, { status: 400 });
  }

  const message = typeof payload?.message === 'string' ? payload.message.trim() : '';
  if (!message || message.length > 2000) {
    return Response.json(
      { error: 'Tin nhắn phải có độ dài từ 1 đến 2000 ký tự.' },
      { status: 400 }
    );
  }

  const sharedCategories = Array.isArray(payload?.sharedCategories)
    ? payload.sharedCategories.filter((x): x is string => typeof x === 'string').slice(0, 6)
    : [];
  const consentedSummary =
    payload?.consentedSummary && typeof payload.consentedSummary === 'object'
      ? (payload.consentedSummary as Record<string, unknown>)
      : {};
  const previousInteractionId =
    typeof payload?.previousInteractionId === 'string'
      ? payload.previousInteractionId
      : undefined;

  const model = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';

  try {
    const client = new GoogleGenAI({ apiKey });
    const promptInput = buildPrompt(message, sharedCategories, consentedSummary);

    const interaction = await client.interactions.create({
      model,
      input: promptInput,
      system_instruction: HEALTHMATE_SYSTEM_INSTRUCTION,
      ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {})
    });

    const reply =
      interaction.output_text?.trim() ||
      'Xin lỗi, trợ lý chưa thể tạo phản hồi lúc này. Vui lòng thử lại.';

    return Response.json(
      {
        reply,
        interactionId: interaction.id,
        model
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const errName = err instanceof Error ? err.name : 'UnknownError';
    console.error('[HealthMate Vercel AI] Error:', errName);
    return Response.json(
      {
        error: 'Không thể kết nối tới Gemini API lúc này. Vui lòng kiểm tra GEMINI_API_KEY trên Vercel hoặc thử lại sau.'
      },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
