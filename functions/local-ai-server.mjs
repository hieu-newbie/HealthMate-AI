import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadLocalSecretFile() {
  const candidates = [
    path.join(__dirname, '.secret.local'),
    path.join(__dirname, '.env.local'),
    path.join(__dirname, '.env')
  ];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      const value = line.slice(eq + 1).trim();
      if (!process.env[key] && value) {
        process.env[key] = value;
      }
    }
  }
}

loadLocalSecretFile();

const PORT = Number(process.env.AI_PROXY_PORT || 3005);
const MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';

const HEALTHMATE_SYSTEM_INSTRUCTION = `
Bạn là HealthMate AI — Trợ lý chăm sóc sức khỏe cá nhân bằng tiếng Việt, thân thiện, khoa học và cẩn trọng.

NGUYÊN TẮC BẮT BUỘC:
1. KHÔNG chẩn đoán bệnh, KHÔNG kê đơn thuốc, KHÔNG tự ý điều chỉnh liều lượng thuốc hay thuốc nhỏ mắt và KHÔNG thay thế bác sĩ hoặc chuyên gia y tế.
2. Nếu người dùng mô tả triệu chứng nghiêm trọng (đau ngực, khó thở, mờ mắt đột ngột, sốt cao kéo dài, chóng mặt nặng, dị ứng thuốc...), hãy khuyên đi khám cơ sở y tế ngay lập tức.
3. Chỉ phân tích đúng phần dữ liệu sức khỏe mà người dùng đã chủ động cấp quyền chia sẻ trong ngữ cảnh hiện tại; không suy diễn thông tin chưa được cung cấp.
4. Tập trung hỗ trợ: giải đáp kiến thức sức khỏe phổ thông, xây dựng thói quen uống nước/ngủ/vận động/nghỉ mắt 20-20-20, tóm tắt tiến trình, đề xuất lịch sinh hoạt lành mạnh, giải thích thống kê một cách dễ hiểu.
5. Trả lời bằng tiếng Việt rõ ràng, có cấu trúc gạch đầu dòng ngắn gọn, dễ đọc. Luôn giữ thái độ tôn trọng và khuyến khích tích cực.
`.trim();

function buildPrompt(message, sharedCategories = [], consentedSummary = {}) {
  if (!Array.isArray(sharedCategories) || sharedCategories.length === 0) {
    return message;
  }
  if (!consentedSummary || Object.keys(consentedSummary).length === 0) {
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

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/api/ai/health') {
    return sendJson(res, 200, {
      ok: true,
      configured: Boolean(process.env.GEMINI_API_KEY),
      model: MODEL
    });
  }

  if (req.method === 'POST' && req.url === '/api/ai/chat') {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return sendJson(res, 503, {
        error: 'GEMINI_API_KEY chưa được cấu hình ở Backend (functions/.secret.local).'
      });
    }

    let bodyRaw = '';
    for await (const chunk of req) {
      bodyRaw += chunk;
      if (bodyRaw.length > 64 * 1024) {
        return sendJson(res, 413, { error: 'Yêu cầu quá lớn.' });
      }
    }

    let payload;
    try {
      payload = JSON.parse(bodyRaw);
    } catch {
      return sendJson(res, 400, { error: 'Dữ liệu JSON không hợp lệ.' });
    }

    const message = typeof payload?.message === 'string' ? payload.message.trim() : '';
    if (!message || message.length > 2000) {
      return sendJson(res, 400, { error: 'Tin nhắn phải từ 1 đến 2000 ký tự.' });
    }

    const sharedCategories = Array.isArray(payload?.sharedCategories)
      ? payload.sharedCategories.slice(0, 6)
      : [];
    const consentedSummary =
      payload?.consentedSummary && typeof payload.consentedSummary === 'object'
        ? payload.consentedSummary
        : {};
    const previousInteractionId =
      typeof payload?.previousInteractionId === 'string'
        ? payload.previousInteractionId
        : undefined;

    try {
      const client = new GoogleGenAI({ apiKey });
      const promptInput = buildPrompt(message, sharedCategories, consentedSummary);

      const interaction = await client.interactions.create({
        model: MODEL,
        input: promptInput,
        system_instruction: HEALTHMATE_SYSTEM_INSTRUCTION,
        ...(previousInteractionId ? { previous_interaction_id: previousInteractionId } : {})
      });

      const reply =
        interaction.output_text?.trim() ||
        'Xin lỗi, trợ lý chưa thể tạo phản hồi lúc này. Vui lòng thử lại.';

      return sendJson(res, 200, {
        reply,
        interactionId: interaction.id,
        model: MODEL
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Lỗi không xác định';
      // Không log nội dung sức khỏe hay API key
      console.error('[HealthMate Local AI Proxy] Request failed:', errMsg.slice(0, 180));
      return sendJson(res, 502, {
        error: `Không thể kết nối Gemini API (${errMsg.slice(0, 160)})`
      });
    }
  }

  return sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(
    `[HealthMate AI] Local Gemini Backend Proxy running at http://127.0.0.1:${PORT} (model=${MODEL}, keyConfigured=${Boolean(process.env.GEMINI_API_KEY)})`
  );
});
