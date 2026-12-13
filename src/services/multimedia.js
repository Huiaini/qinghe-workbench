import { MM_KINDS, MM_PRESETS, mmDefault, mmPreset, mmFollow } from '../config/multimedia.js';
import { S } from '../stores/session.js';
import { presetOf, aiErrHint } from './assistant.js';
import { ASSET } from './assets.js';
import { clamp } from '../utils/common.js';
function mmHost(u) {
  var m = String(u || '')
    .replace(/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/(?=https?:)/, '')
    .match(/^https?:\/\/([^\/]+)/);
  return m ? m[1] : '';
}
/* 真的是本机的服务（Ollama 之类，不用 Key）；地址前面那一段本地中转不算 */
function mmLocal(u) {
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(mmHost(u));
}
/* 「AI 设置」里的那一个 API 是哪一家的：看接口地址（没填地址就看选的服务商）。它决定除了推理，这个 Key 还能调什么 */
var MM_FAMS = [
  ['silicon', '硅基流动'],
  ['zhipu', '智谱'],
  ['ark', '豆包·火山方舟'],
  ['openai', 'OpenAI'],
];
/* 这几类模型在课件里是干什么用的：老师看的是用途，不是模型的种类 */
var MM_USE = { img: '配图', tts: '配音', asr: '跟读打分', video: '短视频' };
function mmFamily(a) {
  a = a || S.settings.ai;
  var h = mmHost(a.base);
  if (!h) return { doubao: 'ark', glm: 'zhipu', silicon: 'silicon', openai: 'openai' }[a.provider] || 'other';
  return /volces\.com|volcengine/.test(h)
    ? 'ark'
    : /bigmodel\.cn/.test(h)
      ? 'zhipu'
      : /siliconflow/.test(h)
        ? 'silicon'
        : /(^|\.)openai\.com$/.test(h)
          ? 'openai'
          : /minimax/.test(h)
            ? 'minimax'
            : 'other';
}
/* 一个 Key 能调哪几类：给设置页的提示用，如「硅基流动（配图、配音、跟读打分）」 */
function mmFamKinds(fam) {
  return MM_KINDS.filter(function (k) {
    return mmFollow(k[0], fam);
  }).map(function (k) {
    return MM_USE[k[0]];
  });
}

var MM = {
  /* 存着的那一份 */
  cfg: function (kind) {
    return S.settings.mm[kind];
  },
  /* 实际生效的那一份。跟着「AI 设置」走的时候：地址、Key 用它的，模型用这一家默认的（在「分别配置」里填了模型名就用填的） */
  eff: function (kind) {
    var c = S.settings.mm[kind] || {};
    if (c.provider !== 'main') return c;
    var a = S.settings.ai,
      fam = mmFamily(a),
      pr = mmFollow(kind, fam);
    return {
      provider: pr ? fam : 'custom',
      follow: true,
      fam: fam,
      base: a.base || '',
      key: a.key || '',
      model: c.model || (pr ? pr.model : ''),
      voice: c.voice || (pr && pr.voice) || '',
      voiceEn: c.voiceEn || (pr && pr.voiceEn) || '',
      dur: c.dur,
    };
  },
  /* 没单独填 Key、又和推理模型是同一家：就用推理模型的 Key */
  key: function (kind) {
    var c = MM.eff(kind),
      a = S.settings.ai;
    return c.key || (c.base && mmHost(c.base) === mmHost(a.base) ? a.key : '');
  },
  ready: function (kind) {
    var c = MM.eff(kind);
    return !!(c && c.provider !== 'browser' && c.base && c.model && (MM.key(kind) || mmLocal(c.base)));
  },
  label: function (kind) {
    var c = MM.eff(kind);
    if (c.follow)
      return MM.ready(kind)
        ? presetOf(S.settings.ai.provider).name.replace(/（.*）/, '') + ' · ' + c.model
        : kind === 'tts' || kind === 'asr'
          ? '浏览器自带'
          : '还没配置';
    return c.provider === 'browser'
      ? '浏览器自带'
      : mmPreset(kind, c.provider).name.replace(/（.*）/, '') + ' · ' + (c.model || '未填模型');
  },
  /* 这一类现在是什么状况，设置页和课件编辑器都用：{ ok, mode('main' 跟着 AI 设置 | 'own' 单独配的 | 'browser'), text, fb(用不了的时候怎么办) } */
  state: function (kind) {
    var c = S.settings.mm[kind] || {},
      e = MM.eff(kind),
      a = S.settings.ai,
      ok = MM.ready(kind);
    var fb = {
      img: '图片自己上传',
      tts: '放映时用浏览器自带的朗读',
      asr: '跟读用浏览器自带的识别',
      video: '视频自己上传',
    }[kind];
    if (c.provider === 'browser')
      return {
        ok: false,
        mode: 'browser',
        text: kind === 'tts' ? '用浏览器自带的朗读' : '用浏览器自带的识别',
        fb: '',
      };
    if (c.provider !== 'main')
      return {
        ok: ok,
        mode: 'own',
        text: ok
          ? '单独配的 · ' +
            mmPreset(kind, c.provider)
              .name.replace(/[（(].*$/, '')
              .replace(/ · .*$/, '') +
            ' · ' +
            c.model
          : '单独配的，还没填完',
        fb: ok ? '' : fb,
      };
    if (ok) return { ok: true, mode: 'main', text: '用上面这个 API · ' + e.model, fb: '' };
    if (!a.base || !(a.key || mmLocal(a.base)))
      return { ok: false, mode: 'main', text: '还没配置 API', fb: fb };
    return {
      ok: false,
      mode: 'main',
      relay: e.fam === 'other' && a.provider === 'custom',
      text:
        e.fam === 'other' && a.provider === 'custom'
          ? '还不知道用哪个模型：点「分别配置」填上模型名'
          : '上面这个 API 不支持',
      fb: fb,
    };
  },
  err: function (msg, extra) {
    var e = new Error(msg);
    e.isMM = true;
    if (extra)
      Object.keys(extra).forEach(function (k) {
        e[k] = extra[k];
      });
    return e;
  },
  /* 发请求：统一报错的说法 */
  call: function (kind, path, body, o) {
    o = o || {};
    var c = MM.eff(kind),
      key = MM.key(kind),
      hd = {};
    if (key) hd.Authorization = 'Bearer ' + key;
    var init = { method: o.method || 'POST', headers: hd, signal: o.signal };
    if (body instanceof FormData) init.body = body;
    else if (body) {
      hd['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    return fetch(String(c.base).replace(/\/+$/, '') + path, init).then(
      function (res) {
        if (!res.ok)
          return res.text().then(function (t) {
            var known = aiErrHint(t);
            if (known) throw MM.err(known, { status: res.status });
            var m = '';
            try {
              var j = JSON.parse(t);
              m = (j.error && (j.error.message || j.error)) || j.message || j.msg || '';
            } catch (e) {}
            throw MM.err(
              (res.status === 401 || res.status === 403
                ? 'Key 不对，或者这个 Key 没开通这个模型（' + res.status + '）'
                : res.status === 404
                  ? '地址或模型名不对（404）'
                  : res.status === 429
                    ? '请求太频繁或额度用完了（429）'
                    : '服务返回了错误（' + res.status + '）') +
                (m
                  ? '：' + String(typeof m === 'string' ? m : JSON.stringify(m)).slice(0, 240)
                  : t
                    ? '：' + t.slice(0, 200)
                    : ''),
              { status: res.status },
            );
          });
        return o.raw ? res : res.json();
      },
      function (e) {
        if (e && e.name === 'AbortError') throw MM.err('已停止', { abort: true });
        throw MM.err(
          '连不上这个服务。常见原因：① 地址填错或网络不通；② 这家服务不允许网页直接调用（跨域限制）——运行开源包里的 ai-proxy.js，再把接口地址写成 http://127.0.0.1:8787/ 加原来的地址。',
        );
      },
    );
  },
  /* 把生成好的图片、视频下载回来。有的服务给的下载链接不允许网页直接取（跨域）：正在用本地中转就走中转，否则把链接交给老师自己存 */
  fetchBlob: function (kind, url) {
    var c = MM.eff(kind),
      px = String(c.base || '').match(/^(https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/)(?=https?:)/);
    function get(u) {
      return fetch(u).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.blob();
      });
    }
    return get(url)
      .catch(function () {
        if (px) return get(px[1] + url);
        throw new Error('x');
      })
      .catch(function () {
        throw MM.err('生成好了，但浏览器取不回这个文件（服务商的下载地址不允许网页直接读取）。', {
          link: url,
        });
      });
  },
  /* 方舟按像素分档计价，261 万像素以内是最便宜的一档；图片存进课件前本来就会压到最长边 1920，没必要生成更大的 */
  SIZES: {
    ark: { '16:9': '1920x1080', '4:3': '1856x1392', '1:1': '1600x1600' },
    zhipu: { '16:9': '1344x768', '4:3': '1152x864', '1:1': '1024x1024' },
    other: { '16:9': '1280x720', '4:3': '1024x768', '1:1': '1024x1024' },
  },
  /* 文生图：o = { prompt, size('16:9' | '4:3' | '1:1'), signal }，返回素材 id */
  img: function (o) {
    var c = MM.eff('img'),
      fam =
        c.provider === 'ark' || /volces\.com/.test(c.base)
          ? 'ark'
          : c.provider === 'zhipu' || /bigmodel/.test(c.base)
            ? 'zhipu'
            : 'other',
      size = MM.SIZES[fam][o.size] || MM.SIZES[fam]['4:3'];
    var body = { model: c.model, prompt: o.prompt, size: size, n: 1 };
    if (fam === 'ark') {
      body.response_format = 'b64_json';
      body.watermark = false;
      delete body.n;
      if (/seedream-5/.test(c.model)) body.output_format = 'jpeg';
    } // 5 系列能直接出 JPEG：比 PNG 小七八倍，传回来快得多
    if (c.provider === 'silicon' || /siliconflow/.test(c.base)) {
      body.image_size = size;
      body.batch_size = 1;
    }
    if (c.provider === 'openai' && /gpt-image/.test(c.model))
      body.size = o.size === '1:1' ? '1024x1024' : '1536x1024';
    return MM.call('img', '/images/generations', body, { signal: o.signal })
      .then(function (j) {
        var d = (j.data && j.data[0]) || (j.images && j.images[0]) || {};
        if (d.b64_json) return mmB64Blob(d.b64_json, 'image/png');
        if (d.url) return MM.fetchBlob('img', d.url);
        throw MM.err('服务没有返回图片：' + JSON.stringify(j).slice(0, 200));
      })
      .then(function (blob) {
        return mmJpeg(blob, 1920, 0.88);
      })
      .then(function (blob) {
        return ASSET.put(blob, { kind: 'img', name: String(o.prompt).slice(0, 30), ai: 1 });
      });
  },
  voiceOf: function (lang, role) {
    var c = MM.eff('tts'),
      l = String(lang === 'en' && c.voiceEn ? c.voiceEn : c.voice || '')
        .split(/[,，\s]+/)
        .filter(Boolean);
    return l.length ? l[(role || 0) % l.length] : '';
  },
  /* 语音合成：o = { text, lang, role（第几个角色，换一个嗓音）, slow }，返回素材 id */
  tts: function (o) {
    var c = MM.eff('tts'),
      v = MM.voiceOf(o.lang, o.role),
      speed = o.slow ? 0.85 : 1,
      p;
    if (c.provider === 'minimax' || /minimax/.test(c.base)) {
      p = MM.call(
        'tts',
        '/t2a_v2',
        {
          model: c.model,
          text: o.text,
          stream: false,
          voice_setting: { voice_id: v || 'female-shaonv', speed: speed, vol: 1, pitch: 0 },
          audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 },
          language_boost: 'auto',
        },
        { signal: o.signal },
      ).then(function (j) {
        if (j.base_resp && j.base_resp.status_code)
          throw MM.err('MiniMax 返回了错误：' + (j.base_resp.status_msg || j.base_resp.status_code));
        var hex = j.data && j.data.audio;
        if (!hex) throw MM.err('服务没有返回音频');
        var u = new Uint8Array(hex.length / 2);
        for (var i = 0; i < u.length; i++) u[i] = parseInt(hex.substr(i * 2, 2), 16);
        return new Blob([u], { type: 'audio/mpeg' });
      });
    } else {
      if (v && (c.provider === 'silicon' || /siliconflow/.test(c.base)) && v.indexOf(':') < 0)
        v = c.model + ':' + v;
      p = MM.call(
        'tts',
        '/audio/speech',
        { model: c.model, input: o.text, voice: v || 'alloy', response_format: 'mp3', speed: speed },
        { signal: o.signal, raw: true },
      )
        .then(function (res) {
          return res.blob();
        })
        .then(function (b) {
          if (!b.size) throw MM.err('服务没有返回音频');
          return b.type && /audio/.test(b.type) ? b : new Blob([b], { type: 'audio/mpeg' });
        });
    }
    return p.then(function (blob) {
      return ASSET.put(blob, { kind: 'audio', name: String(o.text).slice(0, 30), ai: 1 });
    });
  },
  /* 语音识别：录音 → 文字 */
  asr: function (blob, lang) {
    var c = MM.eff('asr');
    return mmWav(blob)
      .catch(function () {
        return blob;
      })
      .then(function (wav) {
        var fd = new FormData();
        fd.append('file', wav, wav.type === 'audio/wav' ? 'speech.wav' : 'speech.webm');
        fd.append('model', c.model);
        if (c.provider === 'openai' || /openai/.test(c.base))
          fd.append('language', lang === 'en' ? 'en' : 'zh');
        return MM.call('asr', '/audio/transcriptions', fd);
      })
      .then(function (j) {
        return String(j.text || '')
          .replace(/<\|[^|]*\|>/g, '')
          .trim();
      });
  },
  /* 视频：o = { prompt, img（首帧的素材 id，可以没有）, dur, signal, on(状态文字) }，返回素材 id。要等几分钟 */
  video: function (o) {
    var c = MM.eff('video'),
      zhipu = c.provider === 'zhipu' || /bigmodel/.test(c.base),
      dur = clamp(Math.round(+o.dur || +c.dur || 5), 4, 15),
      on = o.on || function () {},
      res = o.res === '720p' || o.res === '480p' ? o.res : mmVideoRes();
    var first = o.img && ASSET.url(o.img) ? ASSET.dataURL(o.img) : Promise.resolve('');
    return first
      .then(function (frame) {
        var body;
        if (zhipu) {
          body = { model: c.model, prompt: o.prompt, with_audio: false, duration: dur > 7 ? 10 : 5 };
          if (frame) body.image_url = frame;
        } else {
          body = {
            model: c.model,
            content: [{ type: 'text', text: o.prompt }],
            ratio: frame ? 'adaptive' : '16:9',
            duration: dur,
            resolution: res,
            watermark: false,
            generate_audio: false,
          };
          if (frame) body.content.push({ type: 'image_url', image_url: { url: frame }, role: 'first_frame' });
        }
        on('正在提交…');
        return MM.call('video', zhipu ? '/videos/generations' : '/contents/generations/tasks', body, {
          signal: o.signal,
        });
      })
      .then(function (j) {
        var id = j.id || j.task_id || j.request_id;
        if (!id) throw MM.err('服务没有返回任务编号：' + JSON.stringify(j).slice(0, 200));
        var t0 = Date.now();
        return new Promise(function (res, rej) {
          (function poll() {
            if (o.signal && o.signal.aborted) return rej(MM.err('已停止', { abort: true }));
            if (Date.now() - t0 > 15 * 60000)
              return rej(MM.err('等了 15 分钟还没生成完，先停下了。任务编号：' + id));
            on('视频生成中，已经等了 ' + Math.round((Date.now() - t0) / 1000) + ' 秒（一般要 1–5 分钟）…');
            MM.call('video', (zhipu ? '/async-result/' : '/contents/generations/tasks/') + id, null, {
              method: 'GET',
              signal: o.signal,
            }).then(function (r) {
              var s = String(r.status || r.task_status || '').toLowerCase(),
                url =
                  (r.content && r.content.video_url) ||
                  (r.video_result && r.video_result[0] && r.video_result[0].url);
              if (s === 'succeeded' || s === 'success')
                return url ? res(url) : rej(MM.err('任务完成了，但没有拿到视频地址'));
              if (s === 'failed' || s === 'fail' || s === 'expired' || s === 'cancelled')
                return rej(MM.err('视频生成失败：' + ((r.error && (r.error.message || r.error.code)) || s)));
              setTimeout(poll, 5000);
            }, rej);
          })();
        });
      })
      .then(function (url) {
        on('正在取回视频…');
        return MM.fetchBlob('video', url);
      })
      .then(function (blob) {
        return ASSET.put(
          blob.type && /video/.test(blob.type) ? blob : new Blob([blob], { type: 'video/mp4' }),
          { kind: 'video', name: String(o.prompt).slice(0, 30), ai: 1 },
        );
      });
  },
};
/* 视频的清晰度：存在设置里，默认标清 */
function mmVideoRes() {
  var r = (S.settings.mm.video || {}).res;
  return r === '720p' ? '720p' : '480p';
}
/* 视频大约多少钱（元）：按火山方舟 2026 年 12 月的价格折算成每秒，只是让老师点「生成」之前心里有数，以控制台账单为准。认不出的模型返回 null */
var MM_VIDEO_PRICE = [
  [/seedance-2-5-flash/, 0.44, 0.99],
  [/seedance-2-5/, 0.67, 1.51],
  [/seedance-2-0-mini/, 0.23, 0.5],
  [/seedance-2-0-fast/, 0.37, 0.8],
  [/seedance-2-0/, 0.46, 0.99],
];
function mmVideoCost(res, sec) {
  var m = String(MM.eff('video').model || '');
  for (var i = 0; i < MM_VIDEO_PRICE.length; i++)
    if (MM_VIDEO_PRICE[i][0].test(m)) return MM_VIDEO_PRICE[i][res === '720p' ? 2 : 1] * sec;
  return null;
}
function mmB64Blob(b64, type) {
  if (Uint8Array.fromBase64) return new Blob([Uint8Array.fromBase64(b64)], { type });
  var bin = atob(b64),
    u = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type: type });
}
/* 图片压成 JPEG（最长边 maxSide）：AI 出的图一张几 MB，压一下省地方 */
function mmJpeg(blob, maxSide, q) {
  return new Promise(function (res) {
    var u = URL.createObjectURL(blob),
      im = new Image();
    im.onerror = function () {
      URL.revokeObjectURL(u);
      res(blob);
    };
    im.onload = function () {
      var k = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight)),
        c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k);
      c.height = Math.round(im.naturalHeight * k);
      var g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      try {
        c.toBlob(
          function (b) {
            res(b && b.size < blob.size ? b : blob);
          },
          'image/jpeg',
          q || 0.88,
        );
      } catch (e) {
        res(blob);
      }
    };
    im.src = u;
  });
}
/* 录音转成 16 kHz 单声道的 WAV：各家的语音识别都认 */
function mmWav(blob) {
  var AC = window.AudioContext || window.webkitAudioContext,
    OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!AC || !OAC) return Promise.reject(new Error('no'));
  return blob
    .arrayBuffer()
    .then(function (buf) {
      var ac = new AC();
      return new Promise(function (res, rej) {
        var pr = ac.decodeAudioData(
          buf,
          function (a) {
            try {
              ac.close();
            } catch (e) {}
            res(a);
          },
          function (e) {
            try {
              ac.close();
            } catch (e2) {}
            rej(e);
          },
        );
        if (pr && pr.catch) pr.catch(function () {});
      });
    })
    .then(function (a) {
      var off = new OAC(1, Math.max(1, Math.ceil(a.duration * 16000)), 16000),
        src = off.createBufferSource();
      src.buffer = a;
      src.connect(off.destination);
      src.start();
      return off.startRendering();
    })
    .then(function (r) {
      var d = r.getChannelData(0),
        n = d.length,
        v = new DataView(new ArrayBuffer(44 + n * 2));
      function w(o, s) {
        for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
      }
      w(0, 'RIFF');
      v.setUint32(4, 36 + n * 2, true);
      w(8, 'WAVEfmt ');
      v.setUint32(16, 16, true);
      v.setUint16(20, 1, true);
      v.setUint16(22, 1, true);
      v.setUint32(24, 16000, true);
      v.setUint32(28, 32000, true);
      v.setUint16(32, 2, true);
      v.setUint16(34, 16, true);
      w(36, 'data');
      v.setUint32(40, n * 2, true);
      for (var i = 0; i < n; i++) {
        var s = Math.max(-1, Math.min(1, d[i]));
        v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      }
      return new Blob([v], { type: 'audio/wav' });
    });
}

export {
  mmDefault,
  mmB64Blob,
  MM,
  mmJpeg,
  MM_FAMS,
  mmFollow,
  mmVideoCost,
  mmVideoRes,
  mmFamKinds,
  MM_KINDS,
  MM_USE,
  mmPreset,
  mmHost,
  MM_PRESETS,
};
