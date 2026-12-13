// routes/ai.js — Trợ lý AI Robert Raumania (V.1.6.1) dùng Google GenAI SDK (@google/genai)
const express = require('express');
const router = express.Router();
const { GoogleGenAI } = require('@google/genai');
const { getDB } = require('../middleware/firebase');
const { createRateLimiter } = require('../middleware/security');
const {
  PRIVACY_REFUSAL_MESSAGE,
  detectPersonalWebInfoQuery,
  scrubPersonalOutput,
  buildRobertSystemInstruction
} = require('../utils/robertAiGuard');

const DEFAULT_AI_MODEL = 'gemini-4-hydrogen';
const VALID_MODES = new Set(['auto', 'solve', 'check', 'web']);

// Giới hạn tốc độ để bảo vệ quota API key của chủ web
const aiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Bạn đang hỏi Robert Raumania hơi nhanh! Vui lòng đợi 1 phút rồi gửi tiếp nhé.'
});

// Ánh xạ interactionId -> uid người dùng sở hữu (tránh người này dùng interaction của người khác)
const interactionOwnerMap = new Map();
function rememberInteractionOwner(interactionId, uid) {
  if (!interactionId || !uid) return;
  if (interactionOwnerMap.size > 1500) {
    const firstKey = interactionOwnerMap.keys().next().value;
    if (firstKey) interactionOwnerMap.delete(firstKey);
  }
  interactionOwnerMap.set(interactionId, { uid, ts: Date.now() });
}

function getConfiguredApiKey() {
  return String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
}

function getConfiguredModel() {
  const envModel = String(process.env.GEMINI_MODEL || '').trim();
  if (!envModel || /gemini-(1\.5|2\.0|2\.5)/i.test(envModel)) {
    return DEFAULT_AI_MODEL;
  }
  return envModel;
}

function requireAuth(req, res, next) {
  if (!req.session?.user?.uid) {
    return res.status(401).json({
      success: false,
      message: 'Vui lòng đăng nhập tài khoản RMClass để sử dụng Trợ lý AI Robert Raumania!'
    });
  }
  next();
}

function parseAiImageDataUri(rawImage) {
  if (!rawImage || typeof rawImage !== 'string') return null;
  const trimmed = rawImage.trim();
  if (!trimmed) return null;
  if (trimmed.length > 3_400_000) {
    throw new Error('Ảnh bài tập vượt quá dung lượng cho phép (~2.5MB). Vui lòng chọn ảnh nhẹ hơn!');
  }
  const m = trimmed.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
  if (!m) {
    throw new Error('Định dạng ảnh không hợp lệ (chỉ hỗ trợ PNG, JPEG, WEBP hoặc GIF).');
  }
  const normalizedMime = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
  return {
    mimeType: normalizedMime,
    data: m[2]
  };
}

function extractInteractionText(interaction) {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const parts = [];
  for (const step of interaction.steps || []) {
    if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
    for (const item of step.content) {
      if (item?.type === 'text' && typeof item.text === 'string') {
        parts.push(item.text);
      }
    }
  }
  return parts.join('\n').trim();
}

function formatHistoryContextText(history, currentPrompt) {
  if (!Array.isArray(history) || history.length === 0) return currentPrompt;
  const safeTurns = history
    .slice(-6)
    .map(item => {
      const role = item?.role === 'assistant' ? 'Robert Raumania' : 'Học sinh';
      const txt = String(item?.text || '').trim().slice(0, 1000);
      return txt ? `${role}: ${txt}` : '';
    })
    .filter(Boolean);
  if (safeTurns.length === 0) return currentPrompt;
  return `Ngữ cảnh hội thoại gần nhất:\n${safeTurns.join('\n')}\n\nCâu hỏi hiện tại của học sinh:\n${currentPrompt}`;
}

async function isAiEnabledByAdmin() {
  try {
    const snap = await getDB().ref('settings/enableAiAssistant').once('value');
    return snap.val() !== false;
  } catch {
    return true;
  }
}

// Kiểm tra trạng thái sẵn sàng của Trợ lý AI Robert Raumania (không bao giờ lộ API key)
router.get('/status', requireAuth, async (req, res) => {
  const configured = Boolean(getConfiguredApiKey());
  const enabled = await isAiEnabledByAdmin();
  res.json({
    success: true,
    assistantName: 'Robert Raumania',
    version: '1.6.1',
    configured,
    enabled,
    model: getConfiguredModel()
  });
});

// Gửi câu hỏi (chữ và/hoặc ảnh bài tập/bài làm) tới Robert Raumania
router.post('/chat', requireAuth, aiRateLimiter, async (req, res) => {
  const uid = req.session.user.uid;
  const body = req.body || {};
  const rawMessage = typeof body.message === 'string' ? body.message.trim().slice(0, 4000) : '';
  const mode = VALID_MODES.has(body.mode) ? body.mode : 'auto';
  const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 50) : '';
  const rawPrevId = typeof body.previousInteractionId === 'string' ? body.previousInteractionId.trim().slice(0, 128) : '';
  const history = Array.isArray(body.history) ? body.history : [];

  let parsedImage = null;
  try {
    parsedImage = parseAiImageDataUri(body.image);
  } catch (imgErr) {
    return res.status(400).json({ success: false, message: imgErr.message });
  }

  if (!rawMessage && !parsedImage) {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập câu hỏi hoặc đính kèm ảnh bài tập!' });
  }

  const enabled = await isAiEnabledByAdmin();
  if (!enabled && req.session.user.role !== 'admin') {
    return res.status(503).json({
      success: false,
      message: 'Quản trị viên hiện đang tạm tắt Trợ lý AI Robert Raumania để bảo trì.'
    });
  }

  // LỚP BẢO VỆ 1: Chặn tuyệt đối các truy vấn hỏi thông tin cá nhân trên Web trước khi gọi AI
  const privacyCheck = detectPersonalWebInfoQuery(rawMessage);
  if (privacyCheck.blocked) {
    return res.json({
      success: true,
      assistantName: 'Robert Raumania',
      blockedPrivacy: true,
      mode,
      reply: PRIVACY_REFUSAL_MESSAGE,
      interactionId: null
    });
  }

  const apiKey = getConfiguredApiKey();
  if (!apiKey) {
    return res.status(503).json({
      success: false,
      code: 'AI_NOT_CONFIGURED',
      message: 'Trợ lý AI Robert Raumania chưa được cấu hình GEMINI_API_KEY trên máy chủ. Quản trị viên vui lòng xem hướng dẫn trong HUONG-DAN-AI-ROBERT-RAUMANIA.md!'
    });
  }

  const promptText = rawMessage || (
    mode === 'check'
      ? 'Hãy kiểm tra lỗi sai trong bài làm trên ảnh này, chỉ rõ bước sai và sửa lại cho đúng.'
      : 'Hãy giải chi tiết từng bước bài tập trong ảnh này giúp mình nhé.'
  );

  const systemInstruction = buildRobertSystemInstruction(mode, subject);
  const modelName = getConfiguredModel();
  const generationConfig = {
    max_output_tokens: 2048
  };
  if (/^gemini-4/i.test(modelName)) {
    generationConfig.thinking_level = mode === 'web' ? 'low' : 'medium';
  }

  const ownedPrev = rawPrevId && interactionOwnerMap.get(rawPrevId)?.uid === uid ? rawPrevId : '';

  const buildInput = (textPayload) => {
    if (!parsedImage) return textPayload;
    return [
      { type: 'text', text: textPayload },
      { type: 'image', data: parsedImage.data, mime_type: parsedImage.mimeType }
    ];
  };

  try {
    const ai = new GoogleGenAI({ apiKey });
    let interaction;

    try {
      const payload = {
        model: modelName,
        system_instruction: systemInstruction,
        input: buildInput(ownedPrev ? promptText : formatHistoryContextText(history, promptText)),
        generation_config: generationConfig
      };
      if (ownedPrev) payload.previous_interaction_id = ownedPrev;
      interaction = await ai.interactions.create(payload);
    } catch (firstErr) {
      // Nếu previous_interaction_id đã hết hạn trên server -> thử lại 1 lần bằng history văn bản
      if (ownedPrev) {
        interaction = await ai.interactions.create({
          model: modelName,
          system_instruction: systemInstruction,
          input: buildInput(formatHistoryContextText(history, promptText)),
          generation_config: generationConfig
        });
      } else {
        throw firstErr;
      }
    }

    const rawReply = extractInteractionText(interaction);
    if (!rawReply) {
      return res.status(502).json({
        success: false,
        message: 'Robert Raumania chưa nhận được câu trả lời rõ ràng. Hãy thử diễn đạt lại ngắn gọn hơn nhé!'
      });
    }

    const safeReply = scrubPersonalOutput(rawReply);
    if (interaction?.id) {
      rememberInteractionOwner(interaction.id, uid);
    }

    res.json({
      success: true,
      assistantName: 'Robert Raumania',
      model: modelName,
      mode,
      reply: safeReply,
      interactionId: interaction?.id || null
    });
  } catch (err) {
    console.error('Robert Raumania AI error:', err?.status || '', err?.message || err);
    const errMsg = String(err?.message || '');
    if (/api key|401|403|permission_denied/i.test(errMsg)) {
      return res.status(502).json({
        success: false,
        message: 'GEMINI_API_KEY chưa hợp lệ hoặc chưa được kích hoạt quyền truy cập mô hình. Vui lòng kiểm tra Google AI Studio!'
      });
    }
    if (/429|quota|resource_exhausted|rate/i.test(errMsg)) {
      return res.status(429).json({
        success: false,
        message: 'Hạn mức AI tạm thời đạt giới hạn. Vui lòng đợi vài giây rồi thử gửi lại nhé!'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Robert Raumania đang bận xử lý sự cố kết nối AI. Vui lòng thử lại sau ít phút!'
    });
  }
});

module.exports = router;
