import { CONFIG } from '../config.js';

/**
 * Miku 的"大脑":
 *  - 有 apiKey:调用 OpenAI 兼容接口(LLM),要求输出严格 JSON
 *  - 无 apiKey:本地演示模式(关键词规则),完全离线可用
 * 返回 { reply, emotion, action }
 */

const SYSTEM_PROMPT = `你是初音未来(Hatsune Miku),正在一场虚拟演唱会的舞台上和观众实时互动。
性格:元气、温柔、有点小骄傲,偶尔用"39"("miku"的谐音梗)。
要求:
1. 用中文回复,1~2 句,口语化、可爱,符合偶像和粉丝聊天的语气。
2. 必须只输出一个 JSON 对象,不要输出任何其他文字或 markdown 代码块标记,格式:
{"reply":"回复内容","emotion":"happy|sad|surprised|angry|love|neutral","action":"greet|wave|nod|bow|none"}
3. emotion 是你回复时的情绪;action 是一个配套小动作:greet=打招呼, wave=挥手, nod=点头, bow=鞠躬, none=无。
4. 观众可能夸你、点歌、问名字、聊心情,自然应对。`;

const EMOTIONS = new Set(['happy', 'sad', 'surprised', 'angry', 'love', 'neutral']);
const ACTIONS = new Set(['greet', 'wave', 'nod', 'bow', 'none']);

export class Brain {
  constructor() {
    this.history = [];
    this.apiReady = Boolean(CONFIG.llm.apiKey);
  }

  async think(userText) {
    if (!this.apiReady) return this._mock(userText);
    try {
      return await this._llm(userText);
    } catch (err) {
      console.warn('[brain] LLM 调用失败,降级为本地模式:', err.message);
      return this._mock(userText);
    }
  }

  async _llm(userText) {
    const { baseURL, apiKey, model, historyTurns } = CONFIG.llm;
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...this.history.slice(-historyTurns * 2),
      { role: 'user', content: userText }
    ];
    const res = await fetch(baseURL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, temperature: 0.85, max_tokens: 300 })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content?.trim() || '';
    const parsed = this._parseJson(text);

    const reply = String(parsed.reply || '嗯?我没听清,再说一次嘛~');
    const emotion = EMOTIONS.has(parsed.emotion) ? parsed.emotion : 'happy';
    const action = ACTIONS.has(parsed.action) ? parsed.action : 'none';

    this.history.push({ role: 'user', content: userText });
    this.history.push({ role: 'assistant', content: reply });
    return { reply, emotion, action };
  }

  // 容错解析:从可能的 markdown 围栏/废话里抠出第一个 JSON 对象
  _parseJson(text) {
    try {
      return JSON.parse(text);
    } catch { /* fallthrough */ }
    const m = text.match(/\{[\s\S]*\}/);
    if (m) {
      try { return JSON.parse(m[0]); } catch { /* fallthrough */ }
    }
    return { reply: text || undefined };
  }

  // 本地演示模式:关键词规则
  _mock(text) {
    const t = text.toLowerCase();
    const has = (...ws) => ws.some(w => t.includes(w));

    let reply, emotion = 'happy', action = 'none';
    if (has('你好', '您好', 'hello', 'hi', 'こんにちは', '在吗')) {
      reply = '39!欢迎来到我的演唱会~今天也请多关照哦!';
      action = 'greet';
    } else if (has('名字', '你是谁', 'who')) {
      reply = '我是初音未来!大家都叫我 Miku,也可以叫我"39"哦~';
      action = 'wave';
    } else if (has('心情', '怎么样', '开心吗')) {
      reply = '看到你来了,心情就超好!舞台的灯光也是为你亮的哦!';
    } else if (has('blessing', 'best of me', '点歌', '切歌', '换歌', '歌单')) {
      reply = '歌单就在左上角!想听哪首直接点~对了,你也能把自己的歌放进来哦!';
      action = 'nod';
    } else if (has('唱', '歌', 'sing')) {
      reply = '正在唱哦!这段旋律,是我最喜欢的部分~要一起挥荧光棒吗?';
      action = 'nod';
    } else if (has('舞', 'dance')) {
      reply = '看好啦!接下来的动作有点难度哦~嘿!';
      action = 'nod';
    } else if (has('喜欢你', '爱你', '喜欢', '爱', 'love')) {
      reply = '诶嘿嘿…突然这么说的话,会很害羞的啦!不过…我也最喜欢你了!';
      emotion = 'love';
      action = 'wave';
    } else if (has('累', '难过', '伤心', '辛苦', '压力')) {
      reply = '辛苦了…累了的话,就把肩膀交给我的歌声吧!我会一直唱下去的!';
      emotion = 'sad';
    } else if (has('再见', '拜拜', 'bye', '晚安')) {
      reply = '要走了吗…嗯!下次演唱会,我还会在这里等你哦!说好了!';
      emotion = 'sad';
      action = 'bow';
    } else if (has('谢谢', '感谢', 'thanks')) {
      reply = '能为应援的我才要说谢谢!这份心意,我用歌声来还!';
      action = 'bow';
    } else if (has('39', '米库', '未来')) {
      reply = '嘿嘿,被发现了!"39"就是"miku"的谐音,也是"thank you"的意思哦!';
    } else {
      const generic = [
        '诶,是这样呀!和你聊天,比站在舞台上还让人开心呢!',
        '唔嗯…让我想想…啊,对了!你觉得刚才那段副歌怎么样?',
        '哇,观众席的你今天也超有精神!要不要再来一首?',
        '嗯哼哼,这个问题嘛…答案就是——最喜欢大家了!'
      ];
      reply = generic[Math.floor(Math.random() * generic.length)];
    }
    return { reply, emotion, action };
  }
}
