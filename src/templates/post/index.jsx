import { Fragment, useCallback, useEffect } from "react";
import { runInAction } from "mobx";
import { Observer, useLocalObservable } from "mobx-react-lite";
import { apis, readableTime, useRouter, store } from '@/global.js';
import { Space, Tag, ImageViewer } from "antd-mobile";
import { Acon, Nav, SafeArea, FullHeight, FullHeightAuto, FullHeightFix, FullWidth } from "@/components";
import { MediaStrip } from "@/ResourceCard/layout";
import { splitPostMedia } from "@/utils";
import styled from "styled-components";

const Title = styled.h1`
  font-size: 1.4em;
  font-weight: 550;
  margin: 0;
  padding: 10px;
`

export default function PostPage(props) {
  const router = useRouter()
  const local = useLocalObservable(() => ({
    resource: null,
    loading: true,
    error: null,
    recommends: [],
    setValue: function (key, value) {
      local[key] = value;
    }
  }));
  const getDetail = useCallback(async () => {
    local.setValue('loading', true);
    try {
      const resp = await apis.getResourceDetail(props.id);
      if (resp && resp.code === 0) {
        local.setValue('resource', resp.data)
      } else {
        local.setValue('error', { code: resp.code, message: resp.message })
      }
    } catch (e) {
      local.setValue('error', e)
    } finally {
      local.setValue('loading', false);
    }

  }, [local, props.id])
  const toggleStar = useCallback(async () => {
    const collected = local.resource.counter.collected
    try {
      runInAction(() => {
        local.resource.counter.collected = !collected
      })
      const resp = collected
        ? await apis.fetchAPI('delete', `/gw/user/collect/${local.resource.type}/${local.resource._id}`)
        : await apis.fetchAPI('post', '/gw/user/collect', {
          res_id: local.resource._id,
          res_type: local.resource.type,
          title: local.resource.title,
          cover: local.resource.poster || local.resource.thumbnail,
        });
      if (resp.code === 0) {

      } else {
        runInAction(() => {
          local.resource.counter.collected = collected
        })
      }
    } catch (e) {
      runInAction(() => {
        local.resource.counter.collected = collected
      })
    }
  }, [])
  useEffect(() => {
    getDetail();
  }, [getDetail])
  return <Observer>{() => {
    const { images, videos } = splitPostMedia(local.resource, store.app.imageLine, store.app.videoLine);
    const tags = (local.resource && local.resource.tags) || [];
    return (
    <SafeArea topBGC="lightblue" bot={0}>
      <FullHeight>
        <FullHeightFix>
          <Nav
            title={<span>{local.resource ? local.resource.title : ''}</span>}
            align="left"
            style={{ color: 'initial', backgroundColor: 'lightblue' }}
            right={local.resource
              ? <Acon icon={local.resource.counter.collected ? 'stared' : 'unstar'} color='#f66a83' size={24} onPointerDown={toggleStar} />
              : null}
          />
        </FullHeightFix>
        <FullHeightAuto style={{ paddingBottom: 'var(--safe-padding-bottom)' }}>
          {local.resource ? <Fragment>
            <span style={{ padding: '8px 8px', display: 'inline-block' }}>
              <span onClick={() => {
                router.pushView('user', { id: local.resource.uid })
              }}>{local.resource.uname || '匿名'}</span>
              &nbsp;发布于&nbsp;{readableTime(new Date(local.resource.publishedAt))}
            </span>
            <p style={{ padding: '0 10px' }} dangerouslySetInnerHTML={{ __html: local.resource.content }}></p>
            <MediaStrip
              images={images}
              videos={videos}
              onPreview={index => ImageViewer.Multi.show({
                images, defaultIndex: index, classNames: { mask: 'post-media-viewer-mask' },
              })}
            />
            {tags.length ? <FullWidth style={{ alignItems: 'baseline', overflow: 'auto', margin: 10 }}>
              <Space>
                {tags.map(tag => (
                  <Tag key={tag} round color='#2db7f5' style={{ padding: '4px 6px' }}>
                    {tag}
                  </Tag>
                ))}
              </Space>
            </FullWidth> : null}
          </Fragment> : null}
        </FullHeightAuto>
      </FullHeight>
    </SafeArea>
    );
  }}</Observer>
}