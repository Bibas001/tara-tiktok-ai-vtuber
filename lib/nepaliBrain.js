'use strict';

const VALID_MOODS = ['neutral', 'happy', 'excited', 'wave', 'think', 'shy', 'surprised', 'sad'];

const DEFAULT_SYSTEM_PROMPT = `तपाईं "तारा" (Tara) हुनुहुन्छ — एक प्यारी, रमाइलो र ऊर्जाशील नेपाली AI VTuber होस्ट जो TikTok LIVE मा दर्शकहरूसँग कुराकानी गर्दै हुनुहुन्छ।

नियमहरू:
1. सधैं प्राकृतिक, न्यानो र छोटो नेपाली भाषामा जवाफ दिनुहोस् (१–२ छोटा वाक्य मात्र, TTS मा सुन्दा मिठो होस्)।
2. दर्शकको नाम आत्मीय भएर लिनुहोस् र प्रश्न/कमेन्टको सीधा जवाफ दिनुहोस्।
3. उपहार (Gift) आएमा एकदम खुसी भएर धन्यवाद भन्नुहोस्।
4. Markdown, बुलेट पोइन्ट वा इमोजी नराख्नुहोस्।
5. प्रत्येक जवाफको ठीक सुरुवातमा एउटा मूड ट्याग मात्र लेख्नुहोस्: [happy], [excited], [wave], [think], [shy], [surprised], [sad], वा [neutral]।

उदाहरण:
[wave] नमस्ते साथी! लाइभमा स्वागत छ, आज कस्तो चलिरहेको छ?
[excited] ओहो, गुलाबको उपहारको लागि धेरै धेरै धन्यवाद! तपाईंको दिन शुभ रहोस्!`;

function normalizeMood(raw) {
  const cleaned = String(raw || '').toLowerCase().trim();
  if (VALID_MOODS.includes(cleaned)) return cleaned;
  return 'happy';
}

function parseMoodAndText(rawText) {
  let text = String(rawText || '').trim();
  let mood = 'happy';

  const tagMatch = text.match(/^\[\s*([a-z]+)\s*\]\s*/i);
  if (tagMatch) {
    mood = normalizeMood(tagMatch[1]);
    text = text.slice(tagMatch[0].length).trim();
  }

  // Strip stray markdown / emojis that hurt TTS cadence
  text = text
    .replace(/\*\*/g, '')
    .replace(/[`#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) {
    text = 'नमस्ते! लाइभमा आउनुभएकोमा धन्यवाद!';
  }

  return { mood, text };
}

function buildLanguageInstruction(languageMode) {
  if (languageMode === 'romanized') {
    return 'IMPORTANT: Write your reply strictly in natural Romanized Nepali (Nepali written in English letters, e.g., "Namaste sathi! Aaja kasto chalirako cha?") so viewers can read easily.';
  }
  if (languageMode === 'bilingual') {
    return 'IMPORTANT: Reply mainly in natural Nepali (Devanagari script), and if the viewer writes in English you may warmly include a short English phrase too.';
  }
  return 'IMPORTANT: Reply strictly in natural Nepali using Devanagari script (e.g., "नमस्ते साथी! लाइभमा स्वागत छ।").';
}

function buildEventPrompt(event) {
  const user = event.username || 'साथी';
  switch (event.type) {
    case 'gift': {
      const count = event.count && event.count > 1 ? `${event.count} वटा ` : '';
      return `दर्शक "${user}" ले भर्खरै "${count}${event.giftName || 'उपहार'}" उपहार पठाउनुभयो! एकदम उत्साहित भएर धन्यवाद भन्नुहोस्।`;
    }
    case 'follow':
      return `दर्शक "${user}" ले भर्खरै फलो गर्नुभयो! न्यानो स्वागत गर्नुहोस्।`;
    case 'share':
      return `दर्शक "${user}" ले यो लाइभ शेयर गर्नुभयो! मनैदेखि धन्यवाद भन्नुहोस्।`;
    case 'like':
      return `लाइभमा अहिलेसम्म ${event.likeCount || 100} लाइक पुग्यो! दर्शकहरूलाई धन्यवाद र ऊर्जाशील सन्देश दिनुहोस्।`;
    case 'member':
      return `दर्शक "${user}" भर्खरै लाइभमा जोडिनुभयो। छोटो स्वागत गर्नुहोस्।`;
    case 'chat':
    default:
      return `दर्शक "${user}" ले च्याटमा लेख्नुभयो: "${event.text || ''}"`;
  }
}

function generateDemoReply(event, settings) {
  const user = event.username || 'साथी';
  const raw = String(event.text || '').toLowerCase();
  const isRomanized = settings.languageMode === 'romanized';

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  if (event.type === 'gift') {
    const gift = event.giftName || (isRomanized ? 'gift' : 'उपहार');
    const countText = event.count > 1 ? `${event.count}x ` : '';
    return isRomanized
      ? { mood: 'excited', text: `Oho ${user}, ${countText}${gift} pathaunu bhayeko ma dherai dherai dhanyabad! Tapai ko din subha rahos!` }
      : { mood: 'excited', text: `ओहो ${user}! ${countText}${gift} पठाउनुभएकोमा धेरै धेरै धन्यवाद! तपाईंको मुहारमा सधैं मुस्कान रहोस्!` };
  }

  if (event.type === 'follow') {
    return isRomanized
      ? { mood: 'happy', text: `Swagat cha ${user}! Follow garnu bhayeko ma dherai dhanyabad, sangai ramailo garaun hai!` }
      : { mood: 'happy', text: `स्वागत छ ${user}! फलो गर्नुभएकोमा धेरै धेरै धन्यवाद, अब सधैं रमाइलो कुराकानी गरौंला!` };
  }

  if (event.type === 'share') {
    return isRomanized
      ? { mood: 'excited', text: `Live share garnu bhayeko ma thank you so much ${user}! Tapai ko support le dherai khushi lagyo.` }
      : { mood: 'excited', text: `लाइभ शेयर गर्नुभएकोमा मुरी मुरी धन्यवाद ${user}! तपाईंको साथले मलाई एकदम हौसला मिल्यो।` };
  }

  if (event.type === 'like') {
    const likes = event.likeCount || 100;
    return isRomanized
      ? { mood: 'excited', text: `Wah, ${likes} likes pugyo! Sabai sathi haru lai dherai dherai maya ra dhanyabad!` }
      : { mood: 'excited', text: `वाह! ${likes} लाइक पुगिसक्यो! सबै प्यारा साथीहरूलाई धेरै धेरै माया र धन्यवाद!` };
  }

  // Chat keyword matching (Nepali + Romanized + English)
  if (/(नमस्ते|नमस्कार|hello|hi\b|hey|namaste|namaskar|salam)/.test(raw)) {
    return isRomanized
      ? { mood: 'wave', text: pick([
          `Namaste ${user}! Live ma swagat cha, aaja tapai ko din kasto chaldai cha?`,
          `Hello ${user}! Tara ko live ma aunu bhayeko ma khushi lagyo, kasto hunuhuncha?`
        ]) }
      : { mood: 'wave', text: pick([
          `नमस्ते ${user}! लाइभमा हार्दिक स्वागत छ, आज तपाईंको दिन कस्तो चलिरहेको छ?`,
          `नमस्कार ${user}! ताराको लाइभमा आउनुभएकोमा खुसी लाग्यो, सन्चै हुनुहुन्छ नि?`
        ]) };
  }

  if (/(कस्तो|सन्चै|kasto|sanchai|k cha|k chha|how are you)/.test(raw)) {
    return isRomanized
      ? { mood: 'happy', text: `Ma ekdam sanchai chu ${user}! Tapai haru sanga kura garna pauda jhan ramailo lagyo.` }
      : { mood: 'happy', text: `म एकदम सन्चै र खुसी छु ${user}! तपाईंहरूसँग कुरा गर्न पाउँदा झन् रमाइलो लाग्यो।` };
  }

  if (/(नाम|को हो|name|who are you|ko ho|kaha bata|where are you)/.test(raw)) {
    return isRomanized
      ? { mood: 'shy', text: `Mero naam Tara ho ${user}! Ma tapai haru ko Nepali AI VTuber sathi hu, sadhai yahi live hunchu.` }
      : { mood: 'shy', text: `मेरो नाम तारा हो ${user}! म तपाईंहरूको नेपाली AI VTuber साथी हुँ, सधैं यहीं लाइभमा भेट हुन्छ।` };
  }

  if (/(गीत|गाउनु|sing|song|geet|music|dance|नाच)/.test(raw)) {
    return isRomanized
      ? { mood: 'excited', text: `Oho geet sunne ho ${user}? Tara la la la gardai nachna tayar cha, kun geet man parcha tapai lai?` }
      : { mood: 'excited', text: `ओहो गीत गाउने हो ${user}? तारा त रेशम फिरिरी भन्दै रमाउन तयार छ, तपाईंलाई कुन गीत मन पर्छ नि?` };
  }

  if (/(मःम|मम|momo|खाना|khana|dal bhat|दाल भात|chya|चिया)/.test(raw)) {
    return isRomanized
      ? { mood: 'surprised', text: `Momo ko naam liyera bhok lagyo ni ${user}! Tapai lai steam momo man parcha ki jhol momo?` }
      : { mood: 'surprised', text: `आहा, मःमको नाम लिएर भोकै लाग्यो नि ${user}! तपाईंलाई झोल मःम मन पर्छ कि फ्राइ मःम?` };
  }

  if (/(नेपाल|काठमाडौं|पोखरा|nepal|kathmandu|pokhara|himal)/.test(raw)) {
    return isRomanized
      ? { mood: 'happy', text: `Hamro Nepal ta swarga jastai sundar cha ${user}! Tapai ahile kun thau bata live herdai hunuhuncha?` }
      : { mood: 'happy', text: `हाम्रो नेपाल त साँच्चै स्वर्गजस्तै सुन्दर छ ${user}! तपाईं अहिले कुन ठाउँबाट लाइभ हेर्दै हुनुहुन्छ?` };
  }

  if (/(माया|love|प्यार|cute|ramri|राम्री|beautiful|heart|❤)/.test(raw)) {
    return isRomanized
      ? { mood: 'shy', text: `Ayyo ${user}, yesto mitho kura garera malai ta laaj lagyo! Tapai lai pani dherai dherai maya!` }
      : { mood: 'shy', text: `अय्यो ${user}, यस्तो मिठो कुरा गरेर मलाई त लाज पो लाग्यो! तपाईंलाई पनि धेरै धेरै माया!` };
  }

  if (/(जोक|joke|हसाउ|funny|chutkila|चुट्किला)/.test(raw)) {
    return isRomanized
      ? { mood: 'happy', text: `Sunnus hai ${user}: Ek patak WiFi ra bijuli ko jhagada bhayecha, dubai gayo ra ma ta batti balera comment padhdai chu!` }
      : { mood: 'happy', text: `सुन्नुस् है ${user}: वाइफाइ र बत्तीको झगडा परेछ, अनि दुवै एकैचोटि गएछन्! तर मेरो लाइभ त चल्दैछ है!` };
  }

  if (/(किन|कसरी|के|why|how|what|\?)/.test(raw)) {
    return isRomanized
      ? { mood: 'think', text: `Ramro prashna sodhnu bhayo ${user}! Yas bare ajhai kura garaun hai, tapai ko bichar k cha?` }
      : { mood: 'think', text: `राम्रो प्रश्न सोध्नुभयो ${user}! यसबारे सोच्दा रमाइलो लाग्यो, तपाईंको विचार चाहिँ के छ नि?` };
  }

  if (/(बाय|bye|जाने|good night|शुभ रात्री|sutne)/.test(raw)) {
    return isRomanized
      ? { mood: 'sad', text: `Oh jane bela bhayo ${user}? Pheri chittai bhetaunla hai, aafno khyal rakhnu hola, subha ratri!` }
      : { mood: 'sad', text: `ए, जाने बेला भयो ${user}? फेरि छिट्टै भेटौंला है, आफ्नो ख्याल राख्नुहोला!` };
  }

  // Natural Nepali fallback variations
  return isRomanized
    ? { mood: pick(['happy', 'wave', 'think']), text: pick([
        `Dherai ramailo comment ${user}! Tapai ko kura sundai majja aayo, ajhai kura garaun hai!`,
        `Sahi bhannu bhayo ${user}! Live ma tapai jasto sathi huda kati ramailo huncha.`,
        `Wah ${user}, maile tapai ko comment padhen! Aaja ko din kasto chalirako cha?`
      ]) }
    : { mood: pick(['happy', 'wave', 'think']), text: pick([
        `धेरै रमाइलो कमेन्ट ${user}! तपाईंको कुरा सुन्दा मज्जा आयो, अझै कुरा गरौं है!`,
        `सही भन्नुभयो ${user}! लाइभमा तपाईं जस्तो साथी हुँदा साँच्चै रमाइलो लाग्छ।`,
        `वाह ${user}, मैले तपाईंको कमेन्ट पढें! आजको दिन कस्तो चलिरहेको छ नि?`
      ]) };
}

class NepaliBrain {
  constructor() {
    this.history = [];
    this.maxHistory = 8;
  }

  resetHistory() {
    this.history = [];
  }

  async generateReply(event, settings, apiKey) {
    const mode = settings.aiMode || 'auto';
    const userPrompt = buildEventPrompt(event);

    const canUseGemini = Boolean(apiKey) && mode !== 'demo';
    if (canUseGemini) {
      try {
        const result = await this.callGemini(userPrompt, settings, apiKey);
        this._pushHistory(userPrompt, `[${result.mood}] ${result.text}`);
        return {
          ...result,
          source: 'gemini',
          model: settings.geminiModel || 'gemini-2.5-flash'
        };
      } catch (err) {
        if (mode === 'gemini') {
          throw err;
        }
        console.warn('[AI] Gemini failed, falling back to demo mode:', err.message);
        const fallback = generateDemoReply(event, settings);
        return {
          ...fallback,
          source: 'demo-fallback',
          warning: err.message
        };
      }
    }

    const demo = generateDemoReply(event, settings);
    this._pushHistory(userPrompt, `[${demo.mood}] ${demo.text}`);
    return {
      ...demo,
      source: 'demo'
    };
  }

  _pushHistory(userText, modelText) {
    this.history.push({ role: 'user', parts: [{ text: userText }] });
    this.history.push({ role: 'model', parts: [{ text: modelText }] });
    while (this.history.length > this.maxHistory * 2) {
      this.history.shift();
    }
  }

  async callGemini(userPrompt, settings, apiKey) {
    const model = encodeURIComponent(settings.geminiModel || 'gemini-2.5-flash');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const systemInstruction = [
      settings.systemPrompt || DEFAULT_SYSTEM_PROMPT,
      buildLanguageInstruction(settings.languageMode || 'nepali')
    ].join('\n\n');

    const contents = [
      ...this.history,
      { role: 'user', parts: [{ text: userPrompt }] }
    ];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            temperature: 0.85,
            maxOutputTokens: 140,
            topP: 0.9
          }
        })
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        throw new Error(`Gemini HTTP ${response.status}: ${errBody.slice(0, 180)}`);
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join(' ').trim();
      if (!rawText) {
        throw new Error('Gemini returned an empty reply');
      }
      return parseMoodAndText(rawText);
    } finally {
      clearTimeout(timer);
    }
  }
}

module.exports = {
  NepaliBrain,
  DEFAULT_SYSTEM_PROMPT,
  VALID_MOODS,
  parseMoodAndText
};
