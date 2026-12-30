import Bowser from 'bowser';
import { get, set } from 'lodash';

export { default as shttp } from './shttp.js'
export { default as storage } from './storage.js'

export const browser = Bowser.getParser(window.navigator.userAgent);

export function formatDuration(n) {
  let time = '',
    h = 0,
    m = 0,
    s = 0;
  n = typeof n === 'number' ? Math.round(n) : 0;
  if (n > 3600) {
    h = Math.floor(n / 3600)
    if (h < 10) {
      h = '0' + h;
    }
    n = n % 3600;
  }
  m = Math.floor(n / 60);
  if (m < 10) {
    m = '0' + m;
  }
  s = n % 60;
  if (s < 10) {
    s = '0' + s;
  }
  if (h) {
    return `${h}:${m}:${s}`;
  } else {
    return `${m}:${s}`;
  }
}

// 人性化时间
export function readableTime(date) {
  const ts = Date.now();
  const duration = ts - date.getTime();
  let tips = '',
    suffix = duration > 0 ? '前' : '后';
  let year = 24 * 60 * 60 * 1000 * 365,
    month = 24 * 60 * 60 * 1000 * 30,
    day = 24 * 60 * 60 * 1000,
    hour = 60 * 60 * 1000,
    minute = 60 * 1000;
  if (duration >= year) {
    tips = Math.floor(duration / year) + '年';
  } else if (duration >= month) {
    tips = Math.floor(duration / month) + '月';
  } else if (duration >= day) {
    tips = Math.floor(duration / day) + '天';
  } else if (duration >= hour && duration < day) {
    tips = Math.floor(duration / hour) + '小时';
  } else if (duration > minute && duration < hour) {
    tips = Math.floor(duration / minute) + '分钟';
  } else {
    tips = '刚刚';
    suffix = '';
  }
  return tips + suffix;
}

export function isPWAorMobile() {
  const isChromeApp = window.matchMedia('(display-mode: standalone)').matches;
  const isIosApp = window.navigator.standalone === true;
  const platformType = browser.getPlatformType();
  return platformType === 'mobile' ||
    platformType === 'tablet' ||
    isChromeApp ||
    isIosApp
    ? true
    : false;
}

export function isPWA() {
  const isChromeApp = window.matchMedia('(display-mode: standalone)').matches;
  const isIosApp = window.navigator.standalone === true;
  return isChromeApp || isIosApp;
}

export function isLandscape() {
  return ['tablet', 'mobile', 'desktop'].includes(browser.getPlatformType()) && window.innerWidth > window.innerHeight
}

/**
 * 按组件节点 widget.mapping 把第三方接口的原始响应映射为内部统一结构。
 *
 * 语法：
 * - key 支持点路径，会自动拼成嵌套结构：'data.items' => { data: { items: ... } }
 * - 值为 `$` 开头的字符串时表示“取原始响应里的字段”，后面接 lodash 路径：
 *   `$data.resources` => get(raw, 'data.resources')；`$list.0.id` 亦可。
 *   仅当值恰好是 `$`（后面为空）时才表示整个原始响应体。
 * - 值不是 `$` 字符串时一律视为定值：{ code: 0 } => { code: 0 }
 * - 值本身是对象时递归映射（等价于用点路径展开的写法）
 *
 * 例（body 为数组，接口形如 { data: { resources: [...] } }）：
 *   { code: 0, 'data.items': '$data.resources' }
 *   => { code: 0, data: { items: [...] } }
 *
 * 例（接口形如 { resources: { items, size } }）：
 *   { code: 0, data: '$resources' }
 *   => { code: 0, data: { items, size } }
 *
 * @param {object} raw 第三方接口的原始响应
 * @param {object} mapping 组件节点的 widget.mapping
 * @returns {object} 映射后的结果；raw 或 mapping 为空时原样返回 raw，保证未配置映射的节点行为不变
 */
export function mapFields(raw, mapping) {
  if (!raw || !mapping || typeof mapping !== 'object' || Array.isArray(mapping)) {
    return raw;
  }
  const result = {};
  Object.entries(mapping).forEach(([key, rule]) => {
    let value;
    if (typeof rule === 'string' && rule.startsWith('$')) {
      // 仅 `$` 表示整个 body；`$a.b.c` 表示取原始响应里的字段
      value = rule === '$' ? raw : get(raw, rule.slice(1));
    } else if (rule && typeof rule === 'object' && !Array.isArray(rule)) {
      // 值本身是对象时递归映射
      value = mapFields(raw, rule);
    } else {
      // 其他一律视为定值
      value = rule;
    }
    // key 支持点路径：'data.items' => { data: { items: value } }
    set(result, key, value);
  });
  return result;
}

/**
 * 把媒体条目（字符串或 {path}/{url}/{src}）解析成完整 URL。
 * 绝对地址原样返回，相对地址拼 line。空值统一返回 ''。
 *
 * @param {any} raw
 * @param {string} [line] 媒体服务器前缀
 * @returns {string}
 */
export function mediaUrl(raw, line = '') {
  if (!raw) return '';
  const url = typeof raw === 'string' ? raw : (raw.path || raw.url || raw.src || '');
  if (!url) return '';
  return /^(https?:)?\/\//.test(url) ? url : line + url;
}

/**
 * 从 post / gallery 资源里解析出「图片在前、视频在后」的完整媒体地址。
 * images / videos 可能缺失、为 null、非数组，或元素是字符串，这里统一兜底。
 *
 * @param {any} resource
 * @param {string} [imageLine]
 * @param {string} [videoLine]
 * @returns {{ images: string[], videos: string[] }}
 */
export function splitPostMedia(resource = {}, imageLine = '', videoLine = '') {
  const src = value => (Array.isArray(value) ? value : []);
  return {
    images: src(resource && resource.images).map(v => mediaUrl(v, imageLine)).filter(Boolean),
    videos: src(resource && resource.videos).map(v => mediaUrl(v, videoLine)).filter(Boolean),
  };
}

/** 帖子媒体详情缓存（列表摘要接口不带 images/videos，补拉一次后复用） */
const postMediaCache = new Map();

/**
 * 列表摘要接口（如 search-by-query / user/history / user/collect）里的 posts 不带
 * images/videos，这里按 _id 补拉详情，把媒体回填到列表项上供推特卡片横滚展示。
 * 只对确实缺媒体的 post 发请求，非 post 原样返回；失败静默兜底，不阻塞列表渲染。
 *
 * @param {any[]} items
 * @param {(id: string) => Promise<any>} fetchDetail 通常是 id => apis.getResourceDetail(id)
 * @returns {Promise<any[]>}
 */
export async function enrichPostMedia(items, fetchDetail) {
  if (!Array.isArray(items) || !items.length) return items;
  const isPost = item => {
    const type = item && (item.res_type || item.resource_type || item.type);
    return type === 'posts' || type === 'post' || type === 11;
  };
  const need = items.filter(item =>
    isPost(item) && item && item._id &&
    !Array.isArray(item.images) && !Array.isArray(item.videos)
  );
  if (!need.length) return items;

  const filled = await Promise.all(need.map(async item => {
    const id = item._id;
    let media = postMediaCache.get(id);
    if (!media) {
      try {
        const resp = await fetchDetail(id);
        if (resp && resp.code === 0 && resp.data) {
          media = { images: resp.data.images, videos: resp.data.videos };
          if (postMediaCache.size >= 300) postMediaCache.delete(postMediaCache.keys().next().value);
          postMediaCache.set(id, media);
        }
      } catch (e) {
        // 详情拉取失败时保持原摘要，不阻塞列表
      }
    }
    return media ? { ...item, ...media } : item;
  }));

  const byId = new Map(filled.map(item => [item._id, item]));
  return items.map(item => (item && byId.has(item._id)) ? byId.get(item._id) : item);
}

/**
 * 去掉正文里的 HTML 标签并还原常见实体，供推特卡片纯文本截取使用。
 *
 * @param {any} html
 * @returns {string}
 */
export function htmlToText(html) {
  if (!html || typeof html !== 'string') return '';
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr)>/gi, '\n');
  const entities = {
    '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'",
  };
  const text = typeof DOMParser !== 'undefined'
    ? new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent || ''
    : withBreaks.replace(/<[^>]+>/g, '')
      .replace(/&(nbsp|amp|lt|gt|quot|#39);/gi, entity => entities[entity.toLowerCase()] || entity);
  return text.replace(/\n{2,}/g, '\n').trim();
}