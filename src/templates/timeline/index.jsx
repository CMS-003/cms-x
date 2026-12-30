import { useCallback, useEffect } from "react";
import _ from "lodash";
import styled from 'styled-components'
import { Observer, useLocalObservable } from "mobx-react-lite";
import { shttp, useRouter } from '@/global.js';
import { PageList, FullHeight, FullHeightAuto } from "@/components";

const Header = styled.div`
 font-weight: 600;
 font-size: 14px;
 padding: 10px;
 color: #555;
`
const Content = styled.div`
  border-radius: 4px;
  padding: 0 10px 10px;
`
const ScrollWrap = styled.div`
  display: flex;
  flex: 1;
  flex-wrap: nowrap;
  align-items: flex-start;
  justify-content: flex-start;
  overflow-x: auto;
  box-sizing: border-box;
  height: 100%;
  gap: 10px;
  &::-webkit-scrollbar {
    display: none;
  }
  &>div:first-child {
    margin-left: 0;
  }
`;
const ItemWrap = styled.div`
  width: 50px;
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  text-align: center;
  font-size: 12px;
`
const Avatar = styled.div`
  padding-top: 100%;
  box-sizing: border-box;
  border-radius: 50%;
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;
`
const Dot = styled.span`
  position: absolute;
  bottom: 5px;
  right: 5px;
  border: 2px solid #fff;
  background-color: pink;
  border-radius: 50%;
  padding: 4px;
`
const TxtOmit = styled.div`
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`

// 我的关注
export default function Followee({ template }) {
  const router = useRouter();
  const local = useLocalObservable(() => ({
    page: 1,
    next: '',
    size: 20,
    followees: [],
    items: [],
    loading: true,
    hasMore: true,
    setData(key, v) {
      local[key] = v;
    }
  }));
  const getFollowees = useCallback(async () => {
    try {
      local.setData('loading', true)
      const resp = await shttp({
        url: `/gw/user/follow/followees?latest=1&size=${local.size}`,
      });
      if (resp.code === 0) {
        local.setData('hasMore', resp.data.list.length === local.size)
        local.setData('followees', resp.data.list);
      } else {
        local.setData('hasMore', false)
      }
    } catch (e) {
      local.setData('hasMore', false)
    } finally {
      local.setData('loading', false)
    }
  });
  const getList = useCallback(async () => {
    try {
      local.setData('loading', true)
      const resp = await shttp({
        url: `/gw/user/timeline?cursor=${local.next || ''}&size=${local.size}`,
      });
      if (resp.code === 0) {
        local.setData('hasMore', resp.data.list.length === local.size)
        if (!local.next) {
          local.setData('items', resp.data.list);
        } else {
          local.setData('items', local.items.concat(resp.data.list));
        }
        local.setData('next', resp.data.next)
      } else {
        local.setData('hasMore', false)
      }
    } catch (e) {
      local.setData('hasMore', false)
    } finally {
      local.setData('loading', false)
    }
  });
  useEffect(() => {
    if (local.followees.length === 0 && local.hasMore === true) {
      getFollowees();
    }
    if (local.items.length === 0 && local.hasMore === true) {
      getList();
    }
  })
  return <Observer>{() => (
    <FullHeight>
      <Header>最常访问</Header>
      <Content>
        <ScrollWrap>
          {local.followees.map(v => (
            <ItemWrap key={v._id} onClick={() => {
              router.pushView('user', { id: v._id })
            }}>
              <div style={{ position: 'relative', padding: 5 }}>
                <Avatar style={{ backgroundImage: `url('${v.avatar}')` }} />
                {v.unread ? <Dot /> : null}
              </div>
              <TxtOmit>{v.nickname}</TxtOmit>
            </ItemWrap>
          ))}
        </ScrollWrap>
      </Content>
      <FullHeightAuto>
        <PageList
          items={_.chunk(local.items, 1)}
          multi={false}
          infinite={true}
          hasMore={local.hasMore}
          display="dynamic"
          style={{ padding: 0 }}
          onRefresh={async () => {
            local.setData('next', '')
            local.setData('loading', true)
            await getList();
            local.setData('loading', false)
          }}
          loadMore={async () => {
            if (local.loading || !local.hasMore) {
              return;
            }
            // local.setData('page', local.page + 1)
            local.setData('loading', true)
            await getList();
            local.setData('loading', false)
          }}
        />
      </FullHeightAuto>
    </FullHeight>
  )}</Observer>
}