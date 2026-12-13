import { GoogleGenAI } from '@google/genai';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { logger } from 'firebase-functions';
import { z } from 'zod';

const geminiApiKey = defineSecret('GEMINI_API_KEY');

const requestSchema = z.object({
  conversationId: z.string().min(1).max(120),
  message: z.string().trim().min(1, 'Tin nhắn không được để trống').max(2000),
  previousInteractionId: z.string().max(200).optional(),
  sharedCategories: z
    .array(z.enum(['water', 'eye_care', 'medication', 'activity', 'sleep', 'journal']))
    .max(6)
    .default([]),
  consentedSummary: z.record(z.unknown()).default({})
});

export const HEALTHMATE_SYSTEM_INSTRUCTION = `
Bạn là HealthMate AI — Trợ lý chăm sóc sức khỏe cá nhân bằng tiếng Việt, thân thiện, khoa học và cẩn trọng.

NGUYÊN TẮC BẮT BUỘC:
1. KHÔNG chẩn đoán bệnh, KHÔNG kê đơn thuốc, KHÔNG tự ý điều chỉnh liều lượng thuốc hay thuốc nhỏ mắt và KHÔNG thay thế bác sĩ hoặc chuyên gia y tế.
2. Nếu người dùng mô tả triệu chứng nghiêm trọng (đau ngực, khó thở, mờ mắt đột ngột, sốt cao kéo dài, chóng mặt nặng, dị ứng thuốc...), hãy khuyên đi khám cơ sở y tế ngay lập tức.
3. Chỉ phân tích đúng phần dữ liệu sức khỏe mà người dùng đã chủ động cấp quyền chia sẻ trong ngữ cảnh hiện tại; không suy diễn thông tin chưa được cung cấp.
4. Tập trung hỗ trợ: giải đáp kiến thức sức khỏe phổ thông, xây dựng thói quen uống nước/ngủ/vận động/nghỉ mắt 20-20-20, tóm tắt tiến trình, đề xuất lịch sinh hoạt lành mạnh, giải thích thống kê một cách dễ hiểu.
5. Trả lời bằng tiếng Việt rõ ràng, có cấu trúc gạch đầu dòng ngắn gọn, dễ đọc. Luôn giữ thái độ tôn trọng và khuyến khích tích cực.
`.trim();

/**
 * Xây dựng prompt gửi tới Gemini chỉ chứa dữ liệu nằm trong các danh mục người dùng đã đồng ý.
 */
export function buildPromptWithConsentedContext(
  userMessage: string,
  sharedCategories: string[],
  consentedSummary: Record<string, unknown>
): string {
  if (sharedCategories.length === 0 || Object.keys(consentedSummary).length === 0) {
    return userMessage;
  }

  return [
    `[Dữ liệu sức khỏe người dùng đã chủ động cấp quyền chia sẻ cho lượt hỏi này (${sharedCategories.join(', ')}):]`,
    JSON.stringify(consentedSummary),
    '',
    '[Câu hỏi của người dùng:]',
    userMessage
  ].join('\n');
}

export const healthAssistantChat = onCall(
  {
    region: 'asia-southeast1',
    secrets: [geminiApiKey],
    memory: '256MiB',
    timeoutSeconds: 60
  },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', 'Bạn cần đăng nhập để sử dụng Trợ lý Gemini AI.');
    }

    const parsed = requestSchema.safeParse(request.data);
    if (!parsed.success) {
      throw new HttpsError(
        'invalid-argument',
        parsed.error.issues[0]?.message || 'Dữ liệu yêu cầu không hợp lệ.'
      );
    }

    const apiKey = geminiApiKey.value();
    if (!apiKey) {
      throw new HttpsError(
        'failed-precondition',
        'GEMINI_API_KEY chưa được cấu hình trên Firebase Secret Manager.'
      );
    }

    const { message, previousInteractionId, sharedCategories, consentedSummary } = parsed.data;
    const model = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';

    try {
      const client = new GoogleGenAI({ apiKey });
      const promptInput = buildPromptWithConsentedContext(
        message,
        sharedCategories,
        consentedSummary
      );

      const interaction = await client.interactions.create({
        model,
        input: promptInput,
        system_instruction: HEALTHMATE_SYSTEM_INSTRUCTION,
        ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {})
      });

      const reply =
        interaction.output_text?.trim() ||
        'Xin lỗi, trợ lý chưa thể tạo phản hồi lúc này. Vui lòng thử lại sau.';

      // Hạn chế tuyệt đối việc log nội dung nhạy cảm của người dùng
      logger.info('healthAssistantChat succeeded', {
        sharedCategoryCount: sharedCategories.length,
        model
      });

      return {
        reply,
        interactionId: interaction.id,
        model
      };
    } catch (err) {
      logger.error('healthAssistantChat error', {
        code: err instanceof Error ? err.name : 'unknown_error'
      });
      throw new HttpsError(
        'internal',
        'Không thể kết nối tới Gemini AI lúc này. Vui lòng thử lại sau ít phút.'
      );
    }
  }
);
