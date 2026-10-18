
import { Fragment, useCallback, useEffect } from 'react';
import { Observer, useLocalObservable } from 'mobx-react-lite'
import { toJS } from 'mobx';
import { isEmpty } from 'lodash';
import styled from 'styled-components'
import { Acon } from '@/components'
import { SpinLoading } from 'antd-mobile'
import { CenterXY } from '../../components';
import { apis } from '@/global.js';
import { mapFields } from '@/utils';
import { ResourceItem, useRouter } from '@/global.js';

const Header = styled.div`
 font-weight: 600;
 font-size: 16px;
 padding: 10px;
 color: #555;
`
const Wrap = styled.div`
border-radius: 4px;
`
const Content = styled.div`
  min-height: 120px;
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
  &::-webkit-scrollbar {
    display: none;
  }
  &>div:first-child {
    margin-left: 0;
  }
`;
const ItemWrap = styled.div`
  display: flex;
  flex-direction: column;
  margin-left: 10px;
  flex: 0 0 120px;
`

export default function CRandom({ self, mode, drag, dnd, children }) {
  const local = useLocalObservable(() => ({
    loading: true,
    resources: [],
    page: 1,
    setResources(resources) {
      local.resources = resources;
    },
    setKV(key, value) {
      local[key] = value;
    },
  }));
  const getData = useCallback(async () => {
    try {
      if (self.widget.action !== 'FETCH') return;
      local.setKV('loading', true)
      const raw = await apis.fetchAPI(self.widget.method, apis.getApi(self.url, { size: 6 }))
      const resp = !isEmpty(toJS(self.widget.mapping)) ? mapFields(raw, self.widget.mapping) : raw;
      if (resp.code === 0) {
        const { items = [], size } = resp.data || {};
        local.setResources(items)
      }
    } finally {
      local.setKV('loading', false)
    }
  }, []);

  useEffect(() => {
    getData();
  }, [])
  return <Observer>{() => (
    <div
      style={{
        flex: 0,
        margin: '10px 10px 0',
        backgroundColor: '#fff',
        ...self.style,
      }}
    >
      {children}
      <Header>
        {self.title}
      </Header>
      <Wrap>
        <Content>
          <ScrollWrap>
            {local.resources?.map(item => (<Fragment key={item._id}>
              <ItemWrap>
                <ResourceItem item={item} display={self.attrs.display} />
              </ItemWrap>
            </Fragment>))}
          </ScrollWrap>
        </Content>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0' }}><Acon rotate={local.loading} icon='RefreshCw' onClick={getData} /></div>
      </Wrap>
    </div>
  )}</Observer >
}