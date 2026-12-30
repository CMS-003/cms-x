/**
 * 通用资源卡布局层。
 *
 * 这一层是「哑组件」：只吃已经提取好的字段（title / cover / meta / badges ...），
 * 不关心资源类型、也不关心数据从哪来。字段由各项目的 adaptor 负责提取，
 * 组装在 ./index.jsx 完成。
 *
 * 注意：**任何列表项都不展示 tag 标签，tag 只在详情页展示**，所以这里只有
 * 角标（Badges：独家 / 原创 / 直播中 / 广告 / 失效），没有 Tags。
 *
 * 所有布局的 props 约定见下方 CardProps。
 */

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageViewer } from 'antd-mobile';

/**
 * 布局统一入参。
 *
 * @typedef {Object} CardProps
 * @property {any}    [item]      原始资源对象，透传给 onClick 等场景使用
 * @property {string} [display]   容器意图（'card' / 'lprt' / 'half' / 'banner' 等）
 * @property {string} title       标题
 * @property {string} [brief]     简介
 * @property {string} [cover]     封面图
 * @property {string[]} [covers]  多图（三图布局用）
 * @property {Array<{type: string, src: string}>} [media] 图片/视频混排（媒体滚动布局用）
 * @property {string} [avatar]    头像（圆形）
 * @property {string} [meta]      次要信息（来源 / 时间 / 时长等）
 * @property {string[]} [badges]  角标文案（独家 / 原创 / 直播中 ...）
 * @property {React.ReactNode} [action] 右侧操作区（关注卡片里的关注按钮等）
 * @property {number|string} [progress] 进度，0~1 数字或百分比字符串
 * @property {Function} [onClick]
 * @property {Object} [style]
 */

import styled from 'styled-components';

const NO_COVER = '/images/poster/nocover.jpg';

/** 隐藏滚动条的水平媒体条（内联样式写不了 ::-webkit-scrollbar） */
const ScrollStrip = styled.div`
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  box-sizing: border-box;
  width: 100%;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  &::-webkit-scrollbar { display: none; }
`;

/** 布局名（各项目 adaptor 用它指定渲染形态） */
export const LAYOUT = {
  /** 左文右图 —— 列表小图 */
  LEFT_TEXT_RIGHT_IMAGE: 'leftTextRightImage',
  /** 上文下图 —— 列表大图 / 横向卡片 */
  COVER_TOP_TEXT_BOTTOM: 'coverTopTextBottom',
  /** 纯文字 —— 无图 */
  TEXT_ONLY: 'textOnly',
  /** 三图 */
  THREE_IMAGES: 'threeImages',
  /** 圆形头像在上、文字在下 —— 订阅号 */
  AVATAR_TOP_TEXT_BOTTOM: 'avatarTopTextBottom',
  /** banner 卡片：大图 + 覆盖文案 */
  BANNER: 'banner',
  /** 正文 + 图片/视频横向滚动 —— 动态 post */
  MEDIA_SCROLL: 'mediaScroll',
  /** 左圆形头像 + 中标题/描述 + 右操作区 —— 关注列表 */
  AVATAR_LEFT_TEXT_RIGHT_ACTION: 'avatarLeftTextRightAction',
  /** 推特形态 —— 头像 + 昵称 + 时间 + 正文 + 图片网格/视频 —— 动态 post */
  TWEET: 'tweet',
  DYNAMIC: 'dynamic'
};

const root = {
  display: 'flex',
  flex: 1,
  minWidth: 0,
  backgroundColor: '#fff',
  borderRadius: 6,
  overflow: 'hidden',
  boxSizing: 'border-box',
  cursor: 'pointer',
};

const titleStyle = {
  fontSize: 14,
  lineHeight: 1.35,
  color: '#222',
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: 2,
  overflow: 'hidden',
  wordBreak: 'break-word',
};

const briefStyle = {
  fontSize: 12,
  lineHeight: 1.4,
  color: '#666',
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: 2,
  overflow: 'hidden',
};

const metaStyle = {
  fontSize: 12,
  color: '#999',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

const rowStyle = { display: 'flex', alignItems: 'center', minWidth: 0 };

/** 媒体横向滚动条 */
const scrollRowStyle = {
  display: 'flex',
  flexWrap: 'nowrap',
  alignItems: 'flex-start',
  gap: 8,
  overflowX: 'auto',
  boxSizing: 'border-box',
  width: '100%',
};

const textColStyle = {
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  gap: 6,
  padding: 8,
};

/** 角标样式（tag 样式已移除：列表不展示 tag，tag 只在详情页展示） */
const badgeStyle = {
  fontSize: 10,
  lineHeight: '16px',
  padding: '0 4px',
  borderRadius: 2,
  backgroundColor: '#ffecea',
  color: '#e8543f',
  flexShrink: 0,
};

const coverBase = url => ({
  backgroundColor: '#f2f2f2',
  backgroundImage: `url(${url || NO_COVER})`,
  backgroundSize: 'cover',
  backgroundPosition: 'center center',
  backgroundRepeat: 'no-repeat',
  position: 'relative',
});

/** 固定尺寸封面（列表小图、卡片） */
const fixedCover = (url, width, height) => ({
  ...coverBase(url),
  width,
  height,
  flexShrink: 0,
});

/** 通栏封面（大图 / banner），按 16:9 撑开 */
const wideCover = url => ({
  ...coverBase(url),
  width: '100%',
  aspectRatio: '3 / 2',
});

const LongCover = url => ({
  ...coverBase(url),
  width: '100%',
  aspectRatio: '16 / 9',
});

const overlayStyle = {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: 0,
  padding: '24px 8px 8px',
  background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.68) 100%)',
};

function Badges({ badges }) {
  const list = (badges || []).filter(Boolean);
  if (!list.length) return null;
  return (
    <div style={{ ...rowStyle, flexWrap: 'wrap', gap: 4 }}>
      {list.map((text, i) => <span key={i} style={badgeStyle}>{text}</span>)}
    </div>
  );
}

function Progress({ value }) {
  if (value === null || value === undefined || value === '') return null;
  const width = typeof value === 'number'
    ? `${Math.min(Math.max(value, 0), 1) * 100}%`
    : value;
  return (
    <div style={{ height: 2, borderRadius: 1, backgroundColor: '#eee', overflow: 'hidden' }}>
      <div style={{ width, height: '100%', backgroundColor: '#3498db' }} />
    </div>
  );
}

/**
 * 左文右图 —— 列表小图形态。
 * @param {CardProps} props
 */
export function LeftTextRightImage({ title, cover, meta, badges, progress, onClick, style = {} }) {
  return (
    <div style={{ ...root, flexDirection: 'row', ...style }} onClick={onClick}>
      <div style={textColStyle}>
        <div style={titleStyle}>{title}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Badges badges={badges} />
          <Progress value={progress} />
          <div style={metaStyle}>{meta}</div>
        </div>
      </div>
      <div style={fixedCover(cover, 100, 70)} />
    </div>
  );
}

/**
 * 上文下图 —— 列表大图 / 横向卡片形态。
 * @param {CardProps} props
 */
export function CoverTopTextBottom({ title, cover, meta, badges, progress, onClick, style = {} }) {
  return (
    <div style={{ ...root, flexDirection: 'column', ...style }} onClick={onClick}>
      <div style={wideCover(cover)} />
      <div style={{ ...textColStyle, gap: 4 }}>
        <div style={titleStyle}>{title}</div>
        <Badges badges={badges} />
        {/* <Progress value={progress} />
        <div style={metaStyle}>{meta}</div> */}
      </div>
    </div>
  );
}

/**
 * 纯文字 —— 无图形态（含无封面的 ticker）。
 * @param {CardProps} props
 */
export function TextOnly({ title, brief, meta, badges, progress, onClick, style = {} }) {
  return (
    <div style={{ ...root, flexDirection: 'column', gap: 6, padding: 10, ...style }} onClick={onClick}>
      <div style={titleStyle}>{title}</div>
      {brief ? <div style={briefStyle}>{brief}</div> : null}
      <Badges badges={badges} />
      <Progress value={progress} />
      <div style={metaStyle}>{meta}</div>
    </div>
  );
}

/**
 * 三图形态。
 * @param {CardProps} props
 */
export function ThreeImages({ title, covers = [], meta, badges, onClick, style = {} }) {
  const list = (covers.length ? covers : [null, null, null]).slice(0, 3);
  return (
    <div style={{ ...root, flexDirection: 'column', gap: 8, padding: 10, ...style }} onClick={onClick}>
      <div style={titleStyle}>{title}</div>
      <div style={{ display: 'flex', gap: 4 }}>
        {list.map((url, i) => (
          <div key={i} style={{ ...coverBase(url), flex: 1, height: 72, borderRadius: 3 }} />
        ))}
      </div>
      <Badges badges={badges} />
      <div style={metaStyle}>{meta}</div>
    </div>
  );
}

/**
 * 圆形头像在上、文字在下 —— 订阅号形态。
 * @param {CardProps} props
 */
export function AvatarTopTextBottom({ avatar, title, brief, meta, badges, onClick, style = {} }) {
  return (
    <div
      style={{ ...root, flexDirection: 'column', alignItems: 'center', gap: 6, padding: '12px 10px', ...style }}
      onClick={onClick}
    >
      <div style={{ ...coverBase(avatar), width: 56, height: 56, borderRadius: '50%', flexShrink: 0 }} />
      <div style={{ ...titleStyle, WebkitLineClamp: 1, textAlign: 'center', width: '100%' }}>{title}</div>
      {brief ? <div style={{ ...metaStyle, textAlign: 'center', width: '100%' }}>{brief}</div> : null}
      <Badges badges={badges} />
      <div style={{ ...metaStyle, textAlign: 'center', width: '100%' }}>{meta}</div>
    </div>
  );
}

/**
 * banner 卡片：大图铺底 + 文案覆盖。
 * @param {CardProps} props
 */
export function Banner({ title, cover, meta, badges, onClick, style = {} }) {
  return (
    <div style={{ ...root, flexDirection: 'column', ...style }} onClick={onClick}>
      <div style={wideCover(cover)}>
        <div style={overlayStyle}>
          <Badges badges={badges} />
          <div style={{ ...titleStyle, color: '#fff', marginTop: 4 }}>{title}</div>
          <div style={{ ...metaStyle, color: 'rgba(255,255,255,0.85)', marginTop: 2 }}>{meta}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * 正文 + 图片/视频横向滚动 —— 动态（post）形态。
 * @param {CardProps} props
 */
export function MediaScroll({ title, brief, media = [], meta, badges, onClick, style = {} }) {
  return (
    <div style={{ ...root, flexDirection: 'column', gap: 8, padding: 10, ...style }} onClick={onClick}>
      {title ? <div style={titleStyle}>{title}</div> : null}
      {brief ? <div style={briefStyle}>{brief}</div> : null}
      {media.length ? (
        <div style={scrollRowStyle}>
          {media.map((m, i) => (m.type === 'video'
            ? <video
              key={i}
              src={m.src}
              preload="metadata"
              style={{ width: 120, height: 90, flexShrink: 0, borderRadius: 3, backgroundColor: '#000' }}
            />
            : <div key={i} style={{ ...coverBase(m.src), width: 120, height: 90, flexShrink: 0, borderRadius: 3 }} />
          ))}
        </div>
      ) : null}
      <Badges badges={badges} />
      {meta ? <div style={metaStyle}>{meta}</div> : null}
    </div>
  );
}

/**
 * 左圆形头像 + 中间（上标题 / 下描述）+ 右侧操作区 —— 关注列表形态。
 *
 * `action` 由适配器提供（如关注按钮），这一层只负责摆位置；
 * 操作区自己拦截点击，避免触发整行的跳转。
 *
 * @param {CardProps} props
 */
export function AvatarLeftTextRightAction({ avatar, title, brief, meta, action, onClick, style = {} }) {
  return (
    <div
      style={{ ...root, flexDirection: 'row', alignItems: 'center', gap: 10, padding: '10px 12px', ...style }}
      onClick={onClick}
    >
      <div style={{ ...coverBase(avatar), width: 44, height: 44, borderRadius: '50%', flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ ...titleStyle, WebkitLineClamp: 1 }}>{title}</div>
        {brief ? <div style={{ ...briefStyle, WebkitLineClamp: 1 }}>{brief}</div> : null}
        {meta ? <div style={metaStyle}>{meta}</div> : null}
      </div>
      {action ? <div style={{ flexShrink: 0 }}>{action}</div> : null}
    </div>
  );
}

export function Dynamic({ item, title, cover, brief, meta, onClick, style = {}, user }) {
  return (
    <div
      style={{ ...root, backgroundColor: '#efefef', flexDirection: 'column', alignItems: 'center', gap: 5, padding: 10, ...style, borderRadius: 0 }}
      onClick={onClick}
    >
      <div style={{ display: 'flex', 'flexDirection': 'row', width: '100%', alignItems: 'center' }}>
        <div style={{ ...coverBase(item?.user?.avatar), width: 30, height: 30, borderRadius: '50%', flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', paddingLeft: 10 }}>
          <div style={{ ...titleStyle, WebkitLineClamp: 1 }}>{item?.user?.name || 'None'}</div>
          {meta ? <div style={metaStyle}>{meta}</div> : null}
        </div>
      </div>
      <div style={LongCover(cover)} />
      <div style={{ ...textColStyle, gap: 4, padding: 0, width: '100%' }}>
        <div style={briefStyle}>{title}</div>
      </div>
    </div>
  );
}

/**
 * 推特形态 —— 动态 post 卡片。
 * 头部头像/昵称/时间，正文 3 行截断；图片在前、视频在后合并成一条水平滚动条（滚动条隐藏）。
 * 点图片或视频全屏预览（阻止冒泡，不跳详情）；点文字/昵称/空白进详情页。
 * 无媒体时不渲染媒体区，也不显示进度与互动栏。
 *
 * @param {CardProps} props
 */
export function Tweet({ avatar, title, brief, meta, media = [], onClick, style = {} }) {
  const list = Array.isArray(media) ? media : [];
  const images = list.filter(m => m && m.type === 'image' && m.src).map(m => m.src);
  const videos = list.filter(m => m && m.type === 'video' && m.src).map(m => m.src);
  const avatarStyle = avatar
    ? { ...coverBase(avatar), width: 32, height: 32, borderRadius: '50%', flexShrink: 0 }
    : { width: 32, height: 32, borderRadius: '50%', backgroundColor: '#e8e8e8', flexShrink: 0 };

  return (
    <div style={{ ...root, flexDirection: 'column', gap: 8, padding: '10px 12px', ...style }} onClick={onClick}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={avatarStyle} />
        <div style={{ ...titleStyle, WebkitLineClamp: 1, flex: 1, fontSize: 13, fontWeight: 500 }}>{title}</div>
        {meta ? <div style={{ ...metaStyle, flexShrink: 0, fontSize: 11 }}>{meta}</div> : null}
      </div>
      {brief ? (
        <div style={{
          fontSize: 14, lineHeight: 1.45, color: '#222',
          display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 3,
          overflow: 'hidden', wordBreak: 'break-word', whiteSpace: 'pre-wrap',
        }}>{brief}</div>
      ) : null}
      <MediaStrip
        images={images}
        videos={videos}
        controls={false}
        onPreview={images.length ? i => ImageViewer.Multi.show({
          images, defaultIndex: i, classNames: { mask: 'post-media-viewer-mask' },
        }) : null}
      />
    </div>
  );
}

/** 视频全屏预览层：点 × / 遮罩空白 / Esc 关闭，多条视频可前后切换 */
function VideoOverlay({ videos, index, onChange, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const navBtn = {
    padding: '6px 16px', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 4,
    background: '#000', color: '#fff', fontSize: 14, cursor: 'pointer',
  };

  return createPortal(
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 9999, background: '#000',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      }}
      onClick={e => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        onClick={e => { e.stopPropagation(); onClose(); }}
        style={{
          position: 'absolute', top: 'calc(12px + env(safe-area-inset-top))', right: 12,
          width: 44, height: 44,
          borderRadius: '50%', background: '#222', border: '1px solid rgba(255,255,255,0.3)',
          color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 24, lineHeight: 1, cursor: 'pointer', zIndex: 1,
        }}
      >×</div>
      <video
        key={index}
        src={videos[index]}
        controls
        autoPlay
        playsInline
        disablePictureInPicture
        preload="auto"
        onClick={e => e.stopPropagation()}
        style={{ width: '100%', maxHeight: '80vh', backgroundColor: '#000', objectFit: 'contain' }}
      />
      {videos.length > 1 ? (
        <div style={{ display: 'flex', gap: 24, marginTop: 16 }}>
          <button type="button" disabled={index === 0} style={{ ...navBtn, opacity: index === 0 ? 0.35 : 1 }}
            onClick={e => { e.stopPropagation(); onChange(index - 1); }}>上一个</button>
          <button type="button" disabled={index === videos.length - 1}
            style={{ ...navBtn, opacity: index === videos.length - 1 ? 0.35 : 1 }}
            onClick={e => { e.stopPropagation(); onChange(index + 1); }}>下一个</button>
        </div>
      ) : null}
    </div>,
    document.body
  );
}

/**
 * 水平滚动媒体条：图片在前、视频在后合并成同一行，滚动条隐藏。
 * 传 `onPreview` 时点图全屏预览并阻止冒泡（不触发整卡跳转）；
 * 列表里 `controls={false}` 时视频只显示播放角标，点视频全屏预览也不跳详情；
 * 详情页保留原生 controls。
 */
export function MediaStrip({ images = [], videos = [], onPreview, controls = true }) {
  const imgs = Array.isArray(images) ? images.filter(Boolean) : [];
  const vids = Array.isArray(videos) ? videos.filter(Boolean) : [];
  const [videoIndex, setVideoIndex] = useState(-1);
  useEffect(() => {
    if (videoIndex >= vids.length) setVideoIndex(-1);
  }, [videoIndex, vids.length]);
  if (!imgs.length && !vids.length) return null;

  return (
    <ScrollStrip>
      {imgs.map((src, i) => (
        <img
          key={`img-${i}`}
          src={src}
          alt=""
          onClick={e => {
            if (!onPreview) return;
            e.stopPropagation();
            onPreview(i);
          }}
          style={{
            width: 120, height: 120, flexShrink: 0, borderRadius: 4,
            objectFit: 'cover', backgroundColor: '#f2f2f2', display: 'block',
            cursor: onPreview ? 'pointer' : 'default',
          }}
        />
      ))}
      {vids.map((src, i) => controls ? (
        <video
          key={`vid-${i}`}
          src={src}
          controls
          playsInline
          preload="metadata"
          style={{
            width: 200, height: 120, flexShrink: 0, borderRadius: 4,
            backgroundColor: '#000', objectFit: 'cover',
          }}
        />
      ) : (
        <div
          key={`vid-${i}`}
          onClick={e => { e.stopPropagation(); setVideoIndex(i); }}
          style={{
            position: 'relative', width: 200, height: 120, flexShrink: 0,
            borderRadius: 4, overflow: 'hidden', backgroundColor: '#000', cursor: 'pointer',
          }}
        >
          <video src={src} preload="metadata" muted playsInline style={{
            width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none',
          }} />
          <div style={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            width: 0, height: 0, borderTop: '10px solid transparent', borderBottom: '10px solid transparent',
            borderLeft: '16px solid rgba(255,255,255,0.9)', marginLeft: 4,
          }} />
        </div>
      ))}
      {videoIndex >= 0 && vids[videoIndex] ? (
        <VideoOverlay videos={vids} index={videoIndex} onChange={setVideoIndex} onClose={() => setVideoIndex(-1)} />
      ) : null}
    </ScrollStrip>
  );
}

const layouts = {
  [LAYOUT.TWEET]: Tweet,
  [LAYOUT.LEFT_TEXT_RIGHT_IMAGE]: LeftTextRightImage,
  [LAYOUT.COVER_TOP_TEXT_BOTTOM]: CoverTopTextBottom,
  [LAYOUT.TEXT_ONLY]: TextOnly,
  [LAYOUT.THREE_IMAGES]: ThreeImages,
  [LAYOUT.AVATAR_TOP_TEXT_BOTTOM]: AvatarTopTextBottom,
  [LAYOUT.BANNER]: Banner,
  [LAYOUT.MEDIA_SCROLL]: MediaScroll,
  [LAYOUT.AVATAR_LEFT_TEXT_RIGHT_ACTION]: AvatarLeftTextRightAction,
  [LAYOUT.DYNAMIC]: Dynamic,
};

export default layouts;
