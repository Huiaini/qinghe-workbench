/* =========================================================
   多模型接口 · 图像、语音合成、语音识别、视频；课件素材库（IndexedDB）；笔顺数据
   推理模型还是用 page-ai.js 里的 AIC。这里的几种模型默认跟着「设置 → AI 设置」里的那一个 API 走（同一个地址、同一个 Key）；
   要给某一种模型另配一家，在「AI 设置 → 分别配置」里填
   ========================================================= */
/* 各家的默认写法。模型名更新得很快，都可以在设置里改 */
var MM_KINDS = [
  ['img', '图像模型', '给课件配图：古诗意境图、单词卡插图、情景漫画、结构示意图'],
  ['tts', '语音合成', '配音：古诗朗诵、单词发音、多角色对话'],
  ['asr', '语音识别', '跟读打分：把学生读的话转成文字，和原句比对'],
  ['video', '视频模型', '把一句关键诗句、一个场景做成几秒钟的短视频'],
];
var MM_PRESETS = {
  img: [
    {
      id: 'ark',
      name: '火山方舟 · 豆包 Seedream',
      base: 'https://ark.cn-beijing.volces.com/api/v3',
      model: 'doubao-seedream-5-5-261028',
      site: 'console.volcengine.com/ark',
      hint: '模型名填方舟控制台里的模型 ID（或推理接入点 ID），要先在控制台开通。按张计费，一张一两毛钱',
    },
    {
      id: 'zhipu',
      name: '智谱 · CogView / GLM-Image',
      base: 'https://open.bigmodel.cn/api/paas/v4',
      model: 'cogview-4-250304',
      site: 'open.bigmodel.cn',
      hint: 'cogview-3-flash 是免费模型',
    },
    {
      id: 'silicon',
      name: '硅基流动',
      base: 'https://api.siliconflow.cn/v1',
      model: 'Kwai-Kolors/Kolors',
      site: 'cloud.siliconflow.cn',
    },
    {
      id: 'openai',
      name: 'OpenAI',
      base: 'https://api.openai.com/v1',
      model: 'gpt-image-1',
      site: 'platform.openai.com',
    },
    { id: 'custom', name: '自定义（兼容 /images/generations 的接口）', base: '', model: '' },
  ],
  tts: [
    {
      id: 'browser',
      name: '浏览器自带的朗读（不用配置）',
      hint: '放映时由浏览器直接读，免费，音色取决于电脑系统。Edge 浏览器的自然语音效果最好。想要固定的好音色、导出的课件也带配音，再配下面的服务。',
    },
    {
      id: 'silicon',
      name: '硅基流动 · CosyVoice',
      base: 'https://api.siliconflow.cn/v1',
      model: 'FunAudioLLM/CosyVoice2-0.5B',
      voice: 'anna, benjamin, claire, david',
      site: 'cloud.siliconflow.cn',
      hint: '嗓音可选：alex、benjamin、charles、david（男），anna、bella、claire、diana（女）',
    },
    {
      id: 'minimax',
      name: 'MiniMax · Speech',
      base: 'https://api.minimax.cn/v1',
      model: 'speech-2.8-hd',
      voice: 'female-shaonv, male-qn-qingse, female-yujie, male-qn-jingying',
      voiceEn: 'English_Graceful_Lady',
      site: 'platform.minimax.cn',
      hint: '嗓音填 voice_id，可以在 MiniMax 控制台的音色列表里查',
    },
    {
      id: 'openai',
      name: 'OpenAI',
      base: 'https://api.openai.com/v1',
      model: 'gpt-4o-mini-tts',
      voice: 'alloy, echo, nova, onyx',
      site: 'platform.openai.com',
    },
    { id: 'custom', name: '自定义（兼容 /audio/speech 的接口）', base: '', model: '', voice: '' },
  ],
  asr: [
    {
      id: 'browser',
      name: '浏览器自带的语音识别（不用配置）',
      hint: '需要联网，Edge 浏览器最稳；有些浏览器、有些网络环境用不了。用不了的时候，课件会改成「录下来自己听」。',
    },
    {
      id: 'silicon',
      name: '硅基流动 · SenseVoice',
      base: 'https://api.siliconflow.cn/v1',
      model: 'FunAudioLLM/SenseVoiceSmall',
      site: 'cloud.siliconflow.cn',
    },
    {
      id: 'openai',
      name: 'OpenAI · Whisper',
      base: 'https://api.openai.com/v1',
      model: 'whisper-1',
      site: 'platform.openai.com',
    },
    { id: 'custom', name: '自定义（兼容 /audio/transcriptions 的接口）', base: '', model: '' },
  ],
  video: [
    {
      id: 'ark',
      name: '火山方舟 · 豆包 Seedance',
      base: 'https://ark.cn-beijing.volces.com/api/v3',
      model: 'doubao-seedance-2-5-260628',
      site: 'console.volcengine.com/ark',
      hint: '模型名填方舟控制台里的模型 ID，要先在控制台开通。生成一段一般要 1–5 分钟。按秒计费，不便宜：Seedance 2.5 标清一秒大约 0.7 元、高清 1.5 元；想省钱可以开通 doubao-seedance-2-0-mini-260615 填在这里',
    },
    {
      id: 'zhipu',
      name: '智谱 · CogVideoX',
      base: 'https://open.bigmodel.cn/api/paas/v4',
      model: 'cogvideox-3',
      site: 'open.bigmodel.cn',
      hint: 'cogvideox-flash 是免费模型',
    },
    { id: 'custom', name: '自定义（和方舟的视频接口写法一样的服务）', base: '', model: '' },
  ],
};
function mmPreset(kind, id) {
  var l = MM_PRESETS[kind];
  for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
  return l[l.length - 1];
}
/* provider 是 'main'：跟着「AI 设置」里的那一个 API 走。这是默认值，四种都是 */
function mmDefault() {
  return {
    img: { provider: 'main', base: '', key: '', model: '' },
    tts: { provider: 'main', base: '', key: '', model: '', voice: '', voiceEn: '' },
    asr: { provider: 'main', base: '', key: '', model: '' },
    video: { provider: 'main', base: '', key: '', model: '', dur: 5 },
  };
}
/* 这一家有没有这一类模型的现成写法：有就返回那一条预设（默认模型名、嗓音都在里面） */
function mmFollow(kind, fam) {
  var l = MM_PRESETS[kind];
  for (var i = 0; i < l.length; i++) if (l[i].id === fam) return l[i];
  return null;
}
export { MM_KINDS, MM_PRESETS, mmDefault, mmPreset, mmFollow };
